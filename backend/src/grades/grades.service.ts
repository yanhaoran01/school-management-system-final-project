import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DataScopeType,
  EnrollmentStatus,
  GradeAuditStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { buildPagePayload } from '@/common/utils/pagination.util';
import {
  BatchSaveGradesDto,
  GradeInputRowDto,
} from '@/grades/dto/batch-save-grades.dto';
import { ListGradesQueryDto } from '@/grades/dto/list-grades-query.dto';
import { ReviewActionDto } from '@/grades/dto/review-action.dto';
import { SaveGradeComponentsDto } from '@/grades/dto/save-grade-components.dto';
import { SubmitReviewDto } from '@/grades/dto/submit-review.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Injectable()
export class GradesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
    private readonly dataScope: DataScopeService,
  ) {}

  async list(query: ListGradesQueryDto, actor: JwtUser) {
    const filters: Prisma.GradeRecordWhereInput[] = [
      this.dataScope.gradeRecordWhere(actor),
    ];
    const where: Prisma.GradeRecordWhereInput = {
      deletedAt: null,
      AND: filters,
    };
    if (query.status) where.status = query.status;
    if (query.studentId)
      filters.push({ student: this.studentIdentityWhere(query.studentId) });
    if (query.courseId)
      filters.push({ course: this.courseIdentityWhere(query.courseId) });
    if (query.q) {
      filters.push({
        OR: [
          { student: { name: { contains: query.q, mode: 'insensitive' } } },
          {
            student: { studentNo: { contains: query.q, mode: 'insensitive' } },
          },
          { course: { name: { contains: query.q, mode: 'insensitive' } } },
          {
            course: { courseCode: { contains: query.q, mode: 'insensitive' } },
          },
        ],
      });
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.gradeRecord.findMany({
        where,
        include: {
          student: { include: { class: true } },
          course: true,
          teacher: true,
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.gradeRecord.count({ where }),
    ]);

    return buildPagePayload(
      items.map((record) => this.toGradeItem(record)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async batchSave(dto: BatchSaveGradesDto, actor: JwtUser) {
    if (!dto.records.length) {
      throw new BadRequestException({
        code: 'GRADE_RECORDS_EMPTY',
        message: 'No grade records submitted.',
      });
    }

    const saved = await this.prisma.$transaction(async (tx) => {
      const result = [];
      for (const row of dto.records) {
        const course = await tx.course.findFirst({
          where: { deletedAt: null, ...this.courseIdentityWhere(row.courseId) },
          include: {
            courseTeachers: {
              where: { deletedAt: null },
              select: { teacherId: true },
            },
            gradeComponents: {
              where: { deletedAt: null },
              orderBy: { orderNo: 'asc' },
            },
          },
        });
        if (!course)
          throw new NotFoundException({
            code: 'COURSE_NOT_FOUND',
            message: `Course ${row.courseId} not found.`,
          });
        this.dataScope.assertCourseValuesInScope(
          actor,
          course,
          'GRADE_INPUT_COURSE_FORBIDDEN',
        );
        const student = await tx.student.findFirst({
          where: {
            deletedAt: null,
            AND: [
              this.studentIdentityWhere(row.studentId),
              {
                OR: [
                  {
                    enrollments: {
                      some: {
                        courseId: course.id,
                        deletedAt: null,
                        status: EnrollmentStatus.ENROLLED,
                      },
                    },
                  },
                  {
                    gradeRecords: {
                      some: { courseId: course.id, deletedAt: null },
                    },
                  },
                ],
              },
            ],
          },
        });
        if (!student)
          throw new NotFoundException({
            code: 'STUDENT_NOT_FOUND',
            message: `Student ${row.studentId} not found in course scope.`,
          });
        const computed = this.computeGrade(row, course.gradeComponents);
        const record = await tx.gradeRecord.upsert({
          where: {
            studentId_courseId: { studentId: student.id, courseId: course.id },
          },
          update: {
            ...computed,
            experimentScore: row.experimentScore,
            remarks: row.remarks,
            status: GradeAuditStatus.DRAFT,
            updatedBy: actor.userId,
          },
          create: {
            studentId: student.id,
            courseId: course.id,
            teacherId: course.primaryTeacherId,
            ...computed,
            experimentScore: row.experimentScore,
            remarks: row.remarks,
            status: GradeAuditStatus.DRAFT,
            createdBy: actor.userId,
            updatedBy: actor.userId,
          },
        });
        result.push(record);
      }
      return result;
    });

    await this.auditLogsService.log({
      action: 'GRADE_BATCH_SAVE',
      actorId: actor.userId,
      targetType: 'grade_record',
      details: { count: saved.length },
    });

    return { saved: saved.length };
  }

  async components(courseId: string, actor: JwtUser) {
    const course = await this.resolveCourse(courseId);
    this.dataScope.assertCourseValuesInScope(
      actor,
      course,
      'GRADE_COMPONENT_COURSE_FORBIDDEN',
    );
    const components = await this.prisma.gradeComponent.findMany({
      where: { courseId: course.id, deletedAt: null },
      orderBy: { orderNo: 'asc' },
    });

    return components.length
      ? components.map((component) => ({
          id: component.id,
          name: component.name,
          weight: component.weight,
          orderNo: component.orderNo,
          isRequired: component.isRequired,
        }))
      : this.defaultGradeComponents();
  }

  async saveComponents(
    courseId: string,
    dto: SaveGradeComponentsDto,
    actor: JwtUser,
  ) {
    const course = await this.resolveCourse(courseId);
    this.dataScope.assertCourseValuesInScope(
      actor,
      course,
      'GRADE_COMPONENT_COURSE_FORBIDDEN',
    );
    const components = dto.components
      .map((component) => ({
        name: component.name.trim(),
        weight: Number(component.weight),
        orderNo: component.orderNo,
        isRequired: component.isRequired ?? true,
      }))
      .filter((component) => component.name);
    const totalWeight = Number(
      components
        .reduce((sum, component) => sum + component.weight, 0)
        .toFixed(2),
    );
    if (!components.length || totalWeight !== 100) {
      throw new BadRequestException({
        code: 'GRADE_COMPONENT_WEIGHT_INVALID',
        message: 'Grade component weights must total 100.',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.gradeComponent.updateMany({
        where: {
          courseId: course.id,
          deletedAt: null,
          orderNo: { notIn: components.map((component) => component.orderNo) },
        },
        data: { deletedAt: new Date(), updatedBy: actor.userId },
      });
      for (const component of components) {
        await tx.gradeComponent.upsert({
          where: {
            courseId_orderNo: {
              courseId: course.id,
              orderNo: component.orderNo,
            },
          },
          update: { ...component, deletedAt: null, updatedBy: actor.userId },
          create: {
            ...component,
            courseId: course.id,
            createdBy: actor.userId,
            updatedBy: actor.userId,
          },
        });
      }
    });

    await this.auditLogsService.log({
      action: 'GRADE_COMPONENT_SAVE',
      actorId: actor.userId,
      targetType: 'course',
      targetId: course.id,
      details: {
        courseCode: course.courseCode,
        weights: components
          .map((component) => `${component.name}:${component.weight}`)
          .join(','),
      },
    });

    return this.components(course.id, actor);
  }

  async submitReview(dto: SubmitReviewDto, actor: JwtUser) {
    const course = await this.resolveCourse(dto.courseId);
    this.dataScope.assertCourseValuesInScope(
      actor,
      course,
      'GRADE_INPUT_COURSE_FORBIDDEN',
    );
    const records = await this.prisma.gradeRecord.findMany({
      where: { courseId: course.id, deletedAt: null },
    });
    if (!records.length)
      throw new BadRequestException({
        code: 'GRADE_RECORDS_EMPTY',
        message: 'Course has no grade records.',
      });

    return this.prisma.$transaction(async (tx) => {
      const abnormalCount = records.filter(
        (record) =>
          (record.totalScore ?? 0) < 60 || (record.totalScore ?? 0) > 100,
      ).length;
      const request = await tx.gradeAuditRequest.create({
        data: {
          requestNo: `GA${Date.now()}`,
          courseId: course.id,
          teacherId: course.primaryTeacherId,
          submittedBy: actor.userId,
          status: GradeAuditStatus.SUBMITTED,
          studentCount: records.length,
          enteredCount: records.filter((record) => record.totalScore !== null)
            .length,
          missingCount: records.filter((record) => record.totalScore === null)
            .length,
          abnormalCount,
          summary: dto.summary,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
      });
      await tx.gradeRecord.updateMany({
        where: { courseId: course.id, deletedAt: null },
        data: {
          status: GradeAuditStatus.SUBMITTED,
          submittedAt: new Date(),
          updatedBy: actor.userId,
        },
      });
      await tx.gradeAuditLog.create({
        data: {
          requestId: request.id,
          action: 'SUBMIT',
          actorId: actor.userId,
          comment: dto.summary,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
      });
      await this.auditLogsService.log({
        action: 'GRADE_SUBMIT',
        actorId: actor.userId,
        targetType: 'grade_audit_request',
        targetId: request.id,
        details: { courseCode: course.courseCode, count: records.length },
      });
      return request;
    });
  }

  async reviewRequests(query: ListGradesQueryDto, actor: JwtUser) {
    const filters: Prisma.GradeAuditRequestWhereInput[] = [
      this.dataScope.gradeAuditRequestWhere(actor),
    ];
    const where: Prisma.GradeAuditRequestWhereInput = {
      deletedAt: null,
      AND: filters,
    };
    if (query.status) where.status = query.status;
    if (query.q) {
      filters.push({
        OR: [
          { course: { name: { contains: query.q, mode: 'insensitive' } } },
          {
            course: { courseCode: { contains: query.q, mode: 'insensitive' } },
          },
        ],
      });
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.gradeAuditRequest.findMany({
        where,
        include: { course: true, teacher: true },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { submittedAt: 'desc' },
      }),
      this.prisma.gradeAuditRequest.count({ where }),
    ]);
    return buildPagePayload(
      items.map((item) => ({
        id: item.id,
        requestNo: item.requestNo,
        courseName: item.course.name,
        courseCode: item.course.courseCode,
        teacher: item.teacher?.name ?? '',
        studentCount: item.studentCount,
        entered: item.enteredCount,
        missing: item.missingCount,
        abnormal: item.abnormalCount,
        submittedAt: item.submittedAt,
        status: item.status,
      })),
      query.page,
      query.pageSize,
      total,
    );
  }

  approve(id: string, dto: ReviewActionDto, actor: JwtUser) {
    return this.auditAction(
      id,
      GradeAuditStatus.APPROVED,
      'GRADE_AUDIT_APPROVE',
      dto,
      actor,
    );
  }

  reject(id: string, dto: ReviewActionDto, actor: JwtUser) {
    return this.auditAction(
      id,
      GradeAuditStatus.REJECTED,
      'GRADE_AUDIT_REJECT',
      dto,
      actor,
    );
  }

  async publish(id: string, dto: ReviewActionDto, actor: JwtUser) {
    this.assertCanPublishGrades(actor);
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.gradeAuditRequest.findFirst({
        where: {
          id,
          deletedAt: null,
          ...this.dataScope.gradeAuditRequestWhere(actor),
        },
        include: { course: true },
      });
      if (!request)
        throw new NotFoundException({
          code: 'GRADE_AUDIT_NOT_FOUND',
          message: 'Grade audit request does not exist.',
        });
      await tx.gradeAuditRequest.update({
        where: { id },
        data: {
          status: GradeAuditStatus.PUBLISHED,
          publishedAt: new Date(),
          updatedBy: actor.userId,
        },
      });
      await tx.gradeRecord.updateMany({
        where: { courseId: request.courseId, deletedAt: null },
        data: {
          status: GradeAuditStatus.PUBLISHED,
          visibleToStudent: true,
          publishedAt: new Date(),
          updatedBy: actor.userId,
        },
      });
      await tx.gradeAuditLog.create({
        data: {
          requestId: id,
          action: 'PUBLISH',
          actorId: actor.userId,
          comment: dto.comment,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
      });
      await this.auditLogsService.log({
        action: 'GRADE_PUBLISH',
        actorId: actor.userId,
        targetType: 'grade_audit_request',
        targetId: id,
        details: { courseCode: request.course.courseCode },
      });
      return { published: true };
    });
  }

  async transcript(studentId: string, actor: JwtUser) {
    const student = await this.prisma.student.findFirst({
      where: {
        deletedAt: null,
        AND: [
          this.studentIdentityWhere(studentId),
          this.dataScope.studentWhere(actor),
        ],
      },
      include: { class: true, major: true, department: true },
    });
    if (!student)
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student does not exist.',
      });
    const records = await this.prisma.gradeRecord.findMany({
      where: { studentId: student.id, deletedAt: null, visibleToStudent: true },
      include: { course: true },
      orderBy: { publishedAt: 'desc' },
    });
    return {
      student: {
        studentNo: student.studentNo,
        name: student.name,
        department: student.department.name,
        major: student.major.name,
        className: student.class.name,
      },
      records: records.map((record) =>
        this.toGradeItem({ ...record, student, teacher: null }),
      ),
      summary: {
        credits: records
          .filter((record) => record.isPassed)
          .reduce((sum, record) => sum + record.course.credit, 0),
        averageGpa: records.length
          ? Number(
              (
                records.reduce((sum, record) => sum + (record.gpa ?? 0), 0) /
                records.length
              ).toFixed(2),
            )
          : 0,
      },
    };
  }

  private async auditAction(
    id: string,
    status: GradeAuditStatus,
    action: string,
    dto: ReviewActionDto,
    actor: JwtUser,
  ) {
    const request = await this.prisma.gradeAuditRequest.findFirst({
      where: {
        id,
        deletedAt: null,
        ...this.dataScope.gradeAuditRequestWhere(actor),
      },
    });
    if (!request)
      throw new NotFoundException({
        code: 'GRADE_AUDIT_NOT_FOUND',
        message: 'Grade audit request does not exist.',
      });
    await this.prisma.$transaction([
      this.prisma.gradeAuditRequest.update({
        where: { id },
        data: { status, reviewedAt: new Date(), updatedBy: actor.userId },
      }),
      this.prisma.gradeAuditLog.create({
        data: {
          requestId: id,
          action,
          actorId: actor.userId,
          comment: dto.comment,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
      }),
      this.prisma.gradeRecord.updateMany({
        where: { courseId: request.courseId, deletedAt: null },
        data: { status, updatedBy: actor.userId },
      }),
    ]);
    await this.auditLogsService.log({
      action,
      actorId: actor.userId,
      targetType: 'grade_audit_request',
      targetId: id,
      details: { comment: dto.comment },
    });
    return { status };
  }

  private computeGrade(
    row: GradeInputRowDto,
    components: Array<{ name: string; weight: number; orderNo: number }>,
  ) {
    const regularScore = row.regularScore ?? 0;
    const midtermScore = row.midtermScore ?? 0;
    const finalScore = row.finalScore ?? 0;
    const experimentScore = row.experimentScore ?? 0;
    const weights = this.resolveGradeWeights(components);
    const totalScore = Number(
      (
        regularScore * (weights.regular / 100) +
        midtermScore * (weights.midterm / 100) +
        finalScore * (weights.final / 100) +
        experimentScore * (weights.experiment / 100)
      ).toFixed(1),
    );
    return {
      regularScore,
      midtermScore,
      finalScore,
      totalScore,
      gpa: this.gradePoint(totalScore),
      isPassed: totalScore >= 60,
    };
  }

  private resolveGradeWeights(
    components: Array<{ name: string; weight: number; orderNo: number }>,
  ) {
    const defaults = { regular: 30, midterm: 20, final: 50, experiment: 0 };
    if (!components.length) return defaults;
    const weights = { ...defaults };
    for (const component of components) {
      if (component.name.includes('平时') || component.orderNo === 1)
        weights.regular = component.weight;
      if (component.name.includes('期中') || component.orderNo === 2)
        weights.midterm = component.weight;
      if (component.name.includes('期末') || component.orderNo === 3)
        weights.final = component.weight;
      if (component.name.includes('实验') || component.orderNo === 4)
        weights.experiment = component.weight;
    }
    return weights;
  }

  private defaultGradeComponents() {
    return [
      {
        id: 'default-regular',
        name: '平时',
        weight: 30,
        orderNo: 1,
        isRequired: true,
      },
      {
        id: 'default-midterm',
        name: '期中',
        weight: 20,
        orderNo: 2,
        isRequired: true,
      },
      {
        id: 'default-final',
        name: '期末',
        weight: 50,
        orderNo: 3,
        isRequired: true,
      },
      {
        id: 'default-experiment',
        name: '实验',
        weight: 0,
        orderNo: 4,
        isRequired: false,
      },
    ];
  }

  private gradePoint(score: number) {
    if (score >= 90) return 4;
    if (score >= 85) return 3.7;
    if (score >= 80) return 3.3;
    if (score >= 75) return 3;
    if (score >= 70) return 2.7;
    if (score >= 65) return 2.3;
    if (score >= 60) return 2;
    return 0;
  }

  private async resolveCourse(courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: { deletedAt: null, ...this.courseIdentityWhere(courseId) },
      include: {
        courseTeachers: {
          where: { deletedAt: null },
          select: { teacherId: true },
        },
      },
    });
    if (!course)
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course does not exist.',
      });
    return course;
  }

  private assertCanPublishGrades(actor: JwtUser) {
    if (
      actor.dataScopes.some(
        (scope) =>
          scope.scopeType === DataScopeType.ALL ||
          scope.scopeType === DataScopeType.ACADEMIC_ALL,
      )
    )
      return;
    throw new ForbiddenException({
      code: 'GRADE_PUBLISH_ACADEMIC_ONLY',
      message: 'Only academic office accounts can publish grades.',
    });
  }

  private studentIdentityWhere(value: string): Prisma.StudentWhereInput {
    return this.isUuid(value) ? { id: value } : { studentNo: value };
  }

  private courseIdentityWhere(value: string): Prisma.CourseWhereInput {
    return this.isUuid(value) ? { id: value } : { courseCode: value };
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }

  private toGradeItem(record: {
    id: string;
    student: { studentNo: string; name: string; class: { name: string } };
    course: { courseCode: string; name: string; credit: number };
    teacher?: { name: string } | null;
    regularScore: number | null;
    midtermScore: number | null;
    finalScore: number | null;
    experimentScore: number | null;
    totalScore: number | null;
    gpa: number | null;
    isPassed: boolean;
    status: GradeAuditStatus;
    remarks: string | null;
  }) {
    return {
      id: record.id,
      studentId: record.student.studentNo,
      studentName: record.student.name,
      className: record.student.class.name,
      courseCode: record.course.courseCode,
      courseName: record.course.name,
      credit: record.course.credit,
      teacher: record.teacher?.name ?? '',
      regular: record.regularScore ?? 0,
      midterm: record.midtermScore ?? 0,
      final: record.finalScore ?? 0,
      experiment: record.experimentScore ?? 0,
      total: record.totalScore ?? 0,
      gpa: record.gpa ?? 0,
      passed: record.isPassed,
      status: record.status,
      note: record.remarks ?? '',
    };
  }
}
