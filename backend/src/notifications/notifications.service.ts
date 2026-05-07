import { Injectable, NotFoundException } from '@nestjs/common';
import {
  NotificationPriority,
  NotificationStatus,
  Prisma,
} from '@prisma/client';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import { PrismaService } from '@/prisma/prisma.service';
import { buildPagePayload } from '@/common/utils/pagination.util';
import type { JwtUser } from '@/common/types/jwt-user.type';
import { CreateNotificationDto } from '@/notifications/dto/create-notification.dto';
import { ListNotificationsQueryDto } from '@/notifications/dto/list-notifications-query.dto';
import { PushNotificationDto } from '@/notifications/dto/push-notification.dto';

const DEFAULT_TARGET_ROLES = ['STUDENT', 'PARENT'];

type NotificationWithCounts = Prisma.NotificationGetPayload<{
  include: {
    publisher: true;
    reads: true;
    _count: { select: { receivers: true; reads: true } };
  };
}>;

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  async list(query: ListNotificationsQueryDto, actor: JwtUser) {
    const where = this.buildWhere(query, actor);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        include: {
          publisher: true,
          reads: { where: { userId: actor.userId, deletedAt: null } },
          _count: {
            select: {
              receivers: { where: { deletedAt: null } },
              reads: { where: { deletedAt: null } },
            },
          },
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.notification.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => this.toItem(item, actor)),
      query.page,
      query.pageSize,
      total,
    );
  }

  async summary(query: ListNotificationsQueryDto, actor: JwtUser) {
    const where = this.buildWhere(query, actor);
    const [
      total,
      urgent,
      important,
      normal,
      draft,
      published,
      revoked,
      delivered,
      read,
    ] = await Promise.all([
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { ...where, priority: NotificationPriority.URGENT },
      }),
      this.prisma.notification.count({
        where: { ...where, priority: NotificationPriority.IMPORTANT },
      }),
      this.prisma.notification.count({
        where: { ...where, priority: NotificationPriority.NORMAL },
      }),
      this.prisma.notification.count({
        where: { ...where, status: NotificationStatus.DRAFT },
      }),
      this.prisma.notification.count({
        where: { ...where, status: NotificationStatus.PUBLISHED },
      }),
      this.prisma.notification.count({
        where: { ...where, status: NotificationStatus.REVOKED },
      }),
      this.prisma.notificationReceiver.count({
        where: {
          deletedAt: null,
          notification: where,
          deliveryStatus: 'DELIVERED',
        },
      }),
      this.prisma.notificationRead.count({
        where: { deletedAt: null, notification: where },
      }),
    ]);
    const unread = Math.max(delivered - read, 0);

    return {
      total,
      urgent,
      important,
      normal,
      draft,
      published,
      revoked,
      delivered,
      read,
      unread,
      readRate: delivered > 0 ? Math.round((read / delivered) * 100) : 0,
    };
  }

  async create(dto: CreateNotificationDto, actor: JwtUser) {
    const targetRoles = this.normalizeTargetRoles(dto.targetRoles);
    const targetUsers = await this.findTargetUsers(targetRoles);
    const noticeNo = await this.nextNoticeNo();
    const now = new Date();
    const notification = await this.prisma.notification.create({
      data: {
        noticeNo,
        title: dto.title.trim(),
        content: dto.content.trim(),
        scope: dto.scope.trim(),
        priority: dto.priority,
        status: NotificationStatus.PUBLISHED,
        publisherId: actor.userId,
        publishedAt: now,
        createdBy: actor.userId,
        updatedBy: actor.userId,
        receivers: {
          createMany: {
            data: targetUsers.map((user) => ({
              userId: user.id,
              deliveryStatus: 'DELIVERED',
              deliveredAt: now,
            })),
            skipDuplicates: true,
          },
        },
      },
      include: {
        publisher: true,
        reads: { where: { userId: actor.userId, deletedAt: null } },
        _count: {
          select: {
            receivers: { where: { deletedAt: null } },
            reads: { where: { deletedAt: null } },
          },
        },
      },
    });

    await this.auditLogsService.log({
      action: 'NOTIFICATION_PUBLISH',
      actorId: actor.userId,
      targetType: 'notification',
      targetId: notification.id,
      details: {
        noticeNo: notification.noticeNo,
        targetRoles,
        receivers: targetUsers.length,
      },
    });

    return this.toItem(notification, actor);
  }

  async push(id: string, dto: PushNotificationDto, actor: JwtUser) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, deletedAt: null },
    });
    if (!notification)
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification does not exist.',
      });

    const targetRoles = this.normalizeTargetRoles(dto.targetRoles);
    const targetUsers = await this.findTargetUsers(targetRoles);
    const now = new Date();
    const created = await this.prisma.notificationReceiver.createMany({
      data: targetUsers.map((user) => ({
        notificationId: notification.id,
        userId: user.id,
        deliveryStatus: 'DELIVERED',
        deliveredAt: now,
      })),
      skipDuplicates: true,
    });

    await this.auditLogsService.log({
      action: 'NOTIFICATION_PUSH',
      actorId: actor.userId,
      targetType: 'notification',
      targetId: notification.id,
      details: {
        noticeNo: notification.noticeNo,
        targetRoles,
        receivers: created.count,
      },
    });

    return {
      notificationId: notification.id,
      pushed: created.count,
      targetRoles,
    };
  }

  async markRead(id: string, actor: JwtUser) {
    const now = new Date();
    const notification = await this.prisma.notification.findFirst({
      where: {
        id,
        deletedAt: null,
        ...(!this.canManageNotifications(actor)
          ? {
              status: NotificationStatus.PUBLISHED,
              OR: [
                { scope: '全校' },
                {
                  receivers: {
                    some: { userId: actor.userId, deletedAt: null },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        publisher: true,
        reads: { where: { userId: actor.userId, deletedAt: null } },
        _count: {
          select: {
            receivers: { where: { deletedAt: null } },
            reads: { where: { deletedAt: null } },
          },
        },
      },
    });
    if (!notification)
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification does not exist.',
      });

    await this.prisma.notificationRead.upsert({
      where: {
        notificationId_userId: {
          notificationId: id,
          userId: actor.userId,
        },
      },
      update: {
        deletedAt: null,
        readAt: now,
        updatedAt: now,
      },
      create: {
        notificationId: id,
        userId: actor.userId,
      },
    });

    await this.auditLogsService.log({
      action: 'NOTIFICATION_READ',
      actorId: actor.userId,
      targetType: 'notification',
      targetId: notification.id,
      details: {
        noticeNo: notification.noticeNo,
      },
    });

    return { ...this.toItem(notification, actor), hasRead: true };
  }

  async exportReads(query: ListNotificationsQueryDto, actor: JwtUser) {
    const where = this.buildWhere(query, actor);
    const rows = await this.prisma.notificationReceiver.findMany({
      where: { deletedAt: null, notification: where },
      include: {
        notification: true,
        user: {
          include: {
            noticeReads: {
              where: { deletedAt: null },
              select: { notificationId: true, readAt: true },
            },
            userRoles: {
              where: { deletedAt: null },
              include: { role: true },
            },
          },
        },
      },
      orderBy: [
        { notification: { publishedAt: 'desc' } },
        { deliveredAt: 'desc' },
      ],
    });

    await this.auditLogsService.log({
      action: 'NOTIFICATION_READ_EXPORT',
      actorId: actor.userId,
      targetType: 'notification',
      details: {
        rows: rows.length,
        q: query.q ?? null,
        status: query.status ?? null,
        priority: query.priority ?? null,
      },
    });

    return rows.map((row) => {
      const read = row.user.noticeReads.find(
        (item) => item.notificationId === row.notificationId,
      );
      return {
        noticeNo: row.notification.noticeNo,
        title: row.notification.title,
        scope: row.notification.scope,
        priority: row.notification.priority,
        status: row.notification.status,
        publishedAt: row.notification.publishedAt,
        receiverName: row.user.name,
        receiverEmail: row.user.email,
        receiverRoles: row.user.userRoles
          .map((item) => item.role.name)
          .join(' / '),
        deliveryStatus: row.deliveryStatus,
        deliveredAt: row.deliveredAt,
        readAt: read?.readAt ?? null,
        readStatus: read ? 'READ' : 'UNREAD',
      };
    });
  }

  private buildWhere(
    query: ListNotificationsQueryDto,
    actor: JwtUser,
  ): Prisma.NotificationWhereInput {
    const filters: Prisma.NotificationWhereInput[] = [];
    if (query.q) {
      filters.push({
        OR: [
          { title: { contains: query.q, mode: 'insensitive' } },
          { content: { contains: query.q, mode: 'insensitive' } },
          { noticeNo: { contains: query.q, mode: 'insensitive' } },
          { scope: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }
    if (query.priority) filters.push({ priority: query.priority });
    if (query.status) filters.push({ status: query.status });
    if (query.scope)
      filters.push({ scope: { contains: query.scope, mode: 'insensitive' } });
    if (!this.canManageNotifications(actor)) {
      filters.push({
        status: NotificationStatus.PUBLISHED,
        OR: [
          { scope: '全校' },
          { receivers: { some: { userId: actor.userId, deletedAt: null } } },
        ],
      });
    }

    return {
      deletedAt: null,
      AND: filters,
    };
  }

  private canManageNotifications(actor: JwtUser) {
    return actor.permissions.some((permission) =>
      [
        'notifications.publish',
        'notifications.push',
        'notifications.export',
      ].includes(permission),
    );
  }

  private toItem(notification: NotificationWithCounts, actor: JwtUser) {
    const hasRead = notification.reads?.some(
      (read) => read.userId === actor.userId && !read.deletedAt,
    );
    return {
      id: notification.id,
      noticeNo: notification.noticeNo,
      title: notification.title,
      content: notification.content,
      scope: notification.scope,
      priority: notification.priority,
      status: notification.status,
      publisher: notification.publisher?.name ?? '',
      publishedAt: notification.publishedAt,
      createdAt: notification.createdAt,
      updatedAt: notification.updatedAt,
      receiverCount: notification._count.receivers,
      readCount: notification._count.reads,
      unreadCount: Math.max(
        notification._count.receivers - notification._count.reads,
        0,
      ),
      readRate:
        notification._count.receivers > 0
          ? Math.round(
              (notification._count.reads / notification._count.receivers) * 100,
            )
          : 0,
      canManage: this.canManageNotifications(actor),
      hasRead: !!hasRead,
    };
  }

  private normalizeTargetRoles(values: string[] | undefined) {
    const roles = (values?.length ? values : DEFAULT_TARGET_ROLES)
      .map((role) => role.trim())
      .filter(Boolean);
    return Array.from(new Set(roles));
  }

  private async findTargetUsers(targetRoles: string[]) {
    return this.prisma.user.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        userRoles: {
          some: {
            deletedAt: null,
            role: { code: { in: targetRoles }, deletedAt: null },
          },
        },
      },
      select: { id: true },
    });
  }

  private async nextNoticeNo() {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `N${date}`;
    const count = await this.prisma.notification.count({
      where: {
        noticeNo: { startsWith: prefix },
      },
    });
    return `${prefix}${String(count + 1).padStart(4, '0')}`;
  }
}
