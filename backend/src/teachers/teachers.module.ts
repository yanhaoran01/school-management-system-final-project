import { Module } from '@nestjs/common';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { TeachersController } from '@/teachers/teachers.controller';
import { TeachersService } from '@/teachers/teachers.service';

@Module({
  imports: [AuditLogsModule],
  controllers: [TeachersController],
  providers: [TeachersService],
  exports: [TeachersService],
})
export class TeachersModule {}
