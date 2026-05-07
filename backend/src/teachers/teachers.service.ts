import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { buildPagePayload } from '@/common/utils/pagination.util';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateTeacherDto } from '@/teachers/dto/create-teacher.dto';
import { ListTeachersQueryDto } from '@/teachers/dto/list-teachers-query.dto';
import { UpdateTeacherDto } from '@/teachers/dto/update-teacher.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

const teacherInclude = {
  department: true,
  _count: {
    select: {
      primaryCourses: true,
      counselorClasses: true,
      students: true,
    },
  },
} satisfies Prisma.TeacherInclude;

type TeacherEntity = Prisma.TeacherGetPayload<{
  include: typeof teacherInclude;
}>;

@Injectable()
export class TeachersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
    private readonly dataScope: DataScopeService,
  ) {}

  async list(query: ListTeachersQueryDto, actor: JwtUser) {
    const filters: Prisma.TeacherWhereInput[] = [
      this.dataScope.teacherWhere(actor),
    ];
    const where: Prisma.TeacherWhereInput = {
      deletedAt: null,
      AND: filters,
    };

    if (query.q) {
      filters.push({
        OR: [
          { employeeNo: { contains: query.q, mode: 'insensitive' } },
          { name: { contains: query.q, mode: 'insensitive' } },
          { email: { contains: query.q, mode: 'insensitive' } },
          { phone: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }
    if (query.departmentId) filters.push({ departmentId: query.departmentId });
    if (query.isActive === 'true') filters.push({ isActive: true });
    if (query.isActive === 'false') filters.push({ isActive: false });

    const [items, total] = await this.prisma.$transaction([
      this.prisma.teacher.findMany({
        where,
        include: teacherInclude,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: this.buildOrderBy(query),
      }),
      this.prisma.teacher.count({ where }),
    ]);

    return buildPagePayload(
      items.map((teacher) => this.toItem(teacher)),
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

    const departments = await this.prisma.department.findMany({
      where: departmentWhere,
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    });

    return {
      departments,
    };
  }

  async create(dto: CreateTeacherDto, actor: JwtUser) {
    await this.assertDepartmentInScope(
      dto.departmentId,
      actor,
      'TEACHER_CREATE_SCOPE_FORBIDDEN',
    );
    try {
      const created = await this.prisma.teacher.create({
        data: {
          ...dto,
          isActive: dto.isActive ?? true,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        },
        include: teacherInclude,
      });

      await this.auditLogsService.log({
        action: 'TEACHER_CREATE',
        actorId: actor.userId,
        targetType: 'teacher',
        targetId: created.id,
        details: { employeeNo: created.employeeNo, name: created.name },
      });

      return this.toItem(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'TEACHER_UNIQUE_CONFLICT',
          message: 'Teacher employee number or email already exists.',
          details: error.meta,
        });
      }
      throw error;
    }
  }

  async findOne(idOrNo: string, actor: JwtUser) {
    const teacher = await this.resolveTeacher(idOrNo, actor);
    return this.toItem(teacher);
  }

  async update(idOrNo: string, dto: UpdateTeacherDto, actor: JwtUser) {
    const teacher = await this.resolveTeacher(idOrNo, actor);
    if (dto.departmentId) {
      await this.assertDepartmentInScope(
        dto.departmentId,
        actor,
        'TEACHER_UPDATE_SCOPE_FORBIDDEN',
      );
    }
    try {
      const updated = await this.prisma.teacher.update({
        where: { id: teacher.id },
        data: {
          ...dto,
          updatedBy: actor.userId,
        },
        include: teacherInclude,
      });

      await this.auditLogsService.log({
        action: 'TEACHER_UPDATE',
        actorId: actor.userId,
        targetType: 'teacher',
        targetId: teacher.id,
        details: dto as Record<string, unknown>,
      });

      return this.toItem(updated);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'TEACHER_UNIQUE_CONFLICT',
          message: 'Teacher employee number or email already exists.',
          details: error.meta,
        });
      }
      throw error;
    }
  }

  async remove(idOrNo: string, actor: JwtUser) {
    const teacher = await this.resolveTeacher(idOrNo, actor);
    await this.prisma.teacher.update({
      where: { id: teacher.id },
      data: {
        deletedAt: new Date(),
        isActive: false,
        updatedBy: actor.userId,
      },
    });

    await this.auditLogsService.log({
      action: 'TEACHER_DELETE',
      actorId: actor.userId,
      targetType: 'teacher',
      targetId: teacher.id,
      details: { employeeNo: teacher.employeeNo, name: teacher.name },
    });

    return { deleted: true };
  }

  private async resolveTeacher(idOrNo: string, actor: JwtUser) {
    const identifierWhere: Prisma.TeacherWhereInput = this.isUuid(idOrNo)
      ? { OR: [{ id: idOrNo }, { employeeNo: idOrNo }] }
      : { employeeNo: idOrNo };

    const teacher = await this.prisma.teacher.findFirst({
      where: {
        deletedAt: null,
        AND: [identifierWhere, this.dataScope.teacherWhere(actor)],
      },
      include: teacherInclude,
    });

    if (!teacher) {
      throw new NotFoundException({
        code: 'TEACHER_NOT_FOUND',
        message: 'Teacher does not exist.',
      });
    }

    return teacher;
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }

  private async assertDepartmentInScope(
    departmentId: string | undefined,
    actor: JwtUser,
    code: string,
  ) {
    if (!departmentId) return;
    const department = await this.prisma.department.findFirst({
      where: {
        id: departmentId,
        deletedAt: null,
        AND: [this.dataScope.departmentWhere(actor)],
      },
      select: { id: true },
    });
    if (!department) {
      throw new NotFoundException({
        code,
        message: "Department is outside the current account's data scope.",
      });
    }
  }

  private buildOrderBy(
    query: ListTeachersQueryDto,
  ): Prisma.TeacherOrderByWithRelationInput {
    const direction = query.sortOrder ?? 'desc';
    switch (query.sortBy) {
      case 'employeeNo':
      case 'name':
      case 'email':
      case 'title':
      case 'isActive':
      case 'updatedAt':
        return { [query.sortBy]: direction };
      default:
        return { updatedAt: 'desc' };
    }
  }

  private toItem(teacher: TeacherEntity) {
    return {
      id: teacher.id,
      employeeNo: teacher.employeeNo,
      name: teacher.name,
      email: teacher.email,
      phone: teacher.phone ?? '',
      title: teacher.title ?? '',
      departmentId: teacher.departmentId,
      department: teacher.department.name,
      isActive: teacher.isActive,
      status: teacher.isActive ? '在职' : '停用',
      primaryCourseCount: teacher._count.primaryCourses,
      counselorClassCount: teacher._count.counselorClasses,
      adviseeCount: teacher._count.students,
      updatedAt: teacher.updatedAt.toISOString(),
    };
  }
}
