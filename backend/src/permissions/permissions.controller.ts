import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PermissionsService } from '@/permissions/permissions.service';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Permissions } from '@/common/decorators/permissions.decorator';

@Controller('permissions')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get()
  @Permissions('permissions.read')
  list(@Query() query: PaginationQueryDto) {
    return this.permissionsService.list(query);
  }
}
