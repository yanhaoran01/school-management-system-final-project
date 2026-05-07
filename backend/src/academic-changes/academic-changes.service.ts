import { Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { maskAddress, maskIdCard, maskPhone } from '@/common/utils/mask.util';
import { buildPagePayload } from '@/common/utils/pagination.util';
import { PrismaService } from '@/prisma/prisma.service';
import type { JwtUser } from '@/common/types/jwt-user.type';
import { AcademicChangeActionDto } from '@/academic-changes/dto/academic-change-action.dto';

const changeInclude = {
  student: {
    include: {
      department: true,
      major: true,
      class: true,
      counselor: true,
      guardians: {
        where: { deletedAt: null },
        take: 1,
        orderBy: { createdAt: 'asc' as const },
      },
      riskTags: {
        where: { deletedAt: null, isActive: true },
        orderBy: { detectedAt: 'desc' as const },
      },
    },
  },
  fromDepartment: true,
  fromMajor: true,
  fromClass: true,
  toDepartment: true,
  toMajor: true,
  toClass: true,
  approvalNodes: {
    where: { deletedAt: null },
    include: { approver: true },
    orderBy: { orderNo: 'asc' as const },
  },
  logs: {
    where: { deletedAt: null },
    include: { actor: true },
    orderBy: { createdAt: 'asc' as const },
  },
} satisfies Prisma.AcademicChangeRequestInclude;

type ChangeEntity = Prisma.AcademicChangeRequestGetPayload<{
  include: typeof changeInclude;
}>;

@Injectable()
export class AcademicChangesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dataScope: DataScopeService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async list(query: PaginationQueryDto, actor: JwtUser) {
    const filters: Prisma.AcademicChangeRequestWhereInput[] = [
      { student: this.dataScope.studentWhere(actor) },
    ];
    const q = query.q?.trim();
    if (q) {
      filters.push({
        OR: [
          { requestNo: { contains: q, mode: 'insensitive' } },
          { type: { contains: q, mode: 'insensitive' } },
          { reason: { contains: q, mode: 'insensitive' } },
          { student: { name: { contains: q, mode: 'insensitive' } } },
          { student: { studentNo: { contains: q, mode: 'insensitive' } } },
        ],
      });
    }
    const where: Prisma.AcademicChangeRequestWhereInput = {
      deletedAt: null,
      AND: filters,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.academicChangeRequest.findMany({
        where,
        include: changeInclude,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { appliedAt: 'desc' },
      }),
      this.prisma.academicChangeRequest.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => this.toItem(item)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async listByStudent(idOrNo: string, query: PaginationQueryDto, actor: JwtUser) {
    const student = await this.prisma.student.findFirst({
      where: {
        deletedAt: null,
        AND: [
          this.isUuid(idOrNo) ? { id: idOrNo } : { studentNo: idOrNo },
          this.dataScope.studentWhere(actor),
        ],
      },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student does not exist or is outside the current data scope.',
      });
    }

    const where: Prisma.AcademicChangeRequestWhereInput = {
      deletedAt: null,
      studentId: student.id,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.academicChangeRequest.findMany({
        where,
        include: changeInclude,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { appliedAt: 'desc' },
      }),
      this.prisma.academicChangeRequest.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => this.toItem(item)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async action(idOrNo: string, dto: AcademicChangeActionDto, actor: JwtUser) {
    const entity = await this.prisma.academicChangeRequest.findFirst({
      where: {
        deletedAt: null,
        AND: [
          this.isUuid(idOrNo) ? { id: idOrNo } : { requestNo: idOrNo },
          { student: this.dataScope.studentWhere(actor) },
        ],
      },
      include: changeInclude,
    });
    if (!entity) {
      throw new NotFoundException({
        code: 'ACADEMIC_CHANGE_NOT_FOUND',
        message: 'Academic change request does not exist.',
      });
    }

    const nextStatus = this.nextStatus(entity.status, dto.action);
    const nextNode = this.nodeLabel(nextStatus);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.academicChangeRequest.update({
        where: { id: entity.id },
        data: {
          status: nextStatus,
          currentNode: nextNode,
          updatedBy: actor.userId,
        },
      });
      await tx.academicChangeApprovalNode.updateMany({
        where: {
          requestId: entity.id,
          deletedAt: null,
          nodeName: entity.currentNode,
        },
        data: {
          status: nextStatus,
          comment: dto.comment?.trim() || dto.action,
          approverId: actor.userId,
          actedAt: new Date(),
          updatedBy: actor.userId,
        },
      });
      await tx.academicChangeLog.create({
        data: {
          id: randomUUID(),
          requestId: entity.id,
          action: dto.action,
          actorId: actor.userId,
          comment: dto.comment?.trim() || dto.action,
          details: { fromStatus: entity.status, toStatus: nextStatus },
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
      });
      return tx.academicChangeRequest.findFirstOrThrow({
        where: { id: entity.id },
        include: changeInclude,
      });
    });

    await this.auditLogsService.log({
      action: 'ACADEMIC_CHANGE_ACTION',
      actorId: actor.userId,
      targetType: 'academic_change',
      targetId: entity.id,
      details: { requestNo: entity.requestNo, action: dto.action, nextStatus },
    });

    return this.toItem(updated);
  }

  private nextStatus(current: ApprovalStatus, action: AcademicChangeActionDto['action']) {
    if (action === '驳回') return ApprovalStatus.REJECTED;
    if (action === '撤销') return ApprovalStatus.CANCELLED;
    if (action === '转交') return ApprovalStatus.TRANSFERRED;
    if (current === ApprovalStatus.PENDING_COUNSELOR) return ApprovalStatus.PENDING_COLLEGE;
    if (current === ApprovalStatus.PENDING_COLLEGE) return ApprovalStatus.PENDING_ACADEMIC;
    return ApprovalStatus.APPROVED;
  }

  private toItem(row: ChangeEntity) {
    return {
      id: row.requestNo,
      uuid: row.id,
      studentId: row.student.studentNo,
      studentName: row.student.name,
      type: row.type,
      from: this.path(row.fromDepartment, row.fromMajor, row.fromClass),
      to: this.path(row.toDepartment, row.toMajor, row.toClass),
      node: row.currentNode,
      status: this.statusLabel(row.status),
      statusCode: row.status,
      appliedAt: this.formatDateTime(row.appliedAt),
      reason: row.reason,
      attachments: this.attachments(row.attachments),
      student: this.toStudent(row.student),
      timeline: this.timeline(row),
    };
  }

  private timeline(row: ChangeEntity) {
    const nodeItems = row.approvalNodes.map((node) => ({
      node: node.nodeName,
      actor: node.approver?.name ?? '--',
      time: node.actedAt ? this.formatDateTime(node.actedAt) : '--',
      result: this.statusLabel(node.status),
    }));
    const logItems = row.logs.map((log) => ({
      node: log.action,
      actor: log.actor?.name ?? '--',
      time: this.formatDateTime(log.createdAt),
      result: log.comment ?? log.action,
    }));
    return [...logItems, ...nodeItems];
  }

  private toStudent(student: ChangeEntity['student']) {
    return {
      uuid: student.id,
      id: student.studentNo,
      studentNo: student.studentNo,
      name: student.name,
      gender: this.genderLabel(student.gender),
      department: student.department.name,
      departmentId: student.departmentId,
      major: student.major.name,
      majorId: student.majorId,
      className: student.class.name,
      classId: student.classId,
      grade: `${student.entryYear}级`,
      entryYear: student.entryYear,
      status: this.studentStatusLabel(student.status),
      statusCode: student.status,
      phone: maskPhone(student.phone),
      idCard: maskIdCard(student.idCard),
      counselor: student.counselor?.name ?? '',
      archiveCompletion: student.archiveCompletion,
      riskTags: student.riskTags.map((tag) => tag.tag),
      updatedAt: this.formatDateTime(student.updatedAt),
      gpa: student.gpa,
      credits: student.credits,
      attendanceAlerts: student.attendanceAlerts,
      feeDue: student.feeDue,
      avatarTone: student.avatarTone ?? '#111111',
      nation: student.nation ?? '',
      politics: student.politics ?? '',
      address: maskAddress(student.address),
      dorm: student.dormInfo ?? '',
      guardian: student.guardians[0]?.name ?? '',
      emergency: student.emergencyContact ? maskPhone(student.emergencyContact) : '',
      graduationRisk: student.graduationRisk ?? '正常',
      sensitiveMasked: true,
    };
  }

  private path(
    department?: { name: string } | null,
    major?: { name: string } | null,
    classItem?: { name: string } | null,
  ) {
    return [department?.name, major?.name, classItem?.name].filter(Boolean).join('/');
  }

  private attachments(value: Prisma.JsonValue | null) {
    return Array.isArray(value) ? value.map((item) => String(item)) : [];
  }

  private statusLabel(status: ApprovalStatus) {
    const labels: Record<ApprovalStatus, string> = {
      PENDING_COUNSELOR: '待辅导员审核',
      PENDING_COLLEGE: '待院系审核',
      PENDING_ACADEMIC: '待教务处审核',
      APPROVED: '已通过',
      REJECTED: '已驳回',
      CANCELLED: '已撤销',
      TRANSFERRED: '已转交',
    };
    return labels[status];
  }

  private nodeLabel(status: ApprovalStatus) {
    if (status === ApprovalStatus.PENDING_COUNSELOR) return '辅导员审核';
    if (status === ApprovalStatus.PENDING_COLLEGE) return '院系审核';
    if (status === ApprovalStatus.PENDING_ACADEMIC) return '教务处审核';
    return this.statusLabel(status);
  }

  private genderLabel(gender: ChangeEntity['student']['gender']) {
    if (gender === 'FEMALE') return '女';
    if (gender === 'MALE') return '男';
    return '其他';
  }

  private studentStatusLabel(status: ChangeEntity['student']['status']) {
    const labels: Record<ChangeEntity['student']['status'], string> = {
      ENROLLED: '在读',
      SUSPENDED: '休学',
      DROPPED: '退学',
      GRADUATED: '毕业',
    };
    return labels[status];
  }

  private formatDateTime(value: Date) {
    return value.toISOString().slice(0, 16).replace('T', ' ');
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }
}
