import { Module } from '@nestjs/common';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { CoursesModule } from '@/courses/courses.module';
import { CourseSelectionController } from '@/course-selection/course-selection.controller';
import { CourseSelectionService } from '@/course-selection/course-selection.service';

@Module({
  imports: [AuditLogsModule, CoursesModule],
  controllers: [CourseSelectionController],
  providers: [CourseSelectionService],
  exports: [CourseSelectionService],
})
export class CourseSelectionModule {}
