import { Module } from '@nestjs/common';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { StudentsController } from '@/students/students.controller';
import { StudentsService } from '@/students/students.service';

@Module({
  imports: [AuditLogsModule],
  controllers: [StudentsController],
  providers: [StudentsService],
  exports: [StudentsService],
})
export class StudentsModule {}
