import { Global, Module } from '@nestjs/common';
import { DataScopeService } from '@/common/data-scope/data-scope.service';

@Global()
@Module({
  providers: [DataScopeService],
  exports: [DataScopeService],
})
export class DataScopeModule {}
