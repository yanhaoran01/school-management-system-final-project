import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import type { JwtUser } from '@/common/types/jwt-user.type';
import { CreateNotificationDto } from '@/notifications/dto/create-notification.dto';
import { ListNotificationsQueryDto } from '@/notifications/dto/list-notifications-query.dto';
import { PushNotificationDto } from '@/notifications/dto/push-notification.dto';
import { NotificationsService } from '@/notifications/notifications.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @Permissions('notifications.read')
  list(
    @Query() query: ListNotificationsQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.notificationsService.list(query, actor);
  }

  @Get('summary')
  @Permissions('notifications.read')
  summary(
    @Query() query: ListNotificationsQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.notificationsService.summary(query, actor);
  }

  @Get('reads/export')
  @Permissions('notifications.export')
  exportReads(
    @Query() query: ListNotificationsQueryDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.notificationsService.exportReads(query, actor);
  }

  @Post()
  @Permissions('notifications.publish')
  create(@Body() dto: CreateNotificationDto, @CurrentUser() actor: JwtUser) {
    return this.notificationsService.create(dto, actor);
  }

  @Post(':id/push')
  @Permissions('notifications.push')
  push(
    @Param('id') id: string,
    @Body() dto: PushNotificationDto,
    @CurrentUser() actor: JwtUser,
  ) {
    return this.notificationsService.push(id, dto, actor);
  }

  @Post(':id/read')
  @Permissions('notifications.read')
  markRead(@Param('id') id: string, @CurrentUser() actor: JwtUser) {
    return this.notificationsService.markRead(id, actor);
  }
}
