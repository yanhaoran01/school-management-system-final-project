import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import configuration from '@/config/configuration';
import { validateEnv } from '@/config/env.validation';
import { PrismaModule } from '@/prisma/prisma.module';
import { CacheModule } from '@/common/cache/cache.module';
import { DataScopeModule } from '@/common/data-scope/data-scope.module';
import { AuthModule } from '@/auth/auth.module';
import { UsersModule } from '@/users/users.module';
import { RolesModule } from '@/roles/roles.module';
import { PermissionsModule } from '@/permissions/permissions.module';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { StudentsModule } from '@/students/students.module';
import { OrgModule } from '@/org/org.module';
import { CoursesModule } from '@/courses/courses.module';
import { AnalyticsModule } from '@/analytics/analytics.module';
import { CourseSelectionModule } from '@/course-selection/course-selection.module';
import { GradesModule } from '@/grades/grades.module';
import { TeachersModule } from '@/teachers/teachers.module';
import { AttendanceModule } from '@/attendance/attendance.module';
import { NotificationsModule } from '@/notifications/notifications.module';
import { DailyModule } from '@/daily/daily.module';
import { AcademicChangesModule } from '@/academic-changes/academic-changes.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [configuration.KEY],
      useFactory: (config: ConfigType<typeof configuration>) => ({
        pinoHttp: {
          level: config.app.env === 'production' ? 'info' : 'debug',
          transport:
            config.app.env === 'production'
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: {
                    colorize: true,
                    singleLine: true,
                    translateTime: 'SYS:standard',
                  },
                },
          redact: {
            paths: [
              'req.headers.authorization',
              'req.body.password',
              'req.body.captchaAnswer',
              'req.body.sliderValue',
              'req.body.oldPassword',
              'req.body.newPassword',
              "res.headers['set-cookie']",
            ],
            remove: true,
          },
        },
      }),
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [configuration.KEY],
      useFactory: (config: ConfigType<typeof configuration>) => [
        {
          ttl: config.security.rateLimitTtl * 1000,
          limit: config.security.rateLimitLimit,
        },
      ],
    }),
    PrismaModule,
    CacheModule,
    DataScopeModule,
    AuditLogsModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    StudentsModule,
    OrgModule,
    TeachersModule,
    CoursesModule,
    CourseSelectionModule,
    GradesModule,
    AttendanceModule,
    NotificationsModule,
    DailyModule,
    AcademicChangesModule,
    AnalyticsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
