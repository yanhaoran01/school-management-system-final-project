import { IsOptional, IsString } from 'class-validator';

export class DropCourseDto {
  @IsString()
  courseId!: string;

  @IsOptional()
  @IsString()
  studentId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
