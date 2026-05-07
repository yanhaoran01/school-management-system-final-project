import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { GradesService } from '@/grades/grades.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { BatchSaveGradesDto } from '@/grades/dto/batch-save-grades.dto';
import { ListGradesQueryDto } from '@/grades/dto/list-grades-query.dto';
import { ReviewActionDto } from '@/grades/dto/review-action.dto';
import { SaveGradeComponentsDto } from '@/grades/dto/save-grade-components.dto';
import { SubmitReviewDto } from '@/grades/dto/submit-review.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Controller('grades')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  @Get()
  @Permissions('students.read')
  list(@Query() query: ListGradesQueryDto, @CurrentUser() actor: JwtUser) {
    return this.gradesService.list(query, actor);
  }

  @Post('batch-save')
  @Permissions('grades.input')
  batchSave(@Body() dto: BatchSaveGradesDto, @CurrentUser() actor: JwtUser) {
    return this.gradesService.batchSave(dto, actor);
  }

  @Post('submit-review')
  @Permissions('grades.input')
  submitReview(@Body() dto: SubmitReviewDto, @CurrentUser() actor: JwtUser) {
    return this.gradesService.submitReview(dto, actor);
  }

  @Get('components')
  @Permissions('grades.input')
  components(
    @Query('courseId') courseId: string,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.gradesService.components(courseId, actor);
  }

  @Put('components/:courseId')
  @Permissions('grades.input')
  saveComponents(
    @Param('courseId') courseId: string,
    @Body() dto: SaveGradeComponentsDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.gradesService.saveComponents(courseId, dto, actor);
  }

  @Get('review-requests')
  @Permissions('grades.audit')
  reviewRequests(
    @Query() query: ListGradesQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.gradesService.reviewRequests(query, actor);
  }

  @Post('review-requests/:id/approve')
  @Permissions('grades.audit')
  approve(
    @Param('id') id: string,
    @Body() dto: ReviewActionDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.gradesService.approve(id, dto, actor);
  }

  @Post('review-requests/:id/reject')
  @Permissions('grades.audit')
  reject(
    @Param('id') id: string,
    @Body() dto: ReviewActionDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.gradesService.reject(id, dto, actor);
  }

  @Post('review-requests/:id/publish')
  @Permissions('grades.publish')
  publish(
    @Param('id') id: string,
    @Body() dto: ReviewActionDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.gradesService.publish(id, dto, actor);
  }

  @Get('transcript/:studentId')
  @Permissions('students.read')
  transcript(
    @Param('studentId') studentId: string,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.gradesService.transcript(studentId, actor);
  }
}
