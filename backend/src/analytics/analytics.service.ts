import { Injectable } from '@nestjs/common';
import {
  AttendanceStatus,
  GraduationReviewStatus,
  StudentStatus,
} from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dataScope: DataScopeService,
  ) {}

  async dashboard(actor: JwtUser) {
    const studentScope = this.dataScope.studentWhere(actor);
    const attendanceScope = this.dataScope.attendanceRecordWhere(actor);
    const gradeReviewScope = this.dataScope.gradeAuditRequestWhere(actor);
    const [
      activeStudents,
      attendanceAlerts,
      pendingGradeAudits,
      pendingChanges,
      feeDueStudents,
      graduationAbnormal,
      avgGpa,
      graduationRate,
      employmentRate,
      attendanceRate,
      departmentStats,
      statusStats,
      attendanceTrend,
      classRiskRank,
    ] = await Promise.all([
      this.prisma.student.count({
        where: {
          deletedAt: null,
          status: StudentStatus.ENROLLED,
          AND: [studentScope],
        },
      }),
      this.prisma.attendanceRecord.count({
        where: {
          deletedAt: null,
          status: { in: [AttendanceStatus.ABSENT, AttendanceStatus.LATE] },
          AND: [attendanceScope],
        },
      }),
      this.prisma.gradeAuditRequest.count({
        where: {
          deletedAt: null,
          status: 'SUBMITTED',
          AND: [gradeReviewScope],
        },
      }),
      this.prisma.academicChangeRequest.count({
        where: {
          deletedAt: null,
          status: {
            in: ['PENDING_COUNSELOR', 'PENDING_COLLEGE', 'PENDING_ACADEMIC'],
          },
          student: studentScope,
        },
      }),
      this.prisma.student.count({
        where: { deletedAt: null, feeDue: { gt: 0 }, AND: [studentScope] },
      }),
      this.prisma.graduationReview.count({
        where: {
          deletedAt: null,
          status: GraduationReviewStatus.ABNORMAL,
          student: studentScope,
        },
      }),
      this.averageGpa(actor),
      this.graduationRate(actor),
      this.employmentRate(actor),
      this.attendanceRate(actor),
      this.studentStructure(actor),
      this.studentStatusStats(actor),
      this.attendanceTrend(actor),
      this.classRiskRank(actor),
    ]);

    return {
      metrics: {
        activeStudents,
        attendanceAlerts,
        pendingGradeAudits,
        pendingChanges,
        feeDueStudents,
        graduationAbnormal,
        avgGpa,
        graduationRate,
        employmentRate,
        attendanceRate,
      },
      departmentStats,
      statusStats,
      attendanceTrend,
      classRiskRank,
    };
  }

  async studentStructure(actor: JwtUser) {
    const studentScope = this.dataScope.studentWhere(actor);
    const studentWhere = { deletedAt: null, AND: [studentScope] };
    const totalsByDepartment = await this.prisma.student.groupBy({
      by: ['departmentId'],
      where: studentWhere,
      _count: { _all: true },
    });

    const abnormalByDepartment = await this.prisma.student.groupBy({
      by: ['departmentId'],
      where: {
        deletedAt: null,
        AND: [studentScope],
        OR: [
          { feeDue: { gt: 0 } },
          { attendanceAlerts: { gt: 3 } },
          { gpa: { lt: 2.5 } },
        ],
      },
      _count: { _all: true },
    });
    const departmentIds = totalsByDepartment.map((row) => row.departmentId);
    const departments = await this.prisma.department.findMany({
      where: { deletedAt: null, id: { in: departmentIds } },
      orderBy: { code: 'asc' },
    });
    const totalMap = new Map(
      totalsByDepartment.map((row) => [row.departmentId, row._count._all]),
    );
    const abnormalMap = new Map(
      abnormalByDepartment.map((row) => [row.departmentId, row._count._all]),
    );

    return departments.map((department) => ({
      id: department.id,
      name: department.name,
      students: totalMap.get(department.id) ?? 0,
      active:
        (totalMap.get(department.id) ?? 0) -
        (abnormalMap.get(department.id) ?? 0),
      abnormal: abnormalMap.get(department.id) ?? 0,
    }));
  }

  async grades(actor: JwtUser) {
    const rows = await this.prisma.gradeRecord.findMany({
      where: {
        deletedAt: null,
        totalScore: { not: null },
        AND: [this.dataScope.gradeRecordWhere(actor)],
      },
      select: { totalScore: true },
    });
    const buckets = [
      { range: '90+', min: 90, max: 101 },
      { range: '80-89', min: 80, max: 90 },
      { range: '70-79', min: 70, max: 80 },
      { range: '60-69', min: 60, max: 70 },
      { range: '<60', min: 0, max: 60 },
    ];
    return buckets.map((bucket) => ({
      range: bucket.range,
      value: rows.filter(
        (row) =>
          (row.totalScore ?? 0) >= bucket.min &&
          (row.totalScore ?? 0) < bucket.max,
      ).length,
      conclusion:
        bucket.range === '<60'
          ? 'Low-score records should be reviewed before publish.'
          : 'Distribution is within expected range.',
    }));
  }

  async attendance(actor: JwtUser) {
    return this.attendanceTrend(actor);
  }

  async graduation(actor: JwtUser) {
    const grouped = await this.prisma.graduationReview.groupBy({
      by: ['status'],
      where: { deletedAt: null, student: this.dataScope.studentWhere(actor) },
      _count: { _all: true },
    });
    return grouped.map((row) => ({
      status: row.status,
      value: row._count._all,
    }));
  }

  async graduationReviews(actor: JwtUser, q?: string) {
    const studentScope = this.dataScope.studentWhere(actor);
    const rows = await this.prisma.graduationReview.findMany({
      where: {
        deletedAt: null,
        student: {
          deletedAt: null,
          AND: [studentScope],
          ...(q
            ? {
                OR: [
                  { studentNo: { contains: q, mode: 'insensitive' } },
                  { name: { contains: q, mode: 'insensitive' } },
                  { major: { name: { contains: q, mode: 'insensitive' } } },
                  { class: { name: { contains: q, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
      },
      include: {
        batch: true,
        student: { include: { department: true, major: true, class: true } },
        checkItems: {
          where: { deletedAt: null },
          orderBy: { itemCode: 'asc' },
        },
      },
      take: 200,
      orderBy: [{ updatedAt: 'desc' }],
    });

    return rows.map((row) => {
      const itemMap = new Map(
        row.checkItems.map((item) => [item.itemCode, item.passed]),
      );
      return {
        id: row.student.studentNo,
        reviewId: row.id,
        batchName: row.batch.name,
        name: row.student.name,
        department: row.student.department.name,
        major: row.student.major.name,
        className: row.student.class.name,
        credit: itemMap.get('credit') ?? false,
        required: itemMap.get('required') ?? false,
        gpa: itemMap.get('gpa') ?? false,
        punishment: itemMap.get('punishment') ?? false,
        fee: itemMap.get('fee') ?? false,
        dorm: itemMap.get('dorm') ?? false,
        library: itemMap.get('library') ?? false,
        internship: itemMap.get('internship') ?? false,
        employment: itemMap.get('employment') ?? false,
        status: row.status,
        updatedAt: row.updatedAt,
      };
    });
  }

  async drilldown(actor: JwtUser, topic = 'students') {
    const students = await this.prisma.student.findMany({
      where: { deletedAt: null, AND: [this.dataScope.studentWhere(actor)] },
      include: { department: true, major: true, class: true },
      take: 30,
      orderBy: { updatedAt: 'desc' },
    });
    return {
      topic,
      items: students.map((student) => ({
        studentNo: student.studentNo,
        name: student.name,
        department: student.department.name,
        major: student.major.name,
        className: student.class.name,
        gpa: student.gpa,
        feeDue: student.feeDue,
        attendanceAlerts: student.attendanceAlerts,
      })),
    };
  }

  private async studentStatusStats(actor: JwtUser) {
    const grouped = await this.prisma.student.groupBy({
      by: ['status'],
      where: { deletedAt: null, AND: [this.dataScope.studentWhere(actor)] },
      _count: { _all: true },
    });
    const labels: Record<StudentStatus, string> = {
      ENROLLED: '在读',
      SUSPENDED: '休学',
      DROPPED: '退学',
      GRADUATED: '毕业',
    };
    return grouped.map((row) => ({
      name: labels[row.status],
      status: row.status,
      value: row._count._all,
    }));
  }

  private async averageGpa(actor: JwtUser) {
    const result = await this.prisma.student.aggregate({
      where: { deletedAt: null, AND: [this.dataScope.studentWhere(actor)] },
      _avg: { gpa: true },
    });
    return Number((result._avg.gpa ?? 0).toFixed(2));
  }

  private async graduationRate(actor: JwtUser) {
    const grouped = await this.prisma.graduationReview.groupBy({
      by: ['status'],
      where: { deletedAt: null, student: this.dataScope.studentWhere(actor) },
      _count: { _all: true },
    });
    const total = grouped.reduce((sum, row) => sum + row._count._all, 0);
    const qualified =
      grouped.find((row) => row.status === GraduationReviewStatus.QUALIFIED)
        ?._count._all ?? 0;
    return total > 0 ? Number(((qualified / total) * 100).toFixed(1)) : 0;
  }

  private async employmentRate(actor: JwtUser) {
    const where = {
      deletedAt: null,
      itemCode: 'employment',
      review: { deletedAt: null, student: this.dataScope.studentWhere(actor) },
    };
    const [total, passed] = await Promise.all([
      this.prisma.graduationCheckItem.count({ where }),
      this.prisma.graduationCheckItem.count({
        where: { ...where, passed: true },
      }),
    ]);
    return total > 0 ? Number(((passed / total) * 100).toFixed(1)) : 0;
  }

  private async attendanceRate(actor: JwtUser) {
    const grouped = await this.prisma.attendanceRecord.groupBy({
      by: ['status'],
      where: {
        deletedAt: null,
        AND: [this.dataScope.attendanceRecordWhere(actor)],
      },
      _count: { _all: true },
    });
    const total = grouped.reduce((sum, row) => sum + row._count._all, 0);
    const present = grouped
      .filter(
        (row) =>
          row.status === AttendanceStatus.NORMAL ||
          row.status === AttendanceStatus.LATE,
      )
      .reduce((sum, row) => sum + row._count._all, 0);
    return total > 0 ? Number(((present / total) * 100).toFixed(1)) : 0;
  }

  private async attendanceTrend(actor: JwtUser) {
    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        deletedAt: null,
        AND: [this.dataScope.attendanceRecordWhere(actor)],
      },
      include: { session: true },
      take: 3000,
    });
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const map = new Map<
      string,
      { day: string; late: number; absent: number; leave: number }
    >();
    for (const record of records) {
      const day = weekdays[record.session.sessionDate.getUTCDay()];
      const entry = map.get(day) ?? { day, late: 0, absent: 0, leave: 0 };
      if (record.status === AttendanceStatus.LATE) entry.late += 1;
      if (record.status === AttendanceStatus.ABSENT) entry.absent += 1;
      if (record.status === AttendanceStatus.LEAVE) entry.leave += 1;
      map.set(day, entry);
    }
    return ['周一', '周二', '周三', '周四', '周五', '周六'].map(
      (day) => map.get(day) ?? { day, late: 0, absent: 0, leave: 0 },
    );
  }

  private async classRiskRank(actor: JwtUser) {
    const classes = await this.prisma.class.findMany({
      where: { deletedAt: null, AND: [this.dataScope.classWhere(actor)] },
      include: {
        counselor: true,
        students: {
          where: {
            deletedAt: null,
            AND: [this.dataScope.studentWhere(actor)],
            OR: [
              { feeDue: { gt: 0 } },
              { attendanceAlerts: { gt: 3 } },
              { gpa: { lt: 2.5 } },
            ],
          },
          select: { id: true },
        },
      },
      take: 12,
    });

    return classes
      .map((item) => ({
        name: item.name,
        risk: item.students.length,
        counselor: item.counselor?.name ?? '',
      }))
      .sort((a, b) => b.risk - a.risk)
      .slice(0, 8);
  }
}
