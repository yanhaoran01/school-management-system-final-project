import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { AttendanceStatus, Prisma } from '@prisma/client';
import QRCode from 'qrcode';
import { randomUUID } from 'crypto';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { buildPagePayload } from '@/common/utils/pagination.util';
import { ListAttendanceQueryDto } from '@/attendance/dto/list-attendance-query.dto';
import { ListLeaveRequestsQueryDto } from '@/attendance/dto/list-leave-requests-query.dto';
import { UpdateAttendanceRecordDto } from '@/attendance/dto/update-attendance-record.dto';
import { CreateLeaveRequestDto } from '@/attendance/dto/create-leave-request.dto';
import { LeaveRequestActionDto } from '@/attendance/dto/leave-request-action.dto';
import configuration from '@/config/configuration';
import type { JwtUser } from '@/common/types/jwt-user.type';

const attendanceSessionInclude = {
  course: {
    include: {
      primaryTeacher: true,
      schedules: {
        where: { deletedAt: null },
        orderBy: [{ weekday: 'asc' as const }, { startPeriod: 'asc' as const }],
      },
    },
  },
  teacher: true,
  records: {
    where: { deletedAt: null },
    include: { student: { include: { class: true, department: true } } },
    orderBy: { updatedAt: 'desc' as const },
  },
} satisfies Prisma.AttendanceSessionInclude;

type AttendanceSessionEntity = Prisma.AttendanceSessionGetPayload<{
  include: typeof attendanceSessionInclude;
}>;

const leaveRequestInclude = {
  student: { include: { class: true, department: true, counselor: true } },
  session: {
    include: {
      course: { include: { primaryTeacher: true } },
      teacher: true,
    },
  },
  approver: true,
} satisfies Prisma.LeaveRequestInclude;

