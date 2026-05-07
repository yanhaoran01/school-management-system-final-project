import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DataScopeService } from '@/common/data-scope/data-scope.service';
import { buildPagePayload } from '@/common/utils/pagination.util';
import type { JwtUser } from '@/common/types/jwt-user.type';
import { PrismaService } from '@/prisma/prisma.service';
import { ListOrgQueryDto } from '@/org/dto/list-org-query.dto';

@Injectable()
export class OrgService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dataScope: DataScopeService,
  ) {}

  async departments(query: ListOrgQueryDto, actor: JwtUser) {
    const filters: Prisma.DepartmentWhereInput[] = [
      this.dataScope.departmentWhere(actor),
    ];
    if (query.q) {
      filters.push({
        OR: [
          { code: { contains: query.q, mode: 'insensitive' } },
          { name: { contains: query.q, mode: 'insensitive' } },
          { shortName: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.DepartmentWhereInput = {
      deletedAt: null,
      AND: filters,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.department.findMany({
        where,
        include: {
          _count: {
            select: {
              majors: true,
              classes: true,
              teachers: true,
              students: true,
            },
          },
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { code: 'asc' },
      }),
      this.prisma.department.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        shortName: item.shortName,
        status: item.status,
        majorCount: item._count.majors,
        classCount: item._count.classes,
        teacherCount: item._count.teachers,
        studentCount: item._count.students,
        updatedAt: item.updatedAt,
      })),
      query.page,
      query.pageSize,
      total,
    );
  }

  async majors(query: ListOrgQueryDto, actor: JwtUser) {
    const filters: Prisma.MajorWhereInput[] = [
      this.dataScope.majorWhere(actor),
    ];
    if (query.departmentId) filters.push({ departmentId: query.departmentId });
    if (query.q) {
      filters.push({
        OR: [
          { code: { contains: query.q, mode: 'insensitive' } },
          { name: { contains: query.q, mode: 'insensitive' } },
          { department: { name: { contains: query.q, mode: 'insensitive' } } },
        ],
      });
    }

    const where: Prisma.MajorWhereInput = { deletedAt: null, AND: filters };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.major.findMany({
        where,
        include: {
          department: true,
          _count: {
            select: {
              classes: true,
              courses: true,
              students: true,
            },
          },
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: [{ department: { code: 'asc' } }, { code: 'asc' }],
      }),
      this.prisma.major.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        degreeLevel: item.degreeLevel,
        status: item.status,
        departmentId: item.departmentId,
        departmentCode: item.department.code,
        departmentName: item.department.name,
        classCount: item._count.classes,
        courseCount: item._count.courses,
        studentCount: item._count.students,
        updatedAt: item.updatedAt,
      })),
      query.page,
      query.pageSize,
      total,
    );
  }

  async classes(query: ListOrgQueryDto, actor: JwtUser) {
    const filters: Prisma.ClassWhereInput[] = [
      this.dataScope.classWhere(actor),
    ];
    if (query.departmentId) filters.push({ departmentId: query.departmentId });
    if (query.majorId) filters.push({ majorId: query.majorId });
    if (query.entryYear) filters.push({ entryYear: query.entryYear });
    if (query.q) {
      filters.push({
        OR: [
          { code: { contains: query.q, mode: 'insensitive' } },
          { name: { contains: query.q, mode: 'insensitive' } },
          { department: { name: { contains: query.q, mode: 'insensitive' } } },
          { major: { name: { contains: query.q, mode: 'insensitive' } } },
          { counselor: { name: { contains: query.q, mode: 'insensitive' } } },
        ],
      });
    }

    const where: Prisma.ClassWhereInput = { deletedAt: null, AND: filters };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.class.findMany({
        where,
        include: {
          department: true,
          major: true,
          counselor: true,
          _count: {
            select: {
              students: true,
              courseClasses: true,
            },
          },
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: [{ entryYear: 'desc' }, { code: 'asc' }],
      }),
      this.prisma.class.count({ where }),
    ]);

    return buildPagePayload(
      items.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        entryYear: item.entryYear,
        status: item.status,
        departmentId: item.departmentId,
        departmentName: item.department.name,
        majorId: item.majorId,
        majorName: item.major.name,
        counselorId: item.counselorId,
        counselorName: item.counselor?.name ?? '',
        studentCount: item._count.students,
        courseCount: item._count.courseClasses,
        updatedAt: item.updatedAt,
      })),
      query.page,
      query.pageSize,
      total,
    );
  }
}
