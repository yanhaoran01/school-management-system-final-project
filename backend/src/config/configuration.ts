import { registerAs } from '@nestjs/config';

export default registerAs('appConfig', () => ({
  app: {
    name: process.env.APP_NAME ?? 'student-management-backend',
    env: process.env.NODE_ENV ?? 'development',
    port: Number(process.env.PORT ?? 4000),
    frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
    devBypass: process.env.DEV_BYPASS === 'true',
  },
  database: {
    url: process.env.DATABASE_URL ?? '',
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'change-me-access-secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh-secret',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  },
  security: {
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 10),
    rateLimitTtl: Number(process.env.RATE_LIMIT_TTL ?? 60),
    rateLimitLimit: Number(process.env.RATE_LIMIT_LIMIT ?? 120),
    allowedOrigins: (
      process.env.CORS_ALLOWED_ORIGINS ??
      'http://localhost:5173,http://127.0.0.1:5173'
    )
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  },
  cache: {
    mode: process.env.CACHE_MODE ?? 'memory',
    redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  },
  storage: {
    mode: process.env.FILE_STORAGE_MODE ?? 'local',
    localDir: process.env.FILE_STORAGE_LOCAL_DIR ?? 'storage',
  },
}));
