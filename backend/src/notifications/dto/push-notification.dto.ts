import { Transform } from 'class-transformer';
import { IsArray, IsOptional, IsString } from 'class-validator';

export class PushNotificationDto {
  @IsOptional()
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value
      : typeof value === 'string'
        ? [value]
        : undefined,
  )
  @IsArray()
  @IsString({ each: true })
  targetRoles?: string[];
}