type LeaveRequestEntity = Prisma.LeaveRequestGetPayload<{
  include: typeof leaveRequestInclude;
}>;

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
    private readonly dataScope: DataScopeService,
    @Inject(configuration.KEY)
    private readonly appConfig: ConfigType<typeof configuration>,
  ) {}

  async list(query: ListAttendanceQueryDto, actor: JwtUser) {
    const where = this.buildSessionWhere(query, actor);
    const include = this.buildSessionInclude(actor);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.attendanceSession.findMany({
        where,
        include,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: [{ sessionDate: 'desc' }, { startAt: 'desc' }],
      }),
      this.prisma.attendanceSession.count({ where }),
    ]);

    return buildPagePayload(
      items.map((session) => this.toSessionItem(session)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async summary(query: ListAttendanceQueryDto, actor: JwtUser) {
    const sessionWhere = this.buildSessionWhere(query, actor);
    const recordWhere: Prisma.AttendanceRecordWhereInput = {
      deletedAt: null,
      session: sessionWhere,
      AND: [this.dataScope.attendanceRecordWhere(actor)],
    };
    const [sessions, expected, grouped] = await Promise.all([
      this.prisma.attendanceSession.count({ where: sessionWhere }),
      this.prisma.attendanceRecord.count({ where: recordWhere }),
      this.prisma.attendanceRecord.groupBy({
        by: ['status'],
        where: recordWhere,
        _count: { _all: true },
      }),
    ]);
    const count = (status: AttendanceStatus) =>
      grouped.find((row) => row.status === status)?._count._all ?? 0;
    const normal = count(AttendanceStatus.NORMAL);
    const late = count(AttendanceStatus.LATE);
    const leave = count(AttendanceStatus.LEAVE);
    const absent = count(AttendanceStatus.ABSENT);

    return {
      sessions,
      expected,
      present: normal + late,
      normal,
      leave,
      late,
      absent,
      abnormal: late + absent,
    };
  }

  async exportAnomalies(query: ListAttendanceQueryDto, actor: JwtUser) {
    const sessionWhere = this.buildSessionWhere(query, actor);
    const rows = await this.prisma.attendanceRecord.findMany({
      where: {
        deletedAt: null,
        status: { in: [AttendanceStatus.LATE, AttendanceStatus.ABSENT] },
        session: sessionWhere,
        AND: [this.dataScope.attendanceRecordWhere(actor)],
      },
      include: {
        student: { include: { class: true } },
        session: {
          include: {
            course: { include: { primaryTeacher: true } },
            teacher: true,
          },
        },
      },
      orderBy: [{ session: { sessionDate: 'desc' } }, { updatedAt: 'desc' }],
    });

    return rows.map((record) => ({
      studentId: record.student.studentNo,
      studentName: record.student.name,
      className: record.student.class.name,
      courseName: record.session.course.name,
      teacher:
        record.session.teacher?.name ??
        record.session.course.primaryTeacher?.name ??
        '',
      time: `${this.formatDate(record.session.sessionDate)} ${this.formatClock(record.session.startAt)}-${this.formatClock(record.session.endAt)}`,
      place: record.session.place,
      status: record.status,
      checkInTime: record.checkInTime
        ? this.formatClock(record.checkInTime)
        : '',
      remark: record.remark ?? record.reason ?? '',
    }));
  }

  async detail(id: string, actor: JwtUser) {
    const session = await this.resolveSession(id, actor);
    return {
      session: this.toSessionItem(session),
      records: session.records.map((record) =>
        this.toRecordItem(session, record),
      ),
    };
  }

  async listLeaveRequests(query: ListLeaveRequestsQueryDto, actor: JwtUser) {
    const filters: Prisma.LeaveRequestWhereInput[] = [
      {
        OR: [
          { student: this.dataScope.studentWhere(actor) },
          { session: this.dataScope.attendanceSessionWhere(actor) },
        ],
      },
    ];
    const q = query.q?.trim();
    if (q) {
      filters.push({
        OR: [
          { reason: { contains: q, mode: 'insensitive' } },
          { student: { name: { contains: q, mode: 'insensitive' } } },
          { student: { studentNo: { contains: q, mode: 'insensitive' } } },
          { session: { course: { name: { contains: q, mode: 'insensitive' } } } },
        ],
      });
    }
    if (query.status) filters.push({ status: query.status });
    if (query.studentId) {
      filters.push({
        student: this.studentIdentityWhere(query.studentId),
      });
    }
    if (query.sessionId) filters.push({ sessionId: query.sessionId });
    if (query.courseId) {
      filters.push({
        session: { course: this.courseIdentityWhere(query.courseId) },
      });
    }
    const where: Prisma.LeaveRequestWhereInput = {
      deletedAt: null,
      AND: filters,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.leaveRequest.findMany({
        where,
        include: leaveRequestInclude,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { appliedAt: 'desc' },
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => this.toLeaveRequestItem(item)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async listMyLeaveRequests(actor: JwtUser, requestedStudentId?: string) {
    const student = await this.resolveLeaveStudent(actor, requestedStudentId);
    if (!student) {
      throw new ForbiddenException({
        code: 'STUDENT_ACCOUNT_REQUIRED',
        message: 'Only bound student accounts can view their leave requests.',
      });
    }
    const items = await this.prisma.leaveRequest.findMany({
      where: { deletedAt: null, studentId: student.id },
      include: leaveRequestInclude,
      orderBy: { appliedAt: 'desc' },
      take: 100,
    });
    return items.map((item) => this.toLeaveRequestItem(item));
  }

  async createLeaveRequest(dto: CreateLeaveRequestDto, actor: JwtUser) {
    const student = await this.resolveLeaveSubmitStudent(actor, dto.studentId);
    if (!student) {
      throw new ForbiddenException({
        code: 'STUDENT_ACCOUNT_REQUIRED',
        message: 'Only bound student accounts can submit leave requests.',
      });
    }
    const reason = dto.reason.trim();
    if (!reason) {
      throw new BadRequestException({
        code: 'LEAVE_REASON_REQUIRED',
        message: 'Leave reason is required.',
      });
    }
    const requestedStart = dto.startAt ? new Date(dto.startAt) : undefined;
    const requestedEnd = dto.endAt ? new Date(dto.endAt) : undefined;
    if (
      (dto.startAt && Number.isNaN(requestedStart?.getTime())) ||
      (dto.endAt && Number.isNaN(requestedEnd?.getTime()))
    ) {
      throw new BadRequestException({
        code: 'LEAVE_TIME_INVALID',
        message: 'Leave start and end time must be valid dates.',
      });
    }
    if (requestedStart && requestedEnd && requestedStart >= requestedEnd) {
      throw new BadRequestException({
        code: 'LEAVE_TIME_RANGE_INVALID',
        message: 'Leave end time must be later than start time.',
      });
    }
    const session = await this.prisma.attendanceSession.findFirst({
      where: {
        id: dto.sessionId,
        deletedAt: null,
        records: { some: { deletedAt: null, studentId: student.id } },
      },
      include: {
        course: { include: { primaryTeacher: true } },
        teacher: true,
      },
    });
    if (!session) {
      throw new NotFoundException({
        code: 'ATTENDANCE_SESSION_NOT_FOUND',
        message: 'Attendance session does not exist for this student.',
      });
    }
    const leaveStart = requestedStart ?? session.startAt;
    const leaveEnd = requestedEnd ?? session.endAt;
    if (leaveStart > session.endAt || leaveEnd < session.startAt) {
      throw new BadRequestException({
        code: 'LEAVE_TIME_OUTSIDE_SESSION',
        message: 'Leave time must overlap the selected class session.',
      });
    }

    const existing = await this.prisma.leaveRequest.findFirst({
      where: {
        deletedAt: null,
        studentId: student.id,
        sessionId: session.id,
        status: { in: ['PENDING', 'APPROVED'] },
      },
    });
    if (existing) {
      throw new BadRequestException({
        code: 'LEAVE_REQUEST_EXISTS',
        message: 'A pending or approved leave request already exists.',
      });
    }

    const created = await this.prisma.leaveRequest.create({
      data: {
        id: randomUUID(),
        studentId: student.id,
        sessionId: session.id,
        startAt: leaveStart,
        endAt: leaveEnd,
        reason,
        status: 'PENDING',
        createdBy: actor.userId,
        updatedBy: actor.userId,
      },
      include: leaveRequestInclude,
    });

    await this.auditLogsService.log({
      action: 'LEAVE_REQUEST_SUBMIT',
      actorId: actor.userId,
      targetType: 'leave_request',
      targetId: created.id,
      details: {
        studentNo: student.studentNo,
        courseCode: session.course.courseCode,
        sessionDate: session.sessionDate.toISOString(),
        startAt: leaveStart.toISOString(),
        endAt: leaveEnd.toISOString(),
      },
    });

    return this.toLeaveRequestItem(created);
  }

  async actionLeaveRequest(
    id: string,
    dto: LeaveRequestActionDto,
    actor: JwtUser,
  ) {
    const request = await this.prisma.leaveRequest.findFirst({
      where: {
        id,
        deletedAt: null,
        OR: [
          { student: this.dataScope.studentWhere(actor) },
          { session: this.dataScope.attendanceSessionWhere(actor) },
        ],
      },
      include: leaveRequestInclude,
    });
    if (!request) {
      throw new NotFoundException({
        code: 'LEAVE_REQUEST_NOT_FOUND',
        message: 'Leave request does not exist.',
      });
    }
    if (request.status !== 'PENDING') {
      throw new BadRequestException({
        code: 'LEAVE_REQUEST_ALREADY_HANDLED',
        message: 'Only pending leave requests can be handled.',
      });
    }

    const approved = dto.action === 'APPROVE';
    const updated = await this.prisma.$transaction(async (tx) => {
      if (approved) {
        await tx.attendanceRecord.updateMany({
          where: {
            deletedAt: null,
            sessionId: request.sessionId,
            studentId: request.studentId,
          },
          data: {
            status: AttendanceStatus.LEAVE,
            checkInTime: null,
            leaveStatus: 'APPROVED',
            reason: request.reason,
            remark: dto.comment?.trim() || `请假 ${this.leaveTimeText(request)}`,
            updatedBy: actor.userId,
          },
        });
      }
      return tx.leaveRequest.update({
        where: { id: request.id },
        data: {
          status: approved ? 'APPROVED' : 'REJECTED',
          approverId: actor.userId,
          approvedAt: new Date(),
          rejectedReason: approved ? null : dto.comment?.trim() || '辅导员驳回',
          updatedBy: actor.userId,
        },
        include: leaveRequestInclude,
      });
    });

    await this.auditLogsService.log({
      action: approved ? 'LEAVE_REQUEST_APPROVE' : 'LEAVE_REQUEST_REJECT',
      actorId: actor.userId,
      targetType: 'leave_request',
      targetId: request.id,
      details: {
        studentNo: request.student.studentNo,
        courseCode: request.session.course.courseCode,
        comment: dto.comment,
      },
    });

    return this.toLeaveRequestItem(updated);
  }

  async issueQr(id: string, actor: JwtUser, origin?: string) {
    const session = await this.resolveSession(id, actor);
    if (session.status === 'CLOSED') {
      throw new BadRequestException({
        code: 'ATTENDANCE_SESSION_CLOSED',
        message: 'Closed attendance sessions cannot issue QR codes.',
      });
    }

    const issuedAt = new Date();
    const expiresAt = new Date(
      issuedAt.getTime() + session.qrRefreshIntervalSec * 1000,
    );
    const token = randomUUID();
    const payload = this.buildQrTargetUrl(session.id, token, origin);
    const qrSvg = await QRCode.toString(payload, {
      type: 'svg',
      margin: 1,
      width: 288,
      color: { dark: '#111111', light: '#FFFFFF' },
    });

    await this.prisma.attendanceSession.update({
      where: { id: session.id },
      data: {
        qrToken: token,
        qrIssuedAt: issuedAt,
        qrTokenExpiresAt: expiresAt,
        updatedBy: actor.userId,
      },
    });
    await this.auditLogsService.log({
      action: 'ATTENDANCE_QR_ISSUE',
      actorId: actor.userId,
      targetType: 'attendance_session',
      targetId: session.id,
      details: {
        courseCode: session.course.courseCode,
        expiresAt: expiresAt.toISOString(),
      },
    });

    return {
      sessionId: session.id,
      token,
      payload,
      targetUrl: payload,
      qrSvg,
      issuedAt,
      expiresAt,
      refreshIntervalSec: session.qrRefreshIntervalSec,
    };
  }

  private buildQrTargetUrl(sessionId: string, token: string, origin?: string) {
    const allowedOrigin =
      origin && this.appConfig.security.allowedOrigins.includes(origin)
        ? origin
        : this.appConfig.app.frontendOrigin;
    const base = allowedOrigin.replace(/\/+$/, '');
    const url = new URL('/student-portal/attendance', `${base}/`);
    url.searchParams.set('session', sessionId);
    url.searchParams.set('token', token);
    url.searchParams.set('source', 'attendance-qr');
    return url.toString();
  }

  async updateRecord(
    id: string,
    dto: UpdateAttendanceRecordDto,
    actor: JwtUser,
  ) {
    const record = await this.prisma.attendanceRecord.findFirst({
      where: {
        id,
        deletedAt: null,
        AND: [this.dataScope.attendanceRecordWhere(actor)],
      },
      include: {
        session: { include: { course: true } },
        student: { include: { class: true, department: true } },
      },
    });
    if (!record)
      throw new NotFoundException({
        code: 'ATTENDANCE_RECORD_NOT_FOUND',
        message: 'Attendance record does not exist.',
      });

    const toCheckInTime = this.resolveCheckInTime(
      dto.status,
      dto.checkInTime,
      record.session.startAt,
    );
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.attendanceRecord.update({
        where: { id: record.id },
        data: {
          status: dto.status,
          checkInTime: toCheckInTime,
          leaveStatus:
            dto.status === AttendanceStatus.LEAVE ? 'APPROVED' : null,
          reason:
            dto.status === AttendanceStatus.ABSENT ||
            dto.status === AttendanceStatus.LEAVE
              ? dto.reason
              : null,
          remark: dto.reason,
          updatedBy: actor.userId,
        },
        include: { student: { include: { class: true, department: true } } },
      });
      await tx.attendanceAdjustment.create({
        data: {
          recordId: record.id,
          fromStatus: record.status,
          toStatus: dto.status,
          fromCheckInTime: record.checkInTime,
          toCheckInTime,
          reason: dto.reason,
          actorId: actor.userId,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
      });
      return next;
    });

    await this.auditLogsService.log({
      action: 'ATTENDANCE_RECORD_ADJUST',
      actorId: actor.userId,
      targetType: 'attendance_record',
      targetId: record.id,
      details: {
        studentNo: record.student.studentNo,
        courseCode: record.session.course.courseCode,
        fromStatus: record.status,
        toStatus: dto.status,
        reason: dto.reason,
      },
    });

    return this.toRecordItem(
      {
        ...record.session,
        course: {
          ...record.session.course,
          primaryTeacher: null,
          schedules: [],
        },
        teacher: null,
        records: [],
      },
      updated,
    );
  }

  private buildSessionInclude(actor: JwtUser) {
    return {
      ...attendanceSessionInclude,
      records: {
        ...attendanceSessionInclude.records,
        where: {
          deletedAt: null,
          AND: [this.dataScope.attendanceRecordWhere(actor)],
        },
      },
    } satisfies Prisma.AttendanceSessionInclude;
  }

  private buildSessionWhere(query: ListAttendanceQueryDto, actor: JwtUser) {
    const filters: Prisma.AttendanceSessionWhereInput[] = [
      this.dataScope.attendanceSessionWhere(actor),
    ];
    const where: Prisma.AttendanceSessionWhereInput = {
      deletedAt: null,
      AND: filters,
    };

    if (query.q) {
      filters.push({
        OR: [
          { course: { name: { contains: query.q, mode: 'insensitive' } } },
          {
            course: { courseCode: { contains: query.q, mode: 'insensitive' } },
          },
          { teacher: { name: { contains: query.q, mode: 'insensitive' } } },
          { place: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }
    if (query.courseId)
      filters.push({ course: this.courseIdentityWhere(query.courseId) });
    if (query.sessionDate)
      where.sessionDate = this.dateRange(query.sessionDate);
    if (query.status) {
      filters.push({
        records: {
          some: {
            deletedAt: null,
            status: query.status,
            AND: [this.dataScope.attendanceRecordWhere(actor)],
          },
        },
      });
    }

    return where;
  }

  private async resolveSession(id: string, actor: JwtUser) {
    const session = await this.prisma.attendanceSession.findFirst({
      where: {
        id,
        deletedAt: null,
        AND: [this.dataScope.attendanceSessionWhere(actor)],
      },
      include: this.buildSessionInclude(actor),
    });
    if (!session)
      throw new NotFoundException({
        code: 'ATTENDANCE_SESSION_NOT_FOUND',
        message: 'Attendance session does not exist.',
      });
    return session;
  }

  private toSessionItem(session: AttendanceSessionEntity) {
    const counts = this.countRecords(session.records);
    const schedule = session.course.schedules[0];
    const expected = session.records.length || session.expectedCount;
    return {
      id: session.id,
      courseId: session.courseId,
      courseCode: session.course.courseCode,
      courseName: session.course.name,
      teacher:
        session.teacher?.name ?? session.course.primaryTeacher?.name ?? '',
      sessionDate: session.sessionDate,
      startAt: session.startAt,
      endAt: session.endAt,
      time: `${this.formatDate(session.sessionDate)} ${this.formatClock(session.startAt)}-${this.formatClock(session.endAt)}`,
      periodLabel: schedule
        ? `${this.weekdayLabel(schedule.weekday)} ${schedule.startPeriod}-${schedule.endPeriod}节`
        : '',
      place: session.place,
      expected,
      present: counts.normal + counts.late,
      normal: counts.normal,
      leave: counts.leave,
      late: counts.late,
      absent: counts.absent,
      abnormal: counts.late + counts.absent,
      method: session.checkInMethod ?? '教师点名',
      status: session.status,
      qrIssuedAt: session.qrIssuedAt,
      qrExpiresAt: session.qrTokenExpiresAt,
      qrActive:
        !!session.qrTokenExpiresAt && session.qrTokenExpiresAt > new Date(),
    };
  }

  private toRecordItem(
    session: AttendanceSessionEntity,
    record:
      | AttendanceSessionEntity['records'][number]
      | Prisma.AttendanceRecordGetPayload<{
          include: { student: { include: { class: true; department: true } } };
        }>,
  ) {
    return {
      id: record.id,
      sessionId: session.id,
      studentId: record.student.studentNo,
      studentName: record.student.name,
      className: record.student.class.name,
      courseName: session.course.name,
      teacher:
        session.teacher?.name ?? session.course.primaryTeacher?.name ?? '',
      time: `${this.formatDate(session.sessionDate)} ${this.formatClock(session.startAt)}-${this.formatClock(session.endAt)}`,
      place: session.place,
      expected: 1,
      present:
        record.status === AttendanceStatus.NORMAL ||
        record.status === AttendanceStatus.LATE
          ? 1
          : 0,
      leave: record.status === AttendanceStatus.LEAVE ? 1 : 0,
      late: record.status === AttendanceStatus.LATE ? 1 : 0,
      absent: record.status === AttendanceStatus.ABSENT ? 1 : 0,
      method: session.checkInMethod ?? '教师点名',
      status: record.status,
      checkInTime: record.checkInTime
        ? this.formatClock(record.checkInTime)
        : '',
      remark: record.remark ?? record.reason ?? '',
    };
  }

  private toLeaveRequestItem(row: LeaveRequestEntity) {
    return {
      id: row.id,
      studentId: row.student.studentNo,
      studentName: row.student.name,
      className: row.student.class.name,
      department: row.student.department.name,
      counselor: row.student.counselor?.name ?? '',
      sessionId: row.sessionId,
      courseId: row.session.courseId,
      courseCode: row.session.course.courseCode,
      courseName: row.session.course.name,
      teacher:
        row.session.teacher?.name ??
        row.session.course.primaryTeacher?.name ??
        '',
      time: `${this.formatDate(row.session.sessionDate)} ${this.formatClock(row.session.startAt)}-${this.formatClock(row.session.endAt)}`,
      leaveTime: this.leaveTimeText(row),
      leaveStartAt: row.startAt ? this.formatDateTime(row.startAt) : '',
      leaveEndAt: row.endAt ? this.formatDateTime(row.endAt) : '',
      place: row.session.place,
      reason: row.reason,
      status: row.status,
      statusLabel: this.leaveStatusLabel(row.status),
      approver: row.approver?.name ?? '',
      appliedAt: this.formatDateTime(row.appliedAt),
      approvedAt: row.approvedAt ? this.formatDateTime(row.approvedAt) : '',
      rejectedReason: row.rejectedReason ?? '',
    };
  }

  private leaveStatusLabel(status: string) {
    if (status === 'APPROVED') return '已通过';
    if (status === 'REJECTED') return '已驳回';
    if (status === 'CANCELLED') return '已撤销';
    return '待审批';
  }

  private async resolveLeaveStudent(actor: JwtUser, requestedStudentId?: string) {
    const target = requestedStudentId ?? actor.studentId ?? actor.parentStudentId;
    if (!target) return null;
    const identity = this.studentIdentityWhere(target);
    return this.prisma.student.findFirst({
      where: {
        deletedAt: null,
        AND: [identity, this.dataScope.studentWhere(actor)],
      },
      select: { id: true, studentNo: true },
    });
  }

  private async resolveLeaveSubmitStudent(actor: JwtUser, requestedStudentId?: string) {
    if (actor.studentId) return this.resolveLeaveStudent(actor, actor.studentId);
    if (requestedStudentId && actor.permissions.includes('attendance.manage')) {
      return this.resolveLeaveStudent(actor, requestedStudentId);
    }
    return null;
  }

  private leaveTimeText(row: {
    startAt: Date | null;
    endAt: Date | null;
    session: { sessionDate: Date; startAt: Date; endAt: Date };
  }) {
    const startAt = row.startAt ?? row.session.startAt;
    const endAt = row.endAt ?? row.session.endAt;
    const dateText = this.formatDate(row.session.sessionDate);
    return `${dateText} ${this.formatClock(startAt)}-${this.formatClock(endAt)}`;
  }

  private countRecords(records: AttendanceSessionEntity['records']) {
    return records.reduce(
      (acc, record) => {
        if (record.status === AttendanceStatus.NORMAL) acc.normal += 1;
        if (record.status === AttendanceStatus.LATE) acc.late += 1;
        if (record.status === AttendanceStatus.LEAVE) acc.leave += 1;
        if (record.status === AttendanceStatus.ABSENT) acc.absent += 1;
        return acc;
      },
      { normal: 0, late: 0, leave: 0, absent: 0 },
    );
  }

  private resolveCheckInTime(
    status: AttendanceStatus,
    value: string | undefined,
    startAt: Date,
  ) {
    if (status === AttendanceStatus.ABSENT || status === AttendanceStatus.LEAVE)
      return null;
    if (value) return new Date(value);
    return new Date(
      startAt.getTime() +
        (status === AttendanceStatus.LATE ? 15 : 3) * 60 * 1000,
    );
  }

  private dateRange(value: string) {
    const start = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return { gte: start, lt: end };
  }

  private courseIdentityWhere(value: string): Prisma.CourseWhereInput {
    return this.isUuid(value) ? { id: value } : { courseCode: value };
  }

  private studentIdentityWhere(value: string): Prisma.StudentWhereInput {
    return this.isUuid(value) ? { id: value } : { studentNo: value };
  }

  private formatDate(value: Date) {
    return value.toISOString().slice(0, 10);
  }

  private formatClock(value: Date) {
    return value.toISOString().slice(11, 16);
  }

  private formatDateTime(value: Date) {
    return value.toISOString().slice(0, 16).replace('T', ' ');
  }

  private weekdayLabel(day: number) {
    return (
      ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][day] ?? '周?'
    );
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }
}
