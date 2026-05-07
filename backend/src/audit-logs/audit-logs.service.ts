import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    action: string;
    actorId?: string | null;
    targetType?: string | null;
    targetId?: string | null;
    details?: Record<string, unknown> | null;
    ip?: string | null;
    userAgent?: string | null;
  }) {
    await this.prisma.auditLog.create({
      data: {
        action: params.action,
        actorId: params.actorId ?? null,
        targetType: params.targetType ?? null,
        targetId: params.targetId ?? null,
        details: params.details
          ? (params.details as Prisma.InputJsonValue)
          : undefined,
        ip: params.ip ?? null,
        userAgent: params.userAgent ?? null,
      },
    });
  }
}
