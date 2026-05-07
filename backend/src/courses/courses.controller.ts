import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CoursesService } from '@/courses/courses.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CreateCourseDto } from '@/courses/dto/create-course.dto';
import { ListCoursesQueryDto } from '@/courses/dto/list-courses-query.dto';
import { UpdateCourseDto } from '@/courses/dto/update-course.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Controller('courses')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @Permissions('courses.read')
  list(@Query() query: ListCoursesQueryDto, @CurrentUser() actor: JwtUser) {
    return this.coursesService.list(query, actor);
  }

  @Post()
  @Permissions('courses.manage')
  create(@Body() dto: CreateCourseDto, @CurrentUser() actor: JwtUser) {
    return this.coursesService.create(dto, actor);
  }

  @Get(':id')
  @Permissions('courses.read')
  findOne(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.coursesService.findOne(id, actor);
  }

  @Patch(':id')
  @Permissions('courses.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCourseDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.coursesService.update(id, dto, actor);
  }

  @Delete(':id')
  @Permissions('courses.manage')
  remove(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.coursesService.remove(id, actor);
  }

  @Get(':id/students')
  @Permissions('courses.read')
  students(
    @Param('id') id: string,
    @Query() query: ListCoursesQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.coursesService.students(id, actor, query);
  }

  @Get(':id/conflicts')
  @Permissions('courses.read')
  conflicts(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.coursesService.conflicts(id, actor);
  }
}
