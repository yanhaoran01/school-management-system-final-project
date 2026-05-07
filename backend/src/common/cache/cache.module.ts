import { Module } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import configuration from '@/config/configuration';
import { CachePort } from '@/common/cache/cache.port';
import { InMemoryCacheService } from '@/common/cache/in-memory-cache.service';
import { RedisCacheService } from '@/common/cache/redis-cache.service';

export const CACHE_PORT = Symbol('CACHE_PORT');

@Module({
  imports: [ConfigModule],
  providers: [
    InMemoryCacheService,
    RedisCacheService,
    {
      provide: CACHE_PORT,
      inject: [configuration.KEY, InMemoryCacheService, RedisCacheService],
      useFactory: (
        appConfig: ConfigType<typeof configuration>,
        inMemoryCacheService: InMemoryCacheService,
        redisCacheService: RedisCacheService,
      ): CachePort => {
        return appConfig.cache.mode === 'redis'
          ? redisCacheService
          : inMemoryCacheService;
      },
    },
  ],
  exports: [CACHE_PORT],
})
export class CacheModule {}
