import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AttendanceService } from '@/attendance/attendance.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { IssueAttendanceQrDto } from '@/attendance/dto/issue-attendance-qr.dto';
import { ListAttendanceQueryDto } from '@/attendance/dto/list-attendance-query.dto';
import { ListLeaveRequestsQueryDto } from '@/attendance/dto/list-leave-requests-query.dto';
import { UpdateAttendanceRecordDto } from '@/attendance/dto/update-attendance-record.dto';
import { CreateLeaveRequestDto } from '@/attendance/dto/create-leave-request.dto';
import { LeaveRequestActionDto } from '@/attendance/dto/leave-request-action.dto';
import type { JwtUser } from '@/common/types/jwt-user.type';

@Controller('attendance')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('sessions')
  @Permissions('attendance.manage')
  list(@Query() query: ListAttendanceQueryDto, @CurrentUser() actor: JwtUser) {
    return this.attendanceService.list(query, actor);
  }

  @Get('summary')
  @Permissions('attendance.manage')
  summary(
    @Query() query: ListAttendanceQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.attendanceService.summary(query, actor);
  }

  @Get('anomalies/export')
  @Permissions('attendance.manage')
  exportAnomalies(
    @Query() query: ListAttendanceQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.attendanceService.exportAnomalies(query, actor);
  }

  @Get('sessions/:id')
  @Permissions('attendance.manage')
  detail(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.attendanceService.detail(id, actor);
  }

  @Get('leave-requests')
  @Permissions('attendance.manage')
  listLeaveRequests(
    @Query() query: ListLeaveRequestsQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.attendanceService.listLeaveRequests(query, actor);
  }

  @Get('leave-requests/my')
  @Permissions('students.read')
  listMyLeaveRequests(
    @Query('studentId') studentId: string | undefined,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.attendanceService.listMyLeaveRequests(actor, studentId);
  }

  @Post('leave-requests')
  @Permissions('students.read')
  createLeaveRequest(
    @Body() dto: CreateLeaveRequestDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.attendanceService.createLeaveRequest(dto, actor);
  }

  @Patch('leave-requests/:id/action')
  @Permissions('attendance.manage')
  actionLeaveRequest(
    @Param('id') id: string,
    @Body() dto: LeaveRequestActionDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.attendanceService.actionLeaveRequest(id, dto, actor);
  }

  @Post('sessions/:id/qr')
  @Permissions('attendance.manage')
  issueQr(
    @Param('id') id: string,
    @Body() dto: IssueAttendanceQrDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.attendanceService.issueQr(id, actor, dto?.origin);
  }

  @Patch('records/:id')
  @Permissions('attendance.manage')
  updateRecord(
    @Param('id') id: string,
    @Body() dto: UpdateAttendanceRecordDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.attendanceService.updateRecord(id, dto, actor);
  }
}
