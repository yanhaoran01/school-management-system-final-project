import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { buildPagePayload } from '@/common/utils/pagination.util';
import { CreateUserDto } from '@/users/dto/create-user.dto';
import { UpdateUserDto } from '@/users/dto/update-user.dto';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import type { JwtUser } from '@/common/types/jwt-user.type';

const userPayloadInclude = {
  userRoles: {
    where: { deletedAt: null },
    include: {
      role: true,
    },
  },
  department: {
    select: { id: true, code: true, name: true },
  },
  class: {
    select: { id: true, code: true, name: true },
  },
  teacher: {
    select: { id: true, employeeNo: true, name: true, email: true },
  },
  student: {
    select: { id: true, studentNo: true, name: true },
  },
  parentStudent: {
    select: { id: true, studentNo: true, name: true },
  },
} satisfies Prisma.UserInclude;

type UserPayload = Prisma.UserGetPayload<{
  include: typeof userPayloadInclude;
}>;
type UserBindingInput = Pick<
  CreateUserDto | UpdateUserDto,
  'departmentId' | 'classId' | 'teacherId' | 'studentId' | 'parentStudentId'
>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async list(query: PaginationQueryDto) {
    const where = query.q
      ? {
          OR: [
            { email: { contains: query.q, mode: 'insensitive' as const } },
            { name: { contains: query.q, mode: 'insensitive' as const } },
          ],
          deletedAt: null,
        }
      : { deletedAt: null };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: userPayloadInclude,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => this.toPayload(item)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async accessPreview(id: string, actor: JwtUser) {
    if (!actor.roles.includes('SUPER_ADMIN')) {
      throw new ForbiddenException({
        code: 'USER_ACCESS_PREVIEW_FORBIDDEN',
        message: '只有超级管理员可以查看账号视角预览。',
      });
    }

    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: {
        department: { select: { id: true, code: true, name: true } },
        class: { select: { id: true, code: true, name: true } },
        teacher: {
          select: { id: true, employeeNo: true, name: true, email: true },
        },
        student: { select: { id: true, studentNo: true, name: true } },
        parentStudent: { select: { id: true, studentNo: true, name: true } },
        userRoles: {
          where: { deletedAt: null },
          include: {
            role: {
              include: {
                dataScopes: {
                  where: { deletedAt: null },
                  include: {
                    department: { select: { id: true, code: true, name: true } },
                    major: { select: { id: true, code: true, name: true } },
                    class: { select: { id: true, code: true, name: true } },
                  },
                },
                rolePermissions: {
                  where: { deletedAt: null },
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: '用户不存在',
      });
    }

    const roles = user.userRoles.map((relation) => relation.role);
    const permissions = Array.from(
      new Map(
        roles
          .flatMap((role) =>
            role.rolePermissions.map((relation) => relation.permission),
          )
          .map((permission) => [permission.code, permission]),
      ).values(),
    ).sort((left, right) => left.module.localeCompare(right.module));
    const roleCodes = roles.map((role) => role.code);
    const permissionCodes = permissions.map((permission) => permission.code);

    const [successfulLoginCount, failedLoginCount] = await Promise.all([
      this.prisma.loginLog.count({
        where: { userId: user.id, success: true, deletedAt: null },
      }),
      this.prisma.auditLog.count({
        where: {
          action: { in: ['AUTH_LOGIN_FAILED', 'AUTH_LOGIN_CHALLENGE_FAILED'] },
          targetId: user.email,
          deletedAt: null,
        },
      }),
    ]);

    return {
      account: {
        id: user.id,
        email: user.email,
        name: user.name,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        department: user.department,
        class: user.class,
        teacher: user.teacher,
        student: user.student,
        parentStudent: user.parentStudent,
        binding: this.bindingPreview(user),
      },
      roles: roles.map((role) => ({
        id: role.id,
        code: role.code,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
      })),
      permissions: permissions.map((permission) => ({
        id: permission.id,
        code: permission.code,
        name: permission.name,
        module: permission.module,
        action: permission.action,
        riskLevel: permission.riskLevel,
      })),
      dataScopes: roles.flatMap((role) =>
        role.dataScopes.map((scope) => ({
          id: scope.id,
          roleCode: role.code,
          scopeType: scope.scopeType,
          scopeValue: scope.scopeValue,
          department: scope.department,
          major: scope.major,
          class: scope.class,
        })),
      ),
      visibleAreas: this.visibleAreas(roleCodes, permissionCodes),
      security: {
        successfulLoginCount,
        failedLoginCount,
        lastLoginAt: user.lastLoginAt,
        challengeRequired: true,
      },
    };
  }

  async create(dto: CreateUserDto, actor: JwtUser) {
    const exists = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (exists) {
      throw new ConflictException({
        code: 'USER_EMAIL_EXISTS',
        message: '邮箱已存在',
      });
    }

    const roles = await this.resolveRoles(dto.roleIds);
    const bindings = await this.resolveIdentityBindings(dto, roles.codes);
    const hash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        passwordHash: hash,
        isActive: dto.isActive ?? true,
        ...bindings,
        createdBy: actor.userId,
        updatedBy: actor.userId,
        userRoles: {
          createMany: {
            data: roles.ids.map((roleId) => ({
              roleId,
              createdBy: actor.userId,
              updatedBy: actor.userId,
            })),
          },
        },
      },
    });

    await this.auditLogsService.log({
      action: 'USER_CREATE',
      actorId: actor.userId,
      targetType: 'user',
      targetId: created.id,
    });

    return this.findPayload(created.id);
  }

  async update(id: string, dto: UpdateUserDto, actor: JwtUser) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: '用户不存在',
      });
    }

    if (
      dto.roleIds &&
      user.id === actor.userId &&
      !actor.roles.includes('SUPER_ADMIN')
    ) {
      throw new ForbiddenException({
        code: 'ROLE_SELF_ESCALATION_FORBIDDEN',
        message: '普通管理员不能给自己提升权限',
      });
    }

    const nextRoles = dto.roleIds
      ? await this.resolveRoles(dto.roleIds)
      : {
          ids: user.userRoles
            .filter((relation) => !relation.deletedAt)
            .map((relation) => relation.roleId),
          codes: user.userRoles
            .filter((relation) => !relation.deletedAt)
            .map((relation) => relation.role.code),
        };
    const field = <K extends keyof UserBindingInput>(key: K) =>
      Object.prototype.hasOwnProperty.call(dto, key) ? dto[key] : user[key];
    const bindings = await this.resolveIdentityBindings(
      {
        departmentId: field('departmentId'),
        classId: field('classId'),
        teacherId: field('teacherId'),
        studentId: field('studentId'),
        parentStudentId: field('parentStudentId'),
      },
      nextRoles.codes,
    );
    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : undefined;

    try {
      await this.prisma.$transaction(async (tx) => {
        if (dto.roleIds) {
          const changedAt = new Date();
          await tx.userRole.updateMany({
            where: { userId: id, deletedAt: null },
            data: { deletedAt: changedAt, updatedBy: actor.userId },
          });
          for (const roleId of nextRoles.ids) {
            await tx.userRole.upsert({
              where: {
                userId_roleId: {
                  userId: id,
                  roleId,
                },
              },
              update: {
                deletedAt: null,
                updatedBy: actor.userId,
              },
              create: {
                userId: id,
                roleId,
                createdBy: actor.userId,
                updatedBy: actor.userId,
              },
            });
          }
        }
        await tx.user.update({
          where: { id },
          data: {
            email: dto.email,
            name: dto.name,
            isActive: dto.isActive,
            passwordHash,
            ...bindings,
            updatedBy: actor.userId,
          },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'USER_EMAIL_EXISTS',
          message: '邮箱已存在',
          details: error.meta,
        });
      }
      throw error;
    }

    await this.auditLogsService.log({
      action: 'USER_UPDATE',
      actorId: actor.userId,
      targetType: 'user',
      targetId: id,
      details: {
        ...dto,
        password: dto.password ? '[updated]' : undefined,
      },
    });

    return this.findPayload(id);
  }

  async remove(id: string, actor: JwtUser) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: '用户不存在',
      });
    }
    if (user.id === actor.userId) {
      throw new ForbiddenException({
        code: 'USER_SELF_DELETE_FORBIDDEN',
        message: '不能删除当前登录用户',
      });
    }

    await this.prisma.$transaction([
      this.prisma.userRole.updateMany({
        where: { userId: id, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actor.userId },
      }),
      this.prisma.loginLog.updateMany({
        where: { userId: id, revokedAt: null, deletedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id },
        data: {
          isActive: false,
          deletedAt: new Date(),
          updatedBy: actor.userId,
        },
      }),
    ]);

    await this.auditLogsService.log({
      action: 'USER_DELETE',
      actorId: actor.userId,
      targetType: 'user',
      targetId: id,
      details: { email: user.email, name: user.name },
    });

    return { deleted: true };
  }

  private async resolveRoles(roleIds: string[] | undefined) {
    const ids = Array.from(new Set(roleIds ?? []));
    if (!ids.length) {
      throw new BadRequestException({
        code: 'USER_ROLE_REQUIRED',
        message: '账号至少需要分配一个角色',
      });
    }

    const roles = await this.prisma.role.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true, code: true },
    });
    if (roles.length !== ids.length) {
      throw new BadRequestException({
        code: 'USER_ROLE_INVALID',
        message: '角色不存在或已停用',
      });
    }

    return {
      ids,
      codes: roles.map((role) => role.code),
    };
  }

  private async resolveIdentityBindings(
    input: UserBindingInput,
    roleCodes: string[],
  ) {
    const hasRole = (code: string) => roleCodes.includes(code);
    let departmentId = this.cleanId(input.departmentId);
    let classId = this.cleanId(input.classId);
    let teacherId = this.cleanId(input.teacherId);
    let studentId = this.cleanId(input.studentId);
    let parentStudentId = this.cleanId(input.parentStudentId);

    if (hasRole('STUDENT')) {
      if (!studentId) {
        throw new BadRequestException({
          code: 'USER_STUDENT_BINDING_REQUIRED',
          message: '学生账号必须绑定学生档案',
        });
      }
      const student = await this.findStudentBinding(studentId);
      departmentId = student.departmentId;
      classId = student.classId;
    } else {
      studentId = null;
    }

    if (hasRole('PARENT')) {
      if (!parentStudentId) {
        throw new BadRequestException({
          code: 'USER_PARENT_BINDING_REQUIRED',
          message: '家长账号必须绑定学生档案',
        });
      }
      const student = await this.findStudentBinding(parentStudentId);
      departmentId = student.departmentId;
      classId = student.classId;
    } else {
      parentStudentId = null;
    }

    if (hasRole('TEACHER') || hasRole('COUNSELOR')) {
      if (!teacherId) {
        throw new BadRequestException({
          code: 'USER_TEACHER_BINDING_REQUIRED',
          message: '教师或辅导员账号必须绑定教师档案',
        });
      }
      const teacher = await this.prisma.teacher.findFirst({
        where: { id: teacherId, deletedAt: null },
        select: { departmentId: true },
      });
      if (!teacher) {
        throw new BadRequestException({
          code: 'USER_TEACHER_BINDING_INVALID',
          message: '绑定的教师档案不存在',
        });
      }
      departmentId = departmentId ?? teacher.departmentId;
    } else {
      teacherId = null;
    }

    if (hasRole('COUNSELOR') && !classId) {
      throw new BadRequestException({
        code: 'USER_CLASS_BINDING_REQUIRED',
        message: '辅导员账号必须绑定负责班级',
      });
    }

    if (hasRole('COLLEGE_ADMIN') && !departmentId) {
      throw new BadRequestException({
        code: 'USER_DEPARTMENT_BINDING_REQUIRED',
        message: '院系管理员账号必须绑定院系',
      });
    }

    if (classId) {
      const classItem = await this.prisma.class.findFirst({
        where: { id: classId, deletedAt: null },
        select: { departmentId: true },
      });
      if (!classItem) {
        throw new BadRequestException({
          code: 'USER_CLASS_BINDING_INVALID',
          message: '绑定的班级不存在',
        });
      }
      if (departmentId && departmentId !== classItem.departmentId) {
        throw new BadRequestException({
          code: 'USER_BINDING_MISMATCH',
          message: '绑定班级不属于当前院系',
        });
      }
      departmentId = departmentId ?? classItem.departmentId;
    }

    if (departmentId) {
      const department = await this.prisma.department.findFirst({
        where: { id: departmentId, deletedAt: null },
        select: { id: true },
      });
      if (!department) {
        throw new BadRequestException({
          code: 'USER_DEPARTMENT_BINDING_INVALID',
          message: '绑定的院系不存在',
        });
      }
    }

    return {
      departmentId,
      classId,
      teacherId,
      studentId,
      parentStudentId,
    };
  }

  private async findStudentBinding(studentId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
      select: { departmentId: true, classId: true },
    });
    if (!student) {
      throw new BadRequestException({
        code: 'USER_STUDENT_BINDING_INVALID',
        message: '绑定的学生档案不存在',
      });
    }
    return student;
  }

  private bindingPreview(user: {
    userRoles: Array<{ role: { code: string } }>;
    department: { code: string; name: string } | null;
    class: { code: string; name: string } | null;
    teacher: { employeeNo: string; name: string } | null;
    student: { studentNo: string; name: string } | null;
    parentStudent: { studentNo: string; name: string } | null;
  }) {
    const roleCodes = user.userRoles.map((relation) => relation.role.code);
    if (roleCodes.includes('STUDENT')) {
      return user.student
        ? `${user.student.name} / ${user.student.studentNo}`
        : '学生档案未绑定';
    }
    if (roleCodes.includes('PARENT')) {
      return user.parentStudent
        ? `${user.parentStudent.name} / ${user.parentStudent.studentNo}`
        : '家长绑定学生缺失';
    }
    if (roleCodes.includes('COUNSELOR')) {
      const teacher = user.teacher
        ? `${user.teacher.name} / ${user.teacher.employeeNo}`
        : '教师档案未绑定';
      const className = user.class ? user.class.name : '负责班级未绑定';
      return `${teacher}，${className}`;
    }
    if (roleCodes.includes('TEACHER')) {
      return user.teacher
        ? `${user.teacher.name} / ${user.teacher.employeeNo}`
        : '教师档案未绑定';
    }
    if (roleCodes.includes('COLLEGE_ADMIN')) {
      return user.department
        ? `${user.department.name} / ${user.department.code}`
        : '院系未绑定';
    }
    return '系统账号';
  }

  private visibleAreas(roleCodes: string[], permissionCodes: string[]) {
    const hasRole = (codes: string[]) =>
      roleCodes.some((code) => codes.includes(code));
    const hasPermission = (code: string) => permissionCodes.includes(code);
    const areas = [
      {
        label: '首页工作台',
        path: '/dashboard',
        allowed:
          hasRole(['SUPER_ADMIN', 'ACADEMIC_ADMIN', 'COLLEGE_ADMIN']) &&
          hasPermission('analytics.read'),
      },
      {
        label: '学生档案',
        path: '/students',
        allowed: hasPermission('students.read'),
      },
      {
        label: '教师管理',
        path: '/teachers',
        allowed: hasPermission('courses.read') && !hasRole(['STUDENT', 'PARENT']),
      },
      {
        label: '课程管理',
        path: '/courses',
        allowed: hasPermission('courses.read'),
      },
      {
        label: '成绩录入',
        path: '/grades/input',
        allowed: hasPermission('grades.input'),
      },
      {
        label: '成绩审核',
        path: '/grades/audit',
        allowed: hasPermission('grades.audit'),
      },
      {
        label: '考勤管理',
        path: '/attendance',
        allowed: hasPermission('attendance.manage'),
      },
      {
        label: '通知公告',
        path: '/preview/notices',
        allowed: hasPermission('notifications.read'),
      },
      {
        label: '毕业审核',
        path: '/graduation',
        allowed: hasPermission('graduation.review'),
      },
      {
        label: '用户管理',
        path: '/users',
        allowed: hasRole(['SUPER_ADMIN']) && hasPermission('users.read'),
      },
      {
        label: '学生端',
        path: '/student-portal',
        allowed: hasRole(['STUDENT', 'SUPER_ADMIN']),
      },
      {
        label: '家长端',
        path: '/parent-portal',
        allowed: hasRole(['PARENT', 'SUPER_ADMIN']),
      },
    ];

    return areas.filter((area) => area.allowed);
  }

  private cleanId(value: string | null | undefined) {
    return value?.trim() ? value.trim() : null;
  }

  private async findPayload(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: userPayloadInclude,
    });
    if (!user) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: '用户不存在',
      });
    }
    return this.toPayload(user);
  }

  private toPayload(item: UserPayload) {
    return {
      id: item.id,
      email: item.email,
      name: item.name,
      isActive: item.isActive,
      lastLoginAt: item.lastLoginAt,
      avatarUrl: item.avatarUrl,
      departmentId: item.departmentId,
      classId: item.classId,
      teacherId: item.teacherId,
      studentId: item.studentId,
      parentStudentId: item.parentStudentId,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      department: item.department,
      class: item.class,
      teacher: item.teacher,
      student: item.student,
      parentStudent: item.parentStudent,
      roles: item.userRoles.map((relation) => relation.role),
    };
  }
}
