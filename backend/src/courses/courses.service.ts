import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CourseStatus, EnrollmentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { buildPagePayload } from '@/common/utils/pagination.util';
import { CreateCourseDto } from '@/courses/dto/create-course.dto';
import { ListCoursesQueryDto } from '@/courses/dto/list-courses-query.dto';
import { UpdateCourseDto } from '@/courses/dto/update-course.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

const courseInclude = {
  primaryTeacher: true,
  department: true,
  major: true,
  term: true,
  schedules: {
    where: { deletedAt: null },
    orderBy: [{ weekday: 'asc' as const }, { startPeriod: 'asc' as const }],
  },
  courseTeachers: {
    where: { deletedAt: null },
    include: { teacher: true },
  },
  courseClasses: {
    where: { deletedAt: null },
    include: { class: true },
  },
  _count: {
    select: {
      enrollments: {
        where: { deletedAt: null, status: EnrollmentStatus.ENROLLED },
      },
    },
  },
} satisfies Prisma.CourseInclude;

type CourseEntity = Prisma.CourseGetPayload<{ include: typeof courseInclude }>;

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
    private readonly dataScope: DataScopeService,
  ) {}

  async list(query: ListCoursesQueryDto, actor: JwtUser) {
    const filters: Prisma.CourseWhereInput[] = [
      this.dataScope.courseWhere(actor),
    ];
    const where: Prisma.CourseWhereInput = {
      deletedAt: null,
      AND: filters,
    };
    if (query.q) {
      filters.push({
        OR: [
          { courseCode: { contains: query.q, mode: 'insensitive' } },
          { name: { contains: query.q, mode: 'insensitive' } },
          {
            primaryTeacher: {
              name: { contains: query.q, mode: 'insensitive' },
            },
          },
        ],
      });
    }
    if (query.courseType) filters.push({ courseType: query.courseType });
    if (query.status) filters.push({ status: query.status });
    if (query.departmentId) filters.push({ departmentId: query.departmentId });
    if (query.classId)
      filters.push({
        courseClasses: { some: { classId: query.classId, deletedAt: null } },
      });
    if (query.termId) filters.push({ termId: query.termId });

    const [items, total] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where,
        include: courseInclude,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: this.buildOrderBy(query),
      }),
      this.prisma.course.count({ where }),
    ]);

    return buildPagePayload(
      items.map((course) => this.toItem(course)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async create(dto: CreateCourseDto, actor: JwtUser) {
    const { schedules, ...courseData } = dto;
    const normalizedSchedules = this.normalizeSchedules(schedules, actor);
    this.dataScope.assertCourseValuesInScope(
      actor,
      courseData,
      'COURSE_CREATE_SCOPE_FORBIDDEN',
    );
    try {
      const course = await this.prisma.course.create({
        data: {
          ...courseData,
          status: courseData.status ?? CourseStatus.NORMAL,
          selectedCount: 0,
          createdBy: actor.userId,
          updatedBy: actor.userId,
          schedules: normalizedSchedules.length
            ? { create: normalizedSchedules }
            : undefined,
        },
        include: courseInclude,
      });
      await this.auditLogsService.log({
        action: 'COURSE_CREATE',
        actorId: actor.userId,
        targetType: 'course',
        targetId: course.id,
        details: {
          courseCode: course.courseCode,
          name: course.name,
          schedules: normalizedSchedules.length,
        },
      });
      return this.toItem(course);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'COURSE_CODE_EXISTS',
          message: 'Course code already exists.',
          details: error.meta,
        });
      }
      throw error;
    }
  }

  async findOne(idOrCode: string, actor: JwtUser) {
    const course = await this.resolveCourse(idOrCode, actor);
    return this.toItem(course);
  }

  async update(idOrCode: string, dto: UpdateCourseDto, actor: JwtUser) {
    const course = await this.resolveCourse(idOrCode, actor);
    const { schedules, ...courseData } = dto;
    const normalizedSchedules = this.normalizeSchedules(schedules, actor);
    this.dataScope.assertCourseValuesInScope(
      actor,
      {
        departmentId: courseData.departmentId ?? course.departmentId,
        majorId: courseData.majorId ?? course.majorId,
        primaryTeacherId:
          courseData.primaryTeacherId ?? course.primaryTeacherId,
        courseTeachers: course.courseTeachers.map((item) => ({
          teacherId: item.teacherId,
        })),
      },
      'COURSE_UPDATE_SCOPE_FORBIDDEN',
    );
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.course.update({
          where: { id: course.id },
          data: { ...courseData, updatedBy: actor.userId },
        });

        if (schedules) {
          await tx.courseSchedule.updateMany({
            where: { courseId: course.id, deletedAt: null },
            data: { deletedAt: new Date(), updatedBy: actor.userId },
          });
          if (normalizedSchedules.length) {
            await tx.courseSchedule.createMany({
              data: normalizedSchedules.map((schedule) => ({
                ...schedule,
                courseId: course.id,
              })),
            });
          }
        }

        return tx.course.findUniqueOrThrow({
          where: { id: course.id },
          include: courseInclude,
        });
      });
      await this.auditLogsService.log({
        action: 'COURSE_UPDATE',
        actorId: actor.userId,
        targetType: 'course',
        targetId: course.id,
        details: {
          ...(courseData as Record<string, unknown>),
          schedules: schedules ? normalizedSchedules.length : undefined,
        },
      });
      return this.toItem(updated);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'COURSE_CODE_EXISTS',
          message: 'Course code already exists.',
          details: error.meta,
        });
      }
      throw error;
    }
  }

  async remove(idOrCode: string, actor: JwtUser) {
    const course = await this.resolveCourse(idOrCode, actor);
    await this.prisma.course.update({
      where: { id: course.id },
      data: { deletedAt: new Date(), updatedBy: actor.userId },
    });
    await this.auditLogsService.log({
      action: 'COURSE_DELETE',
      actorId: actor.userId,
      targetType: 'course',
      targetId: course.id,
      details: { courseCode: course.courseCode, name: course.name },
    });
    return { deleted: true };
  }

  async students(idOrCode: string, actor: JwtUser, query: ListCoursesQueryDto) {
    const course = await this.resolveCourse(idOrCode, actor);
    const where: Prisma.CourseEnrollmentWhereInput = {
      courseId: course.id,
      deletedAt: null,
      status: 'ENROLLED',
      student: this.dataScope.studentWhere(actor),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.courseEnrollment.findMany({
        where,
        include: {
          student: {
            include: {
              department: true,
              major: true,
              class: true,
            },
          },
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { selectedAt: 'desc' },
      }),
      this.prisma.courseEnrollment.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => ({
        id: item.student.studentNo,
        name: item.student.name,
        department: item.student.department.name,
        major: item.student.major.name,
        className: item.student.class.name,
        selectedAt: item.selectedAt,
      })),
      query.page,
      query.pageSize,
      total,
    );
  }

  async conflicts(idOrCode: string, actor: JwtUser) {
    const course = await this.resolveCourse(idOrCode, actor);
    const schedule = course.schedules[0];
    if (!schedule) return [];

    const conflicts = await this.prisma.course.findMany({
      where: {
        id: { not: course.id },
        deletedAt: null,
        AND: [this.dataScope.courseWhere(actor)],
        schedules: {
          some: {
            deletedAt: null,
            weekday: schedule.weekday,
            startPeriod: { lte: schedule.endPeriod },
            endPeriod: { gte: schedule.startPeriod },
          },
        },
      },
      include: courseInclude,
      take: 20,
    });

    return conflicts.map((item) => ({
      id: item.id,
      code: item.courseCode,
      name: item.name,
      reason: `Time conflict at weekday ${schedule.weekday}, periods ${schedule.startPeriod}-${schedule.endPeriod}.`,
    }));
  }

  private async resolveCourse(idOrCode: string, actor: JwtUser) {
    const identifierWhere: Prisma.CourseWhereInput = this.isUuid(idOrCode)
      ? { OR: [{ id: idOrCode }, { courseCode: idOrCode }] }
      : { courseCode: idOrCode };

    const course = await this.prisma.course.findFirst({
      where: {
        deletedAt: null,
        AND: [identifierWhere, this.dataScope.courseWhere(actor)],
      },
      include: courseInclude,
    });
    if (!course) {
      throw new NotFoundException({
        code: 'COURSE_NOT_FOUND',
        message: 'Course does not exist.',
      });
    }
    return course;
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }

  private buildOrderBy(
    query: ListCoursesQueryDto,
  ): Prisma.CourseOrderByWithRelationInput {
    const direction = query.sortOrder ?? 'desc';
    switch (query.sortBy) {
      case 'courseCode':
      case 'name':
      case 'credit':
      case 'hours':
      case 'capacity':
      case 'selectedCount':
      case 'status':
      case 'updatedAt':
        return { [query.sortBy]: direction };
      default:
        return { updatedAt: 'desc' };
    }
  }

  private normalizeSchedules(
    schedules: CreateCourseDto['schedules'],
    actor: JwtUser,
  ) {
    if (!schedules?.length) return [];
    return schedules.map((schedule) => {
      if (schedule.endPeriod < schedule.startPeriod) {
        throw new BadRequestException({
          code: 'COURSE_SCHEDULE_PERIOD_INVALID',
          message: 'Schedule end period must be greater than start period.',
        });
      }
      if (
        schedule.weekEnd &&
        schedule.weekStart &&
        schedule.weekEnd < schedule.weekStart
      ) {
        throw new BadRequestException({
          code: 'COURSE_SCHEDULE_WEEK_INVALID',
          message: 'Schedule week end must be greater than week start.',
        });
      }
      if (!schedule.place.trim()) {
        throw new BadRequestException({
          code: 'COURSE_SCHEDULE_PLACE_REQUIRED',
          message: 'Schedule place is required.',
        });
      }
      return {
        weekday: schedule.weekday,
        startPeriod: schedule.startPeriod,
        endPeriod: schedule.endPeriod,
        place: schedule.place.trim(),
        weekPattern: schedule.weekPattern?.trim() || null,
        weekStart: schedule.weekStart ?? null,
        weekEnd: schedule.weekEnd ?? null,
        createdBy: actor.userId,
        updatedBy: actor.userId,
      };
    });
  }

  private toItem(course: CourseEntity) {
    const teacher = course.primaryTeacher ?? course.courseTeachers[0]?.teacher;
    const selectedCount = course._count.enrollments;
    const periodCount = course.schedules.reduce(
      (sum, item) => sum + Math.max(0, item.endPeriod - item.startPeriod + 1),
      0,
    );
    const time = course.schedules
      .map((schedule) => this.scheduleLabel(schedule))
      .join(' / ');
    const place = course.schedules
      .map((schedule) => schedule.place)
      .filter(Boolean)
      .join(' / ');
    const effectiveStatus =
      course.status === CourseStatus.DISABLED ||
      course.status === CourseStatus.CONFLICT ||
      course.status === CourseStatus.UNASSIGNED_TEACHER
        ? course.status
        : selectedCount >= course.capacity
          ? CourseStatus.FULL
          : CourseStatus.NORMAL;
    return {
      id: course.id,
      code: course.courseCode,
      courseCode: course.courseCode,
      name: course.name,
      type: this.typeLabel(course.courseType),
      courseType: course.courseType,
      credit: course.credit,
      hours: course.hours,
      teacher: teacher?.name ?? '',
      teacherId: teacher?.id ?? null,
      time,
      place,
      capacity: course.capacity,
      selected: selectedCount,
      selectedCount,
      scheduleCount: course.schedules.length,
      periodCount,
      status: this.statusLabel(effectiveStatus),
      statusCode: effectiveStatus,
      conflictReason:
        course.status === CourseStatus.CONFLICT
          ? '课程时间与同批次课程存在冲突。'
          : undefined,
      canDrop: true,
      department: course.department?.name ?? '',
      major: course.major?.name ?? '',
      term: course.term?.name ?? '',
      schedules: course.schedules.map((schedule) => ({
        weekday: schedule.weekday,
        startPeriod: schedule.startPeriod,
        endPeriod: schedule.endPeriod,
        place: schedule.place,
        weekPattern: schedule.weekPattern,
        weekStart: schedule.weekStart,
        weekEnd: schedule.weekEnd,
      })),
      classes: course.courseClasses.map((item) => ({
        id: item.class.id,
        code: item.class.code,
        name: item.class.name,
      })),
      classIds: course.courseClasses.map((item) => item.classId),
      updatedAt: course.updatedAt,
    };
  }

  private weekdayLabel(weekday: number) {
    return (
      ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][weekday] ??
      `周${weekday}`
    );
  }

  private scheduleLabel(schedule: {
    weekday: number;
    startPeriod: number;
    endPeriod: number;
  }) {
    return `${this.weekdayLabel(schedule.weekday)} ${schedule.startPeriod}-${schedule.endPeriod}节`;
  }

  private typeLabel(type: CourseEntity['courseType']) {
    const labels: Record<CourseEntity['courseType'], string> = {
      REQUIRED: '必修',
      ELECTIVE: '选修',
      PRACTICE: '实践',
    };
    return labels[type];
  }

  private statusLabel(status: CourseEntity['status']) {
    const labels: Record<CourseEntity['status'], string> = {
      NORMAL: '正常',
      FULL: '已满',
      CONFLICT: '冲突',
      UNASSIGNED_TEACHER: '未分配教师',
      DISABLED: '停用',
    };
    return labels[status];
  }
}
