import { Module } from '@nestjs/common';
import { PermissionsController } from '@/permissions/permissions.controller';
import { PermissionsService } from '@/permissions/permissions.service';

@Module({
  controllers: [PermissionsController],
  providers: [PermissionsService],
  exports: [PermissionsService],
})
export class PermissionsModule {}
