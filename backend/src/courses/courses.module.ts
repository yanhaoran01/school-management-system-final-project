import { Module } from '@nestjs/common';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { CoursesController } from '@/courses/courses.controller';
import { CoursesService } from '@/courses/courses.service';

@Module({
  imports: [AuditLogsModule],
  controllers: [CoursesController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}
