import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomInt, randomUUID } from 'crypto';
import { ConfigType } from '@nestjs/config';
import configuration from '@/config/configuration';
import { PrismaService } from '@/prisma/prisma.service';
import { LoginDto } from '@/auth/dto/login.dto';
import { ChangePasswordDto } from '@/auth/dto/change-password.dto';
import { RefreshTokenDto } from '@/auth/dto/refresh-token.dto';
import { UpdateAvatarDto } from '@/auth/dto/update-avatar.dto';
import { AuditLogsService } from '@/audit-logs/audit-logs.service';
import type { JwtUser } from '@/common/types/jwt-user.type';

interface JwtPayload {
  sub: string;
  email: string;
}

interface LoginChallenge {
  answer: string;
  expiresAt: number;
  attempts: number;
  fingerprint: string;
}

@Injectable()
export class AuthService {
  private readonly loginChallenges = new Map<string, LoginChallenge>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditLogsService: AuditLogsService,
    @Inject(configuration.KEY)
    private readonly config: ConfigType<typeof configuration>,
  ) {}

  createLoginChallenge(context: { ip?: string; userAgent?: string }) {
    this.cleanupLoginChallenges();
    const challengeId = randomUUID();
    const left = randomInt(11, 49);
    const right = randomInt(6, 28);
    const subtract = randomInt(0, 4) === 0;
    const answer = subtract ? left - right : left + right;
    const expiresAt = Date.now() + 2 * 60 * 1000;

    this.loginChallenges.set(challengeId, {
      answer: String(answer),
      expiresAt,
      attempts: 0,
      fingerprint: this.loginFingerprint(context),
    });

    void this.auditLogsService.log({
      action: 'AUTH_LOGIN_CHALLENGE_CREATE',
      targetType: 'login_challenge',
      targetId: challengeId,
      details: { expiresInSeconds: 120 },
      ip: context.ip,
      userAgent: context.userAgent,
    });

    return {
      challengeId,
      captchaImage: this.svgDataUri(this.captchaSvg(left, right, subtract)),
      expiresAt: new Date(expiresAt).toISOString(),
      expiresInSeconds: 120,
    };
  }

  async login(dto: LoginDto, context: { ip?: string; userAgent?: string }) {
    await this.validateLoginChallenge(dto, context);

    const user = await this.prisma.user.findFirst({
      where: { email: dto.email, deletedAt: null, isActive: true },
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
      await this.auditLogsService.log({
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'user',
        targetId: dto.email,
        details: { reason: 'USER_NOT_FOUND' },
        ip: context.ip,
        userAgent: context.userAgent,
      });
      throw new UnauthorizedException({
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      });
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      await this.auditLogsService.log({
        action: 'AUTH_LOGIN_FAILED',
        actorId: user.id,
        targetType: 'user',
        targetId: user.id,
        details: { reason: 'PASSWORD_MISMATCH' },
        ip: context.ip,
        userAgent: context.userAgent,
      });
      throw new UnauthorizedException({
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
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
    const dataScopes = this.toJwtDataScopes(user.userRoles);

    const payload: JwtPayload = { sub: user.id, email: user.email };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.config.jwt.accessSecret,
      expiresIn: this.tokenTtl(this.config.jwt.accessExpiresIn),
    });
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.config.jwt.refreshSecret,
      expiresIn: this.tokenTtl(this.config.jwt.refreshExpiresIn),
    });

    const refreshTokenHash = await bcrypt.hash(
      refreshToken,
      this.config.security.bcryptRounds,
    );
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date(), updatedBy: user.id },
      }),
      this.prisma.loginLog.create({
        data: {
          userId: user.id,
          success: true,
          ip: context.ip ?? null,
          userAgent: context.userAgent ?? null,
          refreshTokenHash,
        },
      }),
    ]);

    await this.auditLogsService.log({
      action: 'AUTH_LOGIN',
      actorId: user.id,
      targetType: 'user',
      targetId: user.id,
      ip: context.ip,
      userAgent: context.userAgent,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        roles,
        permissions,
        dataScopes,
        departmentId: user.departmentId,
        classId: user.classId,
        teacherId: user.teacherId,
        studentId: user.studentId,
        parentStudentId: user.parentStudentId,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  async logout(user: JwtUser, dto: RefreshTokenDto) {
    const sessions = await this.prisma.loginLog.findMany({
      where: {
        userId: user.userId,
        revokedAt: null,
        success: true,
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    for (const session of sessions) {
      if (!session.refreshTokenHash) continue;
      const match = await bcrypt.compare(
        dto.refreshToken,
        session.refreshTokenHash,
      );
      if (!match) continue;
      await this.prisma.loginLog.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      break;
    }

    await this.auditLogsService.log({
      action: 'AUTH_LOGOUT',
      actorId: user.userId,
      targetType: 'user',
      targetId: user.userId,
    });

    return { loggedOut: true };
  }

  async refresh(dto: RefreshTokenDto) {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(
        dto.refreshToken,
        {
          secret: this.config.jwt.refreshSecret,
        },
      );
    } catch {
      throw new UnauthorizedException({
        code: 'AUTH_REFRESH_INVALID',
        message: 'Refresh token is invalid or expired.',
      });
    }

    const sessions = await this.prisma.loginLog.findMany({
      where: {
        userId: payload.sub,
        revokedAt: null,
        success: true,
        deletedAt: null,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    let matchedSessionId: string | null = null;
    for (const session of sessions) {
      if (!session.refreshTokenHash) continue;
      const match = await bcrypt.compare(
        dto.refreshToken,
        session.refreshTokenHash,
      );
      if (match) {
        matchedSessionId = session.id;
        break;
      }
    }

    if (!matchedSessionId) {
      throw new UnauthorizedException({
        code: 'AUTH_REFRESH_REVOKED',
        message: 'Refresh token has been revoked.',
      });
    }

    const newAccessToken = await this.jwtService.signAsync(
      { sub: payload.sub, email: payload.email },
      {
        secret: this.config.jwt.accessSecret,
        expiresIn: this.tokenTtl(this.config.jwt.accessExpiresIn),
      },
    );
    const newRefreshToken = await this.jwtService.signAsync(
      { sub: payload.sub, email: payload.email },
      {
        secret: this.config.jwt.refreshSecret,
        expiresIn: this.tokenTtl(this.config.jwt.refreshExpiresIn),
      },
    );

    await this.prisma.$transaction([
      this.prisma.loginLog.update({
        where: { id: matchedSessionId },
        data: { revokedAt: new Date() },
      }),
      this.prisma.loginLog.create({
        data: {
          userId: payload.sub,
          success: true,
          refreshTokenHash: await bcrypt.hash(
            newRefreshToken,
            this.config.security.bcryptRounds,
          ),
        },
      }),
    ]);

    return { accessToken: newAccessToken, refreshToken: newRefreshToken };
  }

  async me(user: JwtUser) {
    const entity = await this.prisma.user.findFirst({
      where: { id: user.userId, deletedAt: null, isActive: true },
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

    if (!entity) {
      throw new UnauthorizedException({
        code: 'AUTH_USER_NOT_FOUND',
        message: 'User no longer exists.',
      });
    }

    return {
      id: entity.id,
      email: entity.email,
      name: entity.name,
      roles: entity.userRoles.map((item) => item.role.code),
      permissions: Array.from(
        new Set(
          entity.userRoles.flatMap((item) =>
            item.role.rolePermissions.map((rel) => rel.permission.code),
          ),
        ),
      ),
      dataScopes: this.toJwtDataScopes(entity.userRoles),
      departmentId: entity.departmentId,
      classId: entity.classId,
      teacherId: entity.teacherId,
      studentId: entity.studentId,
      parentStudentId: entity.parentStudentId,
      avatarUrl: entity.avatarUrl,
    };
  }

  async updateAvatar(user: JwtUser, dto: UpdateAvatarDto) {
    const avatarUrl = this.normalizeAvatarUrl(dto.avatarUrl);
    const entity = await this.prisma.user.findFirst({
      where: { id: user.userId, deletedAt: null, isActive: true },
      select: { id: true },
    });
    if (!entity) {
      throw new UnauthorizedException({
        code: 'AUTH_USER_NOT_FOUND',
        message: 'User no longer exists.',
      });
    }

    await this.prisma.user.update({
      where: { id: user.userId },
      data: { avatarUrl, updatedBy: user.userId },
    });

    await this.auditLogsService.log({
      action: 'AUTH_AVATAR_UPDATE',
      actorId: user.userId,
      targetType: 'user',
      targetId: user.userId,
      details: { cleared: !avatarUrl },
    });

    return this.me(user);
  }

  async changePassword(user: JwtUser, dto: ChangePasswordDto) {
    const entity = await this.prisma.user.findFirst({
      where: { id: user.userId, deletedAt: null, isActive: true },
    });
    if (!entity) {
      throw new UnauthorizedException({
        code: 'AUTH_USER_NOT_FOUND',
        message: 'User no longer exists.',
      });
    }

    const oldPasswordValid = await bcrypt.compare(
      dto.oldPassword,
      entity.passwordHash,
    );
    if (!oldPasswordValid) {
      throw new ForbiddenException({
        code: 'AUTH_OLD_PASSWORD_INVALID',
        message: 'Old password is incorrect.',
      });
    }

    const newPasswordHash = await bcrypt.hash(
      dto.newPassword,
      this.config.security.bcryptRounds,
    );
    await this.prisma.user.update({
      where: { id: user.userId },
      data: { passwordHash: newPasswordHash, updatedBy: user.userId },
    });

    await this.auditLogsService.log({
      action: 'AUTH_CHANGE_PASSWORD',
      actorId: user.userId,
      targetType: 'user',
      targetId: user.userId,
    });

    return { changed: true };
  }

  private toJwtDataScopes(
    userRoles: Array<{
      role: {
        code: string;
        dataScopes: Array<{
          scopeType: JwtUser['dataScopes'][number]['scopeType'];
          scopeValue: string | null;
          departmentId: string | null;
          majorId: string | null;
          classId: string | null;
        }>;
      };
    }>,
  ): JwtUser['dataScopes'] {
    return userRoles.flatMap((item) =>
      item.role.dataScopes.map((scope) => ({
        roleCode: item.role.code,
        scopeType: scope.scopeType,
        scopeValue: scope.scopeValue,
        departmentId: scope.departmentId,
        majorId: scope.majorId,
        classId: scope.classId,
      })),
    );
  }

  private normalizeAvatarUrl(value: string | null | undefined) {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    const isDataImage =
      /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed);
    const isColor = /^#[0-9a-f]{6}$/i.test(trimmed);
    const isHttpImage = /^https?:\/\/\S{1,2000}$/i.test(trimmed);
    if (!isDataImage && !isColor && !isHttpImage) {
      throw new BadRequestException({
        code: 'AUTH_AVATAR_INVALID',
        message: 'Avatar must be an image data URL, image URL, or hex color.',
      });
    }
    return trimmed;
  }

  private async validateLoginChallenge(
    dto: LoginDto,
    context: { ip?: string; userAgent?: string },
  ) {
    this.cleanupLoginChallenges();
    const challenge = this.loginChallenges.get(dto.challengeId);
    if (!challenge) {
      await this.logChallengeFailure(dto.email, 'CHALLENGE_NOT_FOUND', context);
      throw new UnauthorizedException({
        code: 'AUTH_CHALLENGE_INVALID',
        message: '验证码已失效，请刷新后重试。',
      });
    }

    if (challenge.fingerprint !== this.loginFingerprint(context)) {
      this.loginChallenges.delete(dto.challengeId);
      await this.logChallengeFailure(
        dto.email,
        'CHALLENGE_CONTEXT_CHANGED',
        context,
      );
      throw new UnauthorizedException({
        code: 'AUTH_CHALLENGE_CONTEXT_CHANGED',
        message: '登录环境发生变化，请重新获取验证码。',
      });
    }

    if (Date.now() > challenge.expiresAt) {
      this.loginChallenges.delete(dto.challengeId);
      await this.logChallengeFailure(dto.email, 'CHALLENGE_EXPIRED', context);
      throw new UnauthorizedException({
        code: 'AUTH_CHALLENGE_EXPIRED',
        message: '验证码已过期，请重新获取。',
      });
    }

    challenge.attempts += 1;
    const answerOk = dto.captchaAnswer.trim() === challenge.answer;
    if (!answerOk) {
      if (challenge.attempts >= 2) this.loginChallenges.delete(dto.challengeId);
      await this.logChallengeFailure(dto.email, 'CAPTCHA_MISMATCH', context);
      throw new UnauthorizedException({
        code: 'AUTH_CHALLENGE_FAILED',
        message: '验证码未通过。',
      });
    }

    this.loginChallenges.delete(dto.challengeId);
  }

  private cleanupLoginChallenges() {
    const now = Date.now();
    for (const [id, challenge] of this.loginChallenges.entries()) {
      if (challenge.expiresAt <= now) this.loginChallenges.delete(id);
    }
  }

  private loginFingerprint(context: { ip?: string; userAgent?: string }) {
    return createHash('sha256')
      .update(`${context.ip ?? 'unknown'}|${context.userAgent ?? 'unknown'}`)
      .digest('hex');
  }

  private captchaSvg(left: number, right: number, subtract: boolean) {
    const expression = `${left} ${subtract ? '-' : '+'} ${right} = ?`;
    const noise = Array.from({ length: 5 }, (_, index) => {
      const y = 16 + index * 7;
      const opacity = 0.18 + index * 0.04;
      return `<path d="M${8 + index * 3} ${y} C 35 ${y - 11}, 72 ${y + 12}, 138 ${y - 4}" stroke="#D71920" stroke-opacity="${opacity}" stroke-width="1.4" fill="none"/>`;
    }).join('');
    return `
      <svg xmlns="http://www.w3.org/2000/svg" width="150" height="40" viewBox="0 0 150 40">
        <rect width="150" height="40" rx="6" fill="#F7F7F5"/>
        ${noise}
        <text x="75" y="26" text-anchor="middle" font-family="Consolas, monospace" font-size="17" font-weight="800" fill="#111111">${expression}</text>
      </svg>
    `;
  }

  private svgDataUri(svg: string) {
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  }

  private logChallengeFailure(
    email: string,
    reason: string,
    context: { ip?: string; userAgent?: string },
  ) {
    return this.auditLogsService.log({
      action: 'AUTH_LOGIN_CHALLENGE_FAILED',
      targetType: 'user',
      targetId: email,
      details: { reason },
      ip: context.ip,
      userAgent: context.userAgent,
    });
  }

  private tokenTtl(value: string): JwtSignOptions['expiresIn'] {
    return value as JwtSignOptions['expiresIn'];
  }
}
