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
import { StudentsService } from '@/students/students.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { CreateStudentDto } from '@/students/dto/create-student.dto';
import { ListStudentsQueryDto } from '@/students/dto/list-students-query.dto';
import { UpdateStudentSelfDto } from '@/students/dto/update-student-self.dto';
import { UpdateStudentDto } from '@/students/dto/update-student.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Controller('students')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  @Permissions('students.read')
  list(@Query() query: ListStudentsQueryDto, @CurrentUser() actor: JwtUser) {
    return this.studentsService.list(query, actor);
  }

  @Get('options')
  @Permissions('students.read')
  options(@CurrentUser() actor: JwtUser) {
    return this.studentsService.options(actor);
  }

  @Post()
  @Permissions('students.create')
  create(@Body() dto: CreateStudentDto, @CurrentUser() actor: JwtUser) {
    return this.studentsService.create(dto, actor);
  }

  @Get(':id')
  @Permissions('students.read')
  findOne(
    @Param('id') id: string,
    @Query('revealSensitive') revealSensitive: string | undefined,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.studentsService.findOne(id, actor, revealSensitive === 'true');
  }

  @Patch(':id/self-profile')
  @Permissions('students.read')
  updateSelfProfile(
    @Param('id') id: string,
    @Body() dto: UpdateStudentSelfDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.studentsService.updateSelfProfile(id, dto, actor);
  }

  @Patch(':id')
  @Permissions('students.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateStudentDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.studentsService.update(id, dto, actor);
  }

  @Delete(':id')
  @Permissions('students.delete')
  remove(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.studentsService.remove(id, actor);
  }

  @Get(':id/profile')
  @Permissions('students.read')
  profile(
    @Param('id') id: string,
    @Query('revealSensitive') revealSensitive: string | undefined,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.studentsService.findOne(id, actor, revealSensitive === 'true');
  }

  @Get(':id/grades')
  @Permissions('students.read')
  grades(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.studentsService.grades(id, actor);
  }

  @Get(':id/attendance')
  @Permissions('students.read')
  attendance(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.studentsService.attendance(id, actor);
  }

  @Get(':id/risks')
  @Permissions('students.read')
  risks(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.studentsService.risks(id, actor);
  }

  @Get(':id/audit-logs')
  @Permissions('audit_logs.read')
  auditLogs(
    @Param('id') id: string,
    @Query() query: ListStudentsQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.studentsService.auditLogs(id, actor, query);
  }
}
