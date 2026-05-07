import { Transform } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { NotificationPriority } from '@prisma/client';

export class CreateNotificationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(4000)
  content!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  scope!: string;

  @IsOptional()
  @IsEnum(NotificationPriority)
  priority: NotificationPriority = NotificationPriority.NORMAL;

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
