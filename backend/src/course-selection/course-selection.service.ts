import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CourseStatus,
  DataScopeType,
  EnrollmentStatus,
  StudentStatus,
} from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { ListCoursesQueryDto } from '@/courses/dto/list-courses-query.dto';
import { CoursesService } from '@/courses/courses.service';
import { EnrollCourseDto } from '@/course-selection/dto/enroll-course.dto';
import { DropCourseDto } from '@/course-selection/dto/drop-course.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Injectable()
export class CourseSelectionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly coursesService: CoursesService,
    private readonly auditLogsService: AuditLogsService,
    private readonly dataScope: DataScopeService,
  ) {}

  async batches() {
    return this.prisma.courseSelectionBatch.findMany({
      where: { deletedAt: null },
      orderBy: { startAt: 'desc' },
    });
  }

  async rules(batchId?: string) {
    const batch = await this.resolveBatch(batchId);
    return this.prisma.courseSelectionRule.findMany({
      where: { batchId: batch.id, deletedAt: null },
      orderBy: { ruleKey: 'asc' },
    });
  }

  async availableCourses(query: ListCoursesQueryDto, actor: JwtUser) {
    return this.coursesService.list(query, actor);
  }

  async mySchedule(actor: JwtUser, studentId?: string) {
    const student = await this.resolveStudent(actor, studentId);
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: {
        studentId: student.id,
        deletedAt: null,
        status: EnrollmentStatus.ENROLLED,
      },
      include: {
        course: {
          include: {
            schedules: {
              where: { deletedAt: null },
              orderBy: [{ weekday: 'asc' }, { startPeriod: 'asc' }],
            },
            primaryTeacher: true,
          },
        },
      },
      orderBy: { selectedAt: 'desc' },
    });

    return enrollments.map((enrollment) => ({
      enrollmentId: enrollment.id,
      courseId: enrollment.courseId,
      code: enrollment.course.courseCode,
      name: enrollment.course.name,
      teacher: enrollment.course.primaryTeacher?.name ?? '',
      credit: enrollment.course.credit,
      schedules: enrollment.course.schedules.map((schedule) => ({
        weekday: schedule.weekday,
        startPeriod: schedule.startPeriod,
        endPeriod: schedule.endPeriod,
        place: schedule.place,
        weekPattern: schedule.weekPattern,
        weekStart: schedule.weekStart,
        weekEnd: schedule.weekEnd,
      })),
      selectedAt: enrollment.selectedAt,
    }));
  }

  async enroll(dto: EnrollCourseDto, actor: JwtUser) {
    this.assertCanMutateSelection(actor);
    const [student, batch, course] = await Promise.all([
      this.resolveStudent(actor, dto.studentId),
      this.resolveBatch(dto.batchId),
      this.prisma.course.findFirst({
        where: {
          deletedAt: null,
          AND: [
            this.courseIdentityWhere(dto.courseId),
            this.dataScope.courseWhere(actor),
          ],
        },
        include: { schedules: { where: { deletedAt: null } } },
      }),
    ]);

    if (!course)
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course does not exist.',
      });
    this.assertStudentCanSelect(student.status);
    this.assertBatchOpen(batch.startAt, batch.endAt);

    return this.prisma.$transaction(async (tx) => {
      const lockedCourse = await tx.course.findUnique({
        where: { id: course.id },
      });
      if (!lockedCourse)
        throw new NotFoundException({
          code: 'COURSE_NOT_FOUND',
          message: 'Course does not exist.',
        });
      if (lockedCourse.status === CourseStatus.DISABLED) {
        throw new BadRequestException({
          code: 'COURSE_DISABLED',
          message: 'Course is disabled.',
        });
      }
      if (
        lockedCourse.selectedCount >= lockedCourse.capacity ||
        lockedCourse.status === CourseStatus.FULL
      ) {
        throw new BadRequestException({
          code: 'COURSE_CAPACITY_FULL',
          message: 'Course capacity is full.',
        });
      }

      const existing = await tx.courseEnrollment.findFirst({
        where: {
          batchId: batch.id,
          courseId: course.id,
          studentId: student.id,
          deletedAt: null,
          status: EnrollmentStatus.ENROLLED,
        },
      });
      if (existing) {
        throw new BadRequestException({
          code: 'COURSE_ALREADY_ENROLLED',
          message: 'Course already selected.',
        });
      }

      const currentEnrollments = await tx.courseEnrollment.findMany({
        where: {
          batchId: batch.id,
          studentId: student.id,
          deletedAt: null,
          status: EnrollmentStatus.ENROLLED,
        },
        include: {
          course: { include: { schedules: { where: { deletedAt: null } } } },
        },
      });
      const totalCredits = currentEnrollments.reduce(
        (sum, enrollment) => sum + enrollment.course.credit,
        0,
      );
      if (totalCredits + lockedCourse.credit > batch.maxCredits) {
        throw new BadRequestException({
          code: 'MAX_CREDITS_EXCEEDED',
          message: 'Maximum selectable credits exceeded.',
        });
      }

      const conflict = currentEnrollments.some((enrollment) =>
        enrollment.course.schedules.some((existingSchedule) =>
          course.schedules.some(
            (nextSchedule) =>
              existingSchedule.weekday === nextSchedule.weekday &&
              existingSchedule.startPeriod <= nextSchedule.endPeriod &&
              existingSchedule.endPeriod >= nextSchedule.startPeriod,
          ),
        ),
      );
      if (conflict) {
        throw new BadRequestException({
          code: 'COURSE_TIME_CONFLICT',
          message: 'Course time conflicts with selected schedule.',
        });
      }

      const enrollment = await tx.courseEnrollment.create({
        data: {
          batchId: batch.id,
          courseId: course.id,
          studentId: student.id,
          status: EnrollmentStatus.ENROLLED,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
      });
      const nextSelectedCount = lockedCourse.selectedCount + 1;
      await tx.course.update({
        where: { id: course.id },
        data: {
          selectedCount: nextSelectedCount,
          status:
            nextSelectedCount >= lockedCourse.capacity
              ? CourseStatus.FULL
              : lockedCourse.status,
          updatedBy: actor.userId,
        },
      });

      await this.auditLogsService.log({
        action: 'COURSE_ENROLL',
        actorId: actor.userId,
        targetType: 'course_enrollment',
        targetId: enrollment.id,
        details: {
          studentNo: student.studentNo,
          courseCode: course.courseCode,
        },
      });

      return { enrolled: true, enrollmentId: enrollment.id };
    });
  }

  async drop(dto: DropCourseDto, actor: JwtUser) {
    this.assertCanMutateSelection(actor);
    const [student, batch] = await Promise.all([
      this.resolveStudent(actor, dto.studentId),
      this.resolveBatch(dto.batchId),
    ]);
    if (batch.dropDeadline && new Date() > batch.dropDeadline) {
      throw new BadRequestException({
        code: 'DROP_DEADLINE_EXPIRED',
        message: 'Course drop deadline has expired.',
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const enrollment = await tx.courseEnrollment.findFirst({
        where: {
          batchId: batch.id,
          studentId: student.id,
          deletedAt: null,
          status: EnrollmentStatus.ENROLLED,
          course: {
            AND: [
              this.courseIdentityWhere(dto.courseId),
              this.dataScope.courseWhere(actor),
            ],
          },
        },
        include: { course: true },
      });
      if (!enrollment) {
        throw new NotFoundException({
          code: 'ENROLLMENT_NOT_FOUND',
          message: 'Selected course record does not exist.',
        });
      }

      await tx.courseEnrollment.update({
        where: { id: enrollment.id },
        data: {
          status: EnrollmentStatus.DROPPED,
          droppedAt: new Date(),
          dropReason: dto.reason,
          updatedBy: actor.userId,
        },
      });
      await tx.course.update({
        where: { id: enrollment.courseId },
        data: {
          selectedCount: Math.max(0, enrollment.course.selectedCount - 1),
          status:
            enrollment.course.status === CourseStatus.FULL
              ? CourseStatus.NORMAL
              : enrollment.course.status,
          updatedBy: actor.userId,
        },
      });

      await this.auditLogsService.log({
        action: 'COURSE_DROP',
        actorId: actor.userId,
        targetType: 'course_enrollment',
        targetId: enrollment.id,
        details: {
          studentNo: student.studentNo,
          courseCode: enrollment.course.courseCode,
          reason: dto.reason,
        },
      });

      return { dropped: true };
    });
  }

  private async resolveBatch(batchId?: string) {
    const batch = batchId
      ? await this.prisma.courseSelectionBatch.findFirst({
          where: { id: batchId, deletedAt: null },
        })
      : await this.prisma.courseSelectionBatch.findFirst({
          where: { deletedAt: null, status: 'OPEN' },
          orderBy: { startAt: 'desc' },
        });
    if (!batch)
      throw new NotFoundException({
        code: 'SELECTION_BATCH_NOT_FOUND',
        message: 'Course selection batch does not exist.',
      });
    return batch;
  }

  private async resolveStudent(actor: JwtUser, studentId?: string) {
    const target = studentId ?? actor.studentId ?? actor.parentStudentId;
    if (!target) {
      throw new BadRequestException({
        code: 'STUDENT_REQUIRED',
        message: 'Student id is required.',
      });
    }
    const student = await this.prisma.student.findFirst({
      where: {
        deletedAt: null,
        AND: [
          this.isUuid(target)
            ? { OR: [{ id: target }, { studentNo: target }] }
            : { studentNo: target },
          this.dataScope.studentWhere(actor),
        ],
      },
    });
    if (!student)
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Student does not exist.',
      });
    return student;
  }

  private assertCanMutateSelection(actor: JwtUser) {
    if (
      actor.dataScopes.some(
        (scope) =>
          scope.scopeType === DataScopeType.ALL ||
          scope.scopeType === DataScopeType.ACADEMIC_ALL ||
          (scope.scopeType === DataScopeType.STUDENT_SELF && !!actor.studentId),
      )
    ) {
      return;
    }
    throw new ForbiddenException({
      code: 'COURSE_SELECTION_ACADEMIC_ONLY',
      message:
        'Only students themselves or academic office accounts can change course selections.',
    });
  }

  private assertStudentCanSelect(status: StudentStatus) {
    if (
      status === StudentStatus.DROPPED ||
      status === StudentStatus.GRADUATED
    ) {
      throw new BadRequestException({
        code: 'STUDENT_STATUS_FORBIDDEN',
        message: 'Dropped or graduated students cannot select courses.',
      });
    }
    if (status === StudentStatus.SUSPENDED) {
      throw new BadRequestException({
        code: 'STUDENT_SUSPENDED',
        message: 'Suspended students cannot select current-term courses.',
      });
    }
  }

  private assertBatchOpen(startAt: Date, endAt: Date) {
    const now = new Date();
    if (now < startAt || now > endAt) {
      throw new BadRequestException({
        code: 'SELECTION_BATCH_CLOSED',
        message: 'Current time is outside the course selection window.',
      });
    }
  }

  private courseIdentityWhere(value: string) {
    return this.isUuid(value) ? { id: value } : { courseCode: value };
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }
}
