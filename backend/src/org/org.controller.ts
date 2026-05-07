import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import type { JwtUser } from '@/common/types/jwt-user.type';
import { ListOrgQueryDto } from '@/org/dto/list-org-query.dto';
import { OrgService } from '@/org/org.service';

@Controller('org')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class OrgController {
  constructor(private readonly orgService: OrgService) {}

  @Get('departments')
  @Permissions('students.read')
  departments(@Query() query: ListOrgQueryDto, @CurrentUser() actor: JwtUser) {
    return this.orgService.departments(query, actor);
  }

  @Get('majors')
  @Permissions('students.read')
  majors(@Query() query: ListOrgQueryDto, @CurrentUser() actor: JwtUser) {
    return this.orgService.majors(query, actor);
  }

  @Get('classes')
  @Permissions('students.read')
  classes(@Query() query: ListOrgQueryDto, @CurrentUser() actor: JwtUser) {
    return this.orgService.classes(query, actor);
  }
}
