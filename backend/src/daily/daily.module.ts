import { Module } from '@nestjs/common';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { DailyController } from '@/daily/daily.controller';
import { DailyService } from '@/daily/daily.service';

@Module({
  imports: [AuditLogsModule],
  controllers: [DailyController],
  providers: [DailyService],
  exports: [DailyService],
})
export class DailyModule {}
