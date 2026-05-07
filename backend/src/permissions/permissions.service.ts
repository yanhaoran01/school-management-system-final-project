import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { buildPagePayload } from '@/common/utils/pagination.util';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationQueryDto) {
    const where = query.q
      ? {
          deletedAt: null,
          OR: [
            { code: { contains: query.q, mode: 'insensitive' as const } },
            { name: { contains: query.q, mode: 'insensitive' as const } },
            { module: { contains: query.q, mode: 'insensitive' as const } },
          ],
        }
      : { deletedAt: null };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.permission.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: [{ module: 'asc' }, { code: 'asc' }],
      }),
      this.prisma.permission.count({ where }),
    ]);

    return buildPagePayload(items, query.page, query.pageSize, total);
  }
}
