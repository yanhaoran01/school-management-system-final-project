import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '@/prisma/prisma.module';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { AttendanceController } from '@/attendance/attendance.controller';
import { AttendanceService } from '@/attendance/attendance.service';
import configuration from '@/config/configuration';

@Module({
  imports: [ConfigModule.forFeature(configuration), PrismaModule, AuditLogsModule],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}
