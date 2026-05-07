import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import type { JwtUser } from '@/common/types/jwt-user.type';
import { DailyService } from '@/daily/daily.service';

@Controller('daily')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DailyController {
  constructor(private readonly dailyService: DailyService) {}

  @Get(':module')
  @Permissions('students.read')
  detail(
    @Param('module') module: string,
    @Query() query: PaginationQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.dailyService.detail(module, query, actor);
  }

  @Get(':module/export')
  @Permissions('exports.create')
  export(
    @Param('module') module: string,
    @Query() query: PaginationQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.dailyService.export(module, query, actor);
  }
}
