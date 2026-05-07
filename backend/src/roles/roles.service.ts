import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { buildPagePayload } from '@/common/utils/pagination.util';
import { CreateRoleDto } from '@/roles/dto/create-role.dto';
import { UpdateRoleDto } from '@/roles/dto/update-role.dto';
import { UpdateRolePermissionsDto } from '@/roles/dto/update-role-permissions.dto';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async list(query: PaginationQueryDto) {
    const where = query.q
      ? {
          deletedAt: null,
          OR: [
            { name: { contains: query.q, mode: 'insensitive' as const } },
            { code: { contains: query.q, mode: 'insensitive' as const } },
          ],
        }
      : { deletedAt: null };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.role.findMany({
        where,
        include: {
          rolePermissions: {
            where: { deletedAt: null },
            include: { permission: true },
          },
          dataScopes: {
            where: { deletedAt: null },
          },
          fieldPermissions: {
            where: { deletedAt: null },
          },
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.role.count({ where }),
    ]);

    return buildPagePayload(
      items.map((role) => ({
        ...role,
        permissions: role.rolePermissions.map(
          (relation) => relation.permission,
        ),
      })),
      query.page,
      query.pageSize,
      total,
    );
  }

  async create(dto: CreateRoleDto, actor: JwtUser) {
    const role = await this.prisma.role.create({
      data: {
        name: dto.name,
        code: dto.code,
        description: dto.description,
        createdBy: actor.userId,
        updatedBy: actor.userId,
      },
    });

    if (dto.permissionIds?.length) {
      await this.prisma.rolePermission.createMany({
        data: dto.permissionIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        })),
      });
    }

    await this.auditLogsService.log({
      action: 'ROLE_CREATE',
      actorId: actor.userId,
      targetType: 'role',
      targetId: role.id,
    });

    return this.permissionPreview(role.id);
  }

  async update(id: string, dto: UpdateRoleDto, actor: JwtUser) {
    const role = await this.prisma.role.findFirst({
      where: { id, deletedAt: null },
    });
    if (!role) {
      throw new NotFoundException({
        code: 'ROLE_NOT_FOUND',
        message: 'Role does not exist.',
      });
    }

    const updated = await this.prisma.role.update({
      where: { id },
      data: { ...dto, updatedBy: actor.userId },
    });

    await this.auditLogsService.log({
      action: 'ROLE_UPDATE',
      actorId: actor.userId,
      targetType: 'role',
      targetId: id,
      details: dto as unknown as Record<string, unknown>,
    });

    return updated;
  }

  async updatePermissions(
    id: string,
    dto: UpdateRolePermissionsDto,
    actor: JwtUser,
  ) {
    const role = await this.prisma.role.findFirst({
      where: { id, deletedAt: null },
    });
    if (!role) {
      throw new NotFoundException({
        code: 'ROLE_NOT_FOUND',
        message: 'Role does not exist.',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      const nextPermissionIds = Array.from(new Set(dto.permissionIds));
      const changedAt = new Date();
      await tx.rolePermission.updateMany({
        where: { roleId: id, deletedAt: null },
        data: { deletedAt: changedAt, updatedBy: actor.userId },
      });

      for (const permissionId of nextPermissionIds) {
        await tx.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: id,
              permissionId,
            },
          },
          update: {
            deletedAt: null,
            updatedBy: actor.userId,
          },
          create: {
            roleId: id,
            permissionId,
            createdBy: actor.userId,
            updatedBy: actor.userId,
          },
        });
      }
    });

    await this.auditLogsService.log({
      action: 'ROLE_PERMISSIONS_UPDATE',
      actorId: actor.userId,
      targetType: 'role',
      targetId: id,
      details: { permissionIds: dto.permissionIds },
    });

    return this.permissionPreview(id);
  }

  async remove(id: string, actor: JwtUser) {
    const role = await this.prisma.role.findFirst({
      where: { id, deletedAt: null },
    });
    if (!role) {
      throw new NotFoundException({
        code: 'ROLE_NOT_FOUND',
        message: 'Role does not exist.',
      });
    }
    if (role.isSystem) {
      throw new ForbiddenException({
        code: 'SYSTEM_ROLE_DELETE_FORBIDDEN',
        message: '系统内置角色不能删除。',
      });
    }

    await this.prisma.$transaction([
      this.prisma.userRole.updateMany({
        where: { roleId: id, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actor.userId },
      }),
      this.prisma.rolePermission.updateMany({
        where: { roleId: id, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actor.userId },
      }),
      this.prisma.dataScope.updateMany({
        where: { roleId: id, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actor.userId },
      }),
      this.prisma.fieldPermission.updateMany({
        where: { roleId: id, deletedAt: null },
        data: { deletedAt: new Date(), updatedBy: actor.userId },
      }),
      this.prisma.role.update({
        where: { id },
        data: { deletedAt: new Date(), updatedBy: actor.userId },
      }),
    ]);

    await this.auditLogsService.log({
      action: 'ROLE_DELETE',
      actorId: actor.userId,
      targetType: 'role',
      targetId: id,
      details: { code: role.code, name: role.name },
    });

    return { deleted: true };
  }

  async permissionPreview(id: string) {
    const role = await this.prisma.role.findFirst({
      where: { id, deletedAt: null },
      include: {
        rolePermissions: {
          where: { deletedAt: null },
          include: { permission: true },
        },
        dataScopes: {
          where: { deletedAt: null },
        },
        fieldPermissions: {
          where: { deletedAt: null },
        },
      },
    });

    if (!role) {
      throw new NotFoundException({
        code: 'ROLE_NOT_FOUND',
        message: 'Role does not exist.',
      });
    }

    return {
      role: { id: role.id, code: role.code, name: role.name },
      permissions: role.rolePermissions.map((relation) => relation.permission),
      dataScopes: role.dataScopes,
      fieldPermissions: role.fieldPermissions,
    };
  }
}
