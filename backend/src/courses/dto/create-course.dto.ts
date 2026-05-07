import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { CourseStatus, CourseType } from '@prisma/client';

export class CourseScheduleInputDto {
  @IsInt()
  @Min(1)
  @Max(7)
  weekday!: number;

  @IsInt()
  @Min(1)
  @Max(14)
  startPeriod!: number;

  @IsInt()
  @Min(1)
  @Max(14)
  endPeriod!: number;

  @IsString()
  place!: string;

  @IsOptional()
  @IsString()
  weekPattern?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  weekStart?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  weekEnd?: number;
}

export class CreateCourseDto {
  @IsString()
  courseCode!: string;

  @IsString()
  name!: string;

  @IsEnum(CourseType)
  courseType!: CourseType;

  @IsNumber()
  @Min(0)
  credit!: number;

  @IsInt()
  @Min(1)
  hours!: number;

  @IsInt()
  @Min(1)
  capacity!: number;

  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @IsOptional()
  @IsString()
  departmentId?: string;

  @IsOptional()
  @IsString()
  majorId?: string;

  @IsOptional()
  @IsString()
  termId?: string;

  @IsOptional()
  @IsString()
  primaryTeacherId?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseScheduleInputDto)
  schedules?: CourseScheduleInputDto[];
}
