import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AnalyticsService } from '@/analytics/analytics.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Controller('analytics')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @Permissions('analytics.read')
  dashboard(@CurrentUser() actor: JwtUser) {
    return this.analyticsService.dashboard(actor);
  }

  @Get('student-structure')
  @Permissions('analytics.read')
  studentStructure(@CurrentUser() actor: JwtUser) {
    return this.analyticsService.studentStructure(actor);
  }

  @Get('grades')
  @Permissions('analytics.read')
  grades(@CurrentUser() actor: JwtUser) {
    return this.analyticsService.grades(actor);
  }

  @Get('attendance')
  @Permissions('analytics.read')
  attendance(@CurrentUser() actor: JwtUser) {
    return this.analyticsService.attendance(actor);
  }

  @Get('graduation')
  @Permissions('analytics.read')
  graduation(@CurrentUser() actor: JwtUser) {
    return this.analyticsService.graduation(actor);
  }

  @Get('graduation-reviews')
  @Permissions('graduation.review')
  graduationReviews(@CurrentUser() actor: JwtUser, @Query('q') q?: string) {
    return this.analyticsService.graduationReviews(actor, q);
  }

  @Get('drilldown')
  @Permissions('analytics.read')
  drilldown(@CurrentUser() actor: JwtUser, @Query('topic') topic?: string) {
    return this.analyticsService.drilldown(actor, topic);
  }
}
