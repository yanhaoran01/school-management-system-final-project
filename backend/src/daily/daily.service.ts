import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { PrismaService } from '@/prisma/prisma.service';
import type { JwtUser } from '@/common/types/jwt-user.type';

type DailyModule = 'rewards' | 'dorms' | 'fees' | 'internships';

@Injectable()
export class DailyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dataScope: DataScopeService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async detail(module: string, query: PaginationQueryDto, actor: JwtUser) {
    const key = this.normalizeModule(module);
    if (key === 'rewards') return this.rewards(query, actor);
    if (key === 'dorms') return this.dorms(query, actor);
    if (key === 'fees') return this.fees(query, actor);
    return this.internships(query, actor);
  }

  async export(module: string, query: PaginationQueryDto, actor: JwtUser) {
    const data = await this.detail(
      module,
      { ...query, page: 1, pageSize: 200 },
      actor,
    );
    await this.auditLogsService.log({
      action: 'DAILY_EXPORT',
      actorId: actor.userId,
      targetType: 'daily_module',
      details: { module, rows: data.rows.length, q: query.q ?? null },
    });
    return data.rows;
  }

  private async rewards(query: PaginationQueryDto, actor: JwtUser) {
    const studentWhere = this.studentWhere(actor);
    const q = query.q?.trim();
    const rewardWhere: Prisma.RewardWhereInput = {
      deletedAt: null,
      student: studentWhere,
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              {
                student: {
                  ...studentWhere,
                  name: { contains: q, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };
    const punishmentWhere: Prisma.PunishmentWhereInput = {
      deletedAt: null,
      student: studentWhere,
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              {
                student: {
                  ...studentWhere,
                  name: { contains: q, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };
    const [
      rewardCount,
      punishmentCount,
      unresolvedCount,
      rewardRows,
      punishmentRows,
    ] = await Promise.all([
      this.prisma.reward.count({ where: rewardWhere }),
      this.prisma.punishment.count({ where: punishmentWhere }),
      this.prisma.punishment.count({
        where: { ...punishmentWhere, isResolved: false },
      }),
      this.prisma.reward.findMany({
        where: rewardWhere,
        include: { student: { include: { class: true } }, issuer: true },
        take: query.pageSize,
        skip: (query.page - 1) * query.pageSize,
        orderBy: { happenedAt: 'desc' },
      }),
      this.prisma.punishment.findMany({
        where: punishmentWhere,
        include: { student: { include: { class: true } }, issuer: true },
        take: query.pageSize,
        skip: (query.page - 1) * query.pageSize,
        orderBy: { happenedAt: 'desc' },
      }),
    ]);

    const rows = [
      ...rewardRows.map((row) => ({
        id: row.id,
        title: row.title,
        owner: row.student.name,
        target: row.student.class.name,
        status: row.level ?? row.type,
        amount: row.type,
        updatedAt: row.happenedAt,
        note: row.description ?? row.issuer?.name ?? '',
      })),
      ...punishmentRows.map((row) => ({
        id: row.id,
        title: row.title,
        owner: row.student.name,
        target: row.student.class.name,
        status: row.isResolved ? '已解除' : '未解除',
        amount: row.type,
        updatedAt: row.happenedAt,
        note: row.description ?? row.issuer?.name ?? '',
      })),
    ]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, query.pageSize);

    return {
      summaries: [
        { label: '奖励记录', value: rewardCount },
        {
          label: '处分记录',
          value: punishmentCount,
          tone: punishmentCount > 0 ? 'red' : undefined,
        },
        {
          label: '未解除处分',
          value: unresolvedCount,
          tone: unresolvedCount > 0 ? 'red' : undefined,
        },
        {
          label: '已归档',
          value: rewardCount + punishmentCount - unresolvedCount,
        },
      ],
      rows,
    };
  }

  private async dorms(query: PaginationQueryDto, actor: JwtUser) {
    const studentWhere = this.studentWhere(actor);
    const q = query.q?.trim();
    const assignmentWhere: Prisma.DormAssignmentWhereInput = {
      deletedAt: null,
      student: studentWhere,
      ...(q
        ? {
            OR: [
              {
                student: {
                  ...studentWhere,
                  name: { contains: q, mode: 'insensitive' },
                },
              },
              {
                bed: { room: { roomNo: { contains: q, mode: 'insensitive' } } },
              },
              {
                bed: {
                  room: {
                    building: { name: { contains: q, mode: 'insensitive' } },
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [activeAssignments, activeBeds, availableBeds, rows] =
      await Promise.all([
        this.prisma.dormAssignment.count({
          where: { ...assignmentWhere, status: 'ACTIVE' },
        }),
        this.prisma.dormBed.count({
          where: {
            deletedAt: null,
            assignments: {
              some: {
                deletedAt: null,
                status: 'ACTIVE',
                student: studentWhere,
              },
            },
          },
        }),
        this.canSeeGlobalCapacity(actor)
          ? this.prisma.dormBed.count({
              where: { deletedAt: null, status: 'AVAILABLE' },
            })
          : Promise.resolve(0),
        this.prisma.dormAssignment.findMany({
          where: assignmentWhere,
          include: {
            student: { include: { class: true } },
            bed: { include: { room: { include: { building: true } } } },
          },
          take: query.pageSize,
          skip: (query.page - 1) * query.pageSize,
          orderBy: { updatedAt: 'desc' },
        }),
      ]);

    return {
      summaries: [
        { label: '住宿学生', value: activeAssignments },
        { label: '已占床位', value: activeBeds },
        { label: '空余床位', value: availableBeds },
        {
          label: '退宿记录',
          value: Math.max(
            rows.filter((row) => row.status !== 'ACTIVE').length,
            0,
          ),
        },
      ],
      rows: rows.map((row) => ({
        id: row.id,
        title: `${row.bed.room.building.name} ${row.bed.room.roomNo}-${row.bed.bedNo}`,
        owner: row.student.name,
        target: row.student.class.name,
        status: row.status,
        amount: row.bed.status,
        updatedAt: row.updatedAt,
        note: row.note ?? `入住日期 ${this.formatDate(row.checkInDate)}`,
      })),
    };
  }

  private async fees(query: PaginationQueryDto, actor: JwtUser) {
    const studentWhere = this.studentWhere(actor);
    const q = query.q?.trim();
    const where: Prisma.FeeRecordWhereInput = {
      deletedAt: null,
      student: studentWhere,
      ...(q
        ? {
            OR: [
              {
                student: {
                  ...studentWhere,
                  name: { contains: q, mode: 'insensitive' },
                },
              },
              { feeItem: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const [unpaidCount, unpaidAmount, paidCount, totalAmount, rows] =
      await Promise.all([
        this.prisma.feeRecord.count({ where: { ...where, status: 'UNPAID' } }),
        this.prisma.feeRecord.aggregate({
          where: { ...where, status: 'UNPAID' },
          _sum: { amount: true },
        }),
        this.prisma.feeRecord.count({ where: { ...where, status: 'PAID' } }),
        this.prisma.feeRecord.aggregate({ where, _sum: { amount: true } }),
        this.prisma.feeRecord.findMany({
          where,
          include: { student: { include: { class: true } }, feeItem: true },
          take: query.pageSize,
          skip: (query.page - 1) * query.pageSize,
          orderBy: [{ status: 'desc' }, { dueDate: 'desc' }],
        }),
      ]);

    return {
      summaries: [
        {
          label: '待缴记录',
          value: unpaidCount,
          tone: unpaidCount > 0 ? 'red' : undefined,
        },
        {
          label: '待缴金额',
          value: `${(unpaidAmount._sum.amount ?? 0).toFixed(0)} 元`,
          tone: unpaidCount > 0 ? 'red' : undefined,
        },
        { label: '已缴记录', value: paidCount },
        {
          label: '应收总额',
          value: `${(totalAmount._sum.amount ?? 0).toFixed(0)} 元`,
        },
      ],
      rows: rows.map((row) => ({
        id: row.id,
        title: row.feeItem.name,
        owner: row.student.name,
        target: row.student.class.name,
        status: row.status,
        amount: `${row.amount.toFixed(0)} 元`,
        updatedAt: row.paidAt ?? row.dueDate,
        note: row.transactionNo ?? `截止 ${this.formatDate(row.dueDate)}`,
      })),
    };
  }

  private async internships(query: PaginationQueryDto, actor: JwtUser) {
    const studentWhere = this.studentWhere(actor);
    const q = query.q?.trim();
    const where: Prisma.InternshipRecordWhereInput = {
      deletedAt: null,
      student: studentWhere,
      ...(q
        ? {
            OR: [
              {
                student: {
                  ...studentWhere,
                  name: { contains: q, mode: 'insensitive' },
                },
              },
              { companyName: { contains: q, mode: 'insensitive' } },
              { position: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, inProgress, completed, pendingReports, rows] =
      await Promise.all([
        this.prisma.internshipRecord.count({ where }),
        this.prisma.internshipRecord.count({
          where: { ...where, status: 'IN_PROGRESS' },
        }),
        this.prisma.internshipRecord.count({
          where: { ...where, status: 'COMPLETED' },
        }),
        this.prisma.internshipReport.count({
          where: { deletedAt: null, reviewStatus: 'PENDING', record: where },
        }),
        this.prisma.internshipRecord.findMany({
          where,
          include: {
            student: { include: { class: true } },
            reports: {
              where: { deletedAt: null },
              orderBy: { submittedAt: 'desc' },
              take: 1,
            },
          },
          take: query.pageSize,
          skip: (query.page - 1) * query.pageSize,
          orderBy: { updatedAt: 'desc' },
        }),
      ]);

    return {
      summaries: [
        { label: '实习学生', value: total },
        { label: '进行中', value: inProgress },
        { label: '已完成', value: completed },
        {
          label: '报告待审',
          value: pendingReports,
          tone: pendingReports > 0 ? 'red' : undefined,
        },
      ],
      rows: rows.map((row) => ({
        id: row.id,
        title: row.companyName,
        owner: row.student.name,
        target: row.student.class.name,
        status: row.status,
        amount: row.position ?? '--',
        updatedAt: row.updatedAt,
        note: row.reports[0]
          ? `${row.reports[0].title} / ${row.reports[0].reviewStatus}`
          : (row.mentor ?? ''),
      })),
    };
  }

  private normalizeModule(module: string): DailyModule {
    if (['rewards', 'dorms', 'fees', 'internships'].includes(module))
      return module as DailyModule;
    throw new BadRequestException({
      code: 'DAILY_MODULE_UNSUPPORTED',
      message: 'Unsupported daily module.',
    });
  }

  private studentWhere(actor: JwtUser): Prisma.StudentWhereInput {
    return { deletedAt: null, AND: [this.dataScope.studentWhere(actor)] };
  }

  private canSeeGlobalCapacity(actor: JwtUser) {
    return actor.dataScopes.some(
      (scope) =>
        scope.scopeType === 'ALL' || scope.scopeType === 'ACADEMIC_ALL',
    );
  }

  private formatDate(value: Date) {
    return value.toISOString().slice(0, 10);
  }
}
