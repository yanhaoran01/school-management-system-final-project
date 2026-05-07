import { Module } from '@nestjs/common';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { GradesController } from '@/grades/grades.controller';
import { GradesService } from '@/grades/grades.service';

@Module({
  imports: [AuditLogsModule],
  controllers: [GradesController],
  providers: [GradesService],
  exports: [GradesService],
})
export class GradesModule {}
