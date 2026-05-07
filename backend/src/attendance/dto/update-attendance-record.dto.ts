import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { AttendanceStatus } from '@prisma/client';

export class UpdateAttendanceRecordDto {
  @IsEnum(AttendanceStatus)
  status!: AttendanceStatus;

  @IsOptional()
  @IsDateString()
  checkInTime?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason!: string;
}
