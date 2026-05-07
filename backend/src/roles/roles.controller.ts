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
import { RolesService } from '@/roles/roles.service';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CreateRoleDto } from '@/roles/dto/create-role.dto';
import { UpdateRoleDto } from '@/roles/dto/update-role.dto';
import { UpdateRolePermissionsDto } from '@/roles/dto/update-role-permissions.dto';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Controller('roles')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @Permissions('roles.read')
  list(@Query() query: PaginationQueryDto) {
    return this.rolesService.list(query);
  }

  @Post()
  @Permissions('roles.create')
  create(@Body() dto: CreateRoleDto, @CurrentUser() actor: JwtUser) {
    return this.rolesService.create(dto, actor);
  }

  @Patch(':id')
  @Permissions('roles.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.rolesService.update(id, dto, actor);
  }

  @Patch(':id/permissions')
  @Permissions('roles.permissions.update')
  updatePermissions(
    @Param('id') id: string,
    @Body() dto: UpdateRolePermissionsDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.rolesService.updatePermissions(id, dto, actor);
  }

  @Delete(':id')
  @Permissions('roles.update')
  remove(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.rolesService.remove(id, actor);
  }

  @Get(':id/permission-preview')
  @Permissions('roles.permissions.preview')
  permissionPreview(@Param('id') id: string) {
    return this.rolesService.permissionPreview(id);
  }
}
