import { Module } from '@nestjs/common';
import { PrismaModule } from '@/prisma/prisma.module';
import { OrgController } from '@/org/org.controller';
import { OrgService } from '@/org/org.service';

@Module({
  imports: [PrismaModule],
  controllers: [OrgController],
  providers: [OrgService],
  exports: [OrgService],
})
export class OrgModule {}
