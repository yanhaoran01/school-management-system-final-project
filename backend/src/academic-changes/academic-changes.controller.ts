import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import type { JwtUser } from '@/common/types/jwt-user.type';
import { AcademicChangesService } from '@/academic-changes/academic-changes.service';
import { AcademicChangeActionDto } from '@/academic-changes/dto/academic-change-action.dto';

@Controller('academic-changes')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AcademicChangesController {
  constructor(private readonly academicChangesService: AcademicChangesService) {}

  @Get()
  @Permissions('academic_changes.audit')
  list(@Query() query: PaginationQueryDto, @CurrentUser() actor: JwtUser) {
    return this.academicChangesService.list(query, actor);
  }

  @Get('student/:id')
  @Permissions('students.read')
  listByStudent(
    @Param('id') id: string,
    @Query() query: PaginationQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.academicChangesService.listByStudent(id, query, actor);
  }

  @Patch(':id/action')
  @Permissions('academic_changes.audit')
  action(
    @Param('id') id: string,
    @Body() dto: AcademicChangeActionDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.academicChangesService.action(id, dto, actor);
  }
}
