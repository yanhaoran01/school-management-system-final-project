import { Module } from '@nestjs/common';
import { AcademicChangesController } from '@/academic-changes/academic-changes.controller';
import { AcademicChangesService } from '@/academic-changes/academic-changes.service';
import { AuditLogsModule } from '@/audit-logs/audit-logs.module';
import { DataScopeModule } from '@/common/data-scope/data-scope.module';
import { PrismaModule } from '@/prisma/prisma.module';

@Module({
  imports: [PrismaModule, DataScopeModule, AuditLogsModule],
  controllers: [AcademicChangesController],
  providers: [AcademicChangesService],
})
export class AcademicChangesModule {}
