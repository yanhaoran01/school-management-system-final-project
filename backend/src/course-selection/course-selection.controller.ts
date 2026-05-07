import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { CourseSelectionService } from '@/course-selection/course-selection.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { ListCoursesQueryDto } from '@/courses/dto/list-courses-query.dto';
import { DropCourseDto } from '@/course-selection/dto/drop-course.dto';
import { EnrollCourseDto } from '@/course-selection/dto/enroll-course.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Controller('course-selection')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CourseSelectionController {
  constructor(
    private readonly courseSelectionService: CourseSelectionService,
  ) {}

  @Get('batches')
  @Permissions('courses.read')
  batches() {
    return this.courseSelectionService.batches();
  }

  @Get('available-courses')
  @Permissions('courses.read')
  availableCourses(
    @Query() query: ListCoursesQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.courseSelectionService.availableCourses(query, actor);
  }

  @Post('enroll')
  @Permissions('course_selection.manage')
  enroll(@Body() dto: EnrollCourseDto, @CurrentUser() actor: JwtUser) {
    return this.courseSelectionService.enroll(dto, actor);
  }

  @Post('drop')
  @Permissions('course_selection.manage')
  drop(@Body() dto: DropCourseDto, @CurrentUser() actor: JwtUser) {
    return this.courseSelectionService.drop(dto, actor);
  }

  @Get('my-schedule')
  @Permissions('students.read')
  mySchedule(
    @CurrentUser() actor: JwtUser,
    @Query('studentId') studentId?: string,
  ) {
    return this.courseSelectionService.mySchedule(actor, studentId);
  }

  @Get('rules')
  @Permissions('courses.read')
  rules(@Query('batchId') batchId?: string) {
    return this.courseSelectionService.rules(batchId);
  }
}
