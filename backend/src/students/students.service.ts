import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StudentStatus } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { buildPagePayload } from '@/common/utils/pagination.util';
import { maskAddress, maskIdCard, maskPhone } from '@/common/utils/mask.util';
import { CreateStudentDto } from '@/students/dto/create-student.dto';
import { ListStudentsQueryDto } from '@/students/dto/list-students-query.dto';
import { UpdateStudentSelfDto } from '@/students/dto/update-student-self.dto';
import { UpdateStudentDto } from '@/students/dto/update-student.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

const studentInclude = {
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
} satisfies Prisma.StudentInclude;

type StudentEntity = Prisma.StudentGetPayload<{
  include: typeof studentInclude;
}>;

@Injectable()
export class StudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
    private readonly dataScope: DataScopeService,
  ) {}

  async list(query: ListStudentsQueryDto, actor: JwtUser) {
    const filters: Prisma.StudentWhereInput[] = [
      this.dataScope.studentWhere(actor),
    ];
    const where: Prisma.StudentWhereInput = {
      deletedAt: null,
      AND: filters,
    };

    const search = query.q?.trim();
    if (search) {
      const compactSearch = search.replace(/\s+/g, '');
      const maskedTokens = compactSearch
        .split(/[*＊·\-.]+/)
        .map((token) => token.trim())
        .filter((token) => token.length >= 2);
      const normalizedTerms = Array.from(
        new Set([search, compactSearch].filter(Boolean)),
      );
      const textSearch: Prisma.StudentWhereInput[] = normalizedTerms.flatMap(
        (term) => [
          { studentNo: { contains: term, mode: 'insensitive' } },
          { name: { contains: term, mode: 'insensitive' } },
          { idCard: { contains: term, mode: 'insensitive' } },
          { phone: { contains: term, mode: 'insensitive' } },
        ],
      );
      const maskedSearch: Prisma.StudentWhereInput[] =
        maskedTokens.length >= 2
          ? [
              {
                AND: maskedTokens.map((token) => ({
                  OR: [
                    { idCard: { contains: token, mode: 'insensitive' } },
                    { phone: { contains: token, mode: 'insensitive' } },
                  ],
                })),
              },
            ]
          : [];
      filters.push({
        OR: [...textSearch, ...maskedSearch],
      });
    }
    if (query.departmentId) filters.push({ departmentId: query.departmentId });
    if (query.majorId) filters.push({ majorId: query.majorId });
    if (query.classId) filters.push({ classId: query.classId });
    if (query.status) filters.push({ status: query.status });
    if (query.entryYear) filters.push({ entryYear: Number(query.entryYear) });

    const [items, total] = await this.prisma.$transaction([
      this.prisma.student.findMany({
        where,
        include: studentInclude,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: this.buildOrderBy(query),
      }),
      this.prisma.student.count({ where }),
    ]);

    return buildPagePayload(
      items.map((student) => this.toListItem(student)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async options(actor: JwtUser) {
    const departmentWhere: Prisma.DepartmentWhereInput = {
      deletedAt: null,
      AND: [this.dataScope.departmentWhere(actor)],
    };
    const majorWhere: Prisma.MajorWhereInput = {
      deletedAt: null,
      AND: [this.dataScope.majorWhere(actor)],
    };
    const classWhere: Prisma.ClassWhereInput = {
      deletedAt: null,
      AND: [this.dataScope.classWhere(actor)],
    };
    const teacherWhere: Prisma.TeacherWhereInput = {
      deletedAt: null,
      isActive: true,
      AND: [this.dataScope.teacherWhere(actor)],
    };

    if (actor.studentId || actor.parentStudentId) {
      const studentId = actor.studentId ?? actor.parentStudentId;
      const student = studentId
        ? await this.prisma.student.findFirst({
            where: { id: studentId, deletedAt: null },
            select: { departmentId: true, majorId: true, classId: true },
          })
        : null;
      if (student) {
        departmentWhere.id = student.departmentId;
        majorWhere.id = student.majorId;
        classWhere.id = student.classId;
        teacherWhere.departmentId = student.departmentId;
      }
    }

    const [departments, majors, classes, counselors] =
      await this.prisma.$transaction([
        this.prisma.department.findMany({
          where: departmentWhere,
          select: { id: true, code: true, name: true },
          orderBy: { code: 'asc' },
        }),
        this.prisma.major.findMany({
          where: majorWhere,
          select: { id: true, code: true, name: true, departmentId: true },
          orderBy: { code: 'asc' },
        }),
        this.prisma.class.findMany({
          where: classWhere,
          select: {
            id: true,
            code: true,
            name: true,
            departmentId: true,
            majorId: true,
            entryYear: true,
          },
          orderBy: [{ entryYear: 'desc' }, { code: 'asc' }],
        }),
        this.prisma.teacher.findMany({
          where: teacherWhere,
          select: {
            id: true,
            employeeNo: true,
            name: true,
            departmentId: true,
            title: true,
          },
          orderBy: { employeeNo: 'asc' },
        }),
      ]);

    return {
      departments,
      majors,
      classes,
      counselors,
      statuses: [
        { value: 'ENROLLED', label: '在读' },
        { value: 'SUSPENDED', label: '休学' },
        { value: 'DROPPED', label: '退学' },
        { value: 'GRADUATED', label: '毕业' },
      ],
      genders: [
        { value: 'MALE', label: '男' },
        { value: 'FEMALE', label: '女' },
        { value: 'OTHER', label: '其他' },
      ],
    };
  }

  async create(dto: CreateStudentDto, actor: JwtUser) {
    this.dataScope.assertStudentValuesInScope(
      actor,
      dto,
      'STUDENT_CREATE_SCOPE_FORBIDDEN',
    );
    try {
      const created = await this.prisma.student.create({
        data: {
          ...dto,
          status: dto.status ?? StudentStatus.ENROLLED,
          archiveCompletion: dto.archiveCompletion ?? 100,
          gpa: dto.gpa ?? 0,
          credits: dto.credits ?? 0,
          feeDue: dto.feeDue ?? 0,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
        include: studentInclude,
      });

      await this.auditLogsService.log({
        action: 'STUDENT_CREATE',
        actorId: actor.userId,
        targetType: 'student',
        targetId: created.id,
        details: { studentNo: created.studentNo, name: created.name },
      });

      return this.toProfile(created, false);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'STUDENT_UNIQUE_CONFLICT',
          message: 'Student number or ID card already exists.',
          details: error.meta,
        });
      }
      throw error;
    }
  }

  async findOne(idOrNo: string, actor: JwtUser, revealSensitive = false) {
    const student = await this.resolveStudent(idOrNo, actor);
    const canRevealSelf = actor.studentId === student.id;
    if (
      revealSensitive &&
      !canRevealSelf &&
      !actor.permissions.includes('students.sensitive.read')
    ) {
      throw new ForbiddenException({
        code: 'SENSITIVE_FIELD_FORBIDDEN',
        message: 'You do not have permission to view sensitive student fields.',
      });
    }

    if (revealSensitive) {
      await this.auditLogsService.log({
        action: 'SENSITIVE_FIELD_VIEW',
        actorId: actor.userId,
        targetType: 'student',
        targetId: student.id,
        details: { fields: ['idCard', 'phone', 'address'] },
      });
    }

    return this.toProfile(student, revealSensitive);
  }

  async updateSelfProfile(
    idOrNo: string,
    dto: UpdateStudentSelfDto,
    actor: JwtUser,
  ) {
    const student = await this.resolveStudent(idOrNo, actor);
    const updated = await this.prisma.student.update({
      where: { id: student.id },
      data: {
        phone: dto.phone?.trim() || student.phone,
        address: dto.address?.trim() || student.address,
        emergencyContact:
          dto.emergencyContact?.trim() || student.emergencyContact,
        dormInfo: dto.dormInfo?.trim() || student.dormInfo,
        nation: dto.nation?.trim() || student.nation,
        politics: dto.politics?.trim() || student.politics,
        updatedBy: actor.userId,
      },
      include: studentInclude,
    });

    await this.auditLogsService.log({
      action: 'STUDENT_SELF_PROFILE_UPDATE',
      actorId: actor.userId,
      targetType: 'student',
      targetId: student.id,
      details: Object.keys(dto).reduce<Record<string, boolean>>(
        (details, key) => ({ ...details, [key]: true }),
        {},
      ),
    });

    return this.toProfile(
      updated,
      actor.studentId === updated.id ||
        actor.permissions.includes('students.sensitive.read'),
    );
  }

  async update(idOrNo: string, dto: UpdateStudentDto, actor: JwtUser) {
    const student = await this.resolveStudent(idOrNo, actor);
    this.dataScope.assertStudentValuesInScope(
      actor,
      {
        id: student.id,
        departmentId: dto.departmentId ?? student.departmentId,
        majorId: dto.majorId ?? student.majorId,
        classId: dto.classId ?? student.classId,
      },
      'STUDENT_UPDATE_SCOPE_FORBIDDEN',
    );
    try {
      const updated = await this.prisma.student.update({
        where: { id: student.id },
        data: {
          ...dto,
          updatedBy: actor.userId,
        },
        include: studentInclude,
      });

      await this.auditLogsService.log({
        action: 'STUDENT_UPDATE',
        actorId: actor.userId,
        targetType: 'student',
        targetId: student.id,
        details: dto as Record<string, unknown>,
      });

      return this.toProfile(updated, false);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'STUDENT_UNIQUE_CONFLICT',
          message: 'Student number or ID card already exists.',
          details: error.meta,
        });
      }
      throw error;
    }
  }

  async remove(idOrNo: string, actor: JwtUser) {
    const student = await this.resolveStudent(idOrNo, actor);
    await this.prisma.student.update({
      where: { id: student.id },
      data: {
        deletedAt: new Date(),
        updatedBy: actor.userId,
      },
    });

    await this.auditLogsService.log({
      action: 'STUDENT_DELETE',
      actorId: actor.userId,
      targetType: 'student',
      targetId: student.id,
      details: { studentNo: student.studentNo, name: student.name },
    });

    return { deleted: true };
  }

  async grades(idOrNo: string, actor: JwtUser) {
    const student = await this.resolveStudent(idOrNo, actor);
    const records = await this.prisma.gradeRecord.findMany({
      where: {
        studentId: student.id,
        deletedAt: null,
        AND: [this.dataScope.gradeRecordWhere(actor)],
      },
      include: { course: true },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });

    return records.map((record) => ({
      id: record.id,
      studentId: student.studentNo,
      studentName: student.name,
      className: student.class.name,
      courseName: record.course.name,
      regular: record.regularScore ?? 0,
      midterm: record.midtermScore ?? 0,
      final: record.finalScore ?? 0,
      experiment: record.experimentScore ?? 0,
      total: record.totalScore ?? 0,
      gpa: record.gpa ?? 0,
      passed: record.isPassed,
      status: record.status,
      note: record.remarks ?? '',
    }));
  }

  async attendance(idOrNo: string, actor: JwtUser) {
    const student = await this.resolveStudent(idOrNo, actor);
    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        studentId: student.id,
        deletedAt: null,
        AND: [this.dataScope.attendanceRecordWhere(actor)],
      },
      include: {
        session: {
          include: {
            course: true,
            teacher: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });

    return records.map((record) => ({
      id: record.id,
      sessionId: record.sessionId,
      studentId: student.studentNo,
      studentName: student.name,
      className: student.class.name,
      courseName: record.session.course.name,
      teacher: record.session.teacher?.name ?? '',
      time: `${this.formatDate(record.session.sessionDate)} ${this.formatTime(record.session.startAt)}-${this.formatTime(record.session.endAt)}`,
      sessionStartAt: record.session.startAt,
      sessionEndAt: record.session.endAt,
      place: record.session.place,
      expected: record.session.expectedCount,
      present: record.status === 'ABSENT' ? 0 : 1,
      leave: record.status === 'LEAVE' ? 1 : 0,
      late: record.status === 'LATE' ? 1 : 0,
      absent: record.status === 'ABSENT' ? 1 : 0,
      method: record.session.checkInMethod ?? '',
      status: record.status,
      checkInTime: record.checkInTime
        ? this.formatTime(record.checkInTime)
        : '',
      remark: record.remark ?? record.reason ?? '',
    }));
  }

  async risks(idOrNo: string, actor: JwtUser) {
    const student = await this.resolveStudent(idOrNo, actor);
    return this.prisma.studentRiskTag.findMany({
      where: { studentId: student.id, deletedAt: null, isActive: true },
      orderBy: { detectedAt: 'desc' },
    });
  }

  async auditLogs(idOrNo: string, actor: JwtUser, query: ListStudentsQueryDto) {
    const student = await this.resolveStudent(idOrNo, actor);
    const where: Prisma.AuditLogWhereInput = {
      targetType: 'student',
      targetId: { in: [student.id, student.studentNo] },
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return buildPagePayload(items, query.page, query.pageSize, total);
  }

  private async resolveStudent(idOrNo: string, actor: JwtUser) {
    const student = await this.prisma.student.findFirst({
      where: {
        deletedAt: null,
        AND: [
          this.isUuid(idOrNo)
            ? { OR: [{ id: idOrNo }, { studentNo: idOrNo }] }
            : { studentNo: idOrNo },
          this.dataScope.studentWhere(actor),
        ],
      },
      include: studentInclude,
    });

    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student does not exist.',
      });
    }

    return student;
  }

  private buildOrderBy(
    query: ListStudentsQueryDto,
  ): Prisma.StudentOrderByWithRelationInput {
    const direction = query.sortOrder ?? 'desc';
    switch (query.sortBy) {
      case 'studentNo':
      case 'name':
      case 'entryYear':
      case 'status':
      case 'gpa':
      case 'credits':
      case 'updatedAt':
        return { [query.sortBy]: direction };
      default:
        return { updatedAt: 'desc' };
    }
  }

  private toListItem(student: StudentEntity) {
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
      status: this.statusLabel(student.status),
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
      emergency: student.emergencyContact
        ? maskPhone(student.emergencyContact)
        : '',
      graduationRisk: student.graduationRisk ?? '正常',
    };
  }

  private toProfile(student: StudentEntity, revealSensitive: boolean) {
    const item = this.toListItem(student);
    return {
      ...item,
      phone: revealSensitive ? student.phone : item.phone,
      idCard: revealSensitive ? student.idCard : item.idCard,
      address: revealSensitive ? student.address : item.address,
      emergency:
        revealSensitive && student.emergencyContact
          ? student.emergencyContact
          : item.emergency,
      sensitiveMasked: !revealSensitive,
    };
  }

  private genderLabel(gender: StudentEntity['gender']) {
    if (gender === 'FEMALE') return '女';
    if (gender === 'MALE') return '男';
    return '其他';
  }

  private statusLabel(status: StudentEntity['status']) {
    const labels: Record<StudentEntity['status'], string> = {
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

  private formatDate(value: Date) {
    return value.toISOString().slice(0, 10);
  }

  private formatTime(value: Date) {
    return value.toISOString().slice(11, 16);
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }
}
