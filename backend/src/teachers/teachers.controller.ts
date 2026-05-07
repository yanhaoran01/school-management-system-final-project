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
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import type { JwtUser } from '@/common/types/jwt-user.type';
import { CreateTeacherDto } from '@/teachers/dto/create-teacher.dto';
import { ListTeachersQueryDto } from '@/teachers/dto/list-teachers-query.dto';
import { UpdateTeacherDto } from '@/teachers/dto/update-teacher.dto';
import { TeachersService } from '@/teachers/teachers.service';

@Controller('teachers')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Get()
  @Permissions('courses.read')
  list(@Query() query: ListTeachersQueryDto, @CurrentUser() actor: JwtUser) {
    return this.teachersService.list(query, actor);
  }

  @Get('options')
  @Permissions('courses.read')
  options(@CurrentUser() actor: JwtUser) {
    return this.teachersService.options(actor);
  }

  @Post()
  @Permissions('courses.manage')
  create(@Body() dto: CreateTeacherDto, @CurrentUser() actor: JwtUser) {
    return this.teachersService.create(dto, actor);
  }

  @Get(':id')
  @Permissions('courses.read')
  findOne(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.teachersService.findOne(id, actor);
  }

  @Patch(':id')
  @Permissions('courses.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTeacherDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.teachersService.update(id, dto, actor);
  }

  @Delete(':id')
  @Permissions('courses.manage')
  remove(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.teachersService.remove(id, actor);
  }
}
