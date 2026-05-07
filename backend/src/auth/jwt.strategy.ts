import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigType } from '@nestjs/config';
import configuration from '@/config/configuration';
import { PrismaService } from '@/prisma/prisma.service';
import type { JwtUser } from '@/common/types/jwt-user.type';

interface JwtPayload {
  sub: string;
  email: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject(configuration.KEY)
    config: ConfigType<typeof configuration>,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.jwt.accessSecret,
    });
  }

  async validate(payload: JwtPayload): Promise<JwtUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null, isActive: true },
      include: {
        userRoles: {
          where: { deletedAt: null },
          include: {
            role: {
              include: {
                dataScopes: {
                  where: { deletedAt: null },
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
      throw new UnauthorizedException({
        code: 'AUTH_TOKEN_INVALID',
        message: 'Token is invalid or user is inactive.',
      });
    }

    const roles = user.userRoles.map((item) => item.role.code);
    const permissions = Array.from(
      new Set(
        user.userRoles.flatMap((item) =>
          item.role.rolePermissions.map((rel) => rel.permission.code),
        ),
      ),
    );
    const dataScopes = user.userRoles.flatMap((item) =>
      item.role.dataScopes.map((scope) => ({
        roleCode: item.role.code,
        scopeType: scope.scopeType,
        scopeValue: scope.scopeValue,
        departmentId: scope.departmentId,
        majorId: scope.majorId,
        classId: scope.classId,
      })),
    );

    return {
      userId: user.id,
      email: user.email,
      roles,
      permissions: permissions,
      dataScopes,
      departmentId: user.departmentId,
      classId: user.classId,
      teacherId: user.teacherId,
      studentId: user.studentId,
      parentStudentId: user.parentStudentId,
      avatarUrl: user.avatarUrl,
    };
  }
}
