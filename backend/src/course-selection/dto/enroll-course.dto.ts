import { IsOptional, IsString } from 'class-validator';

export class EnrollCourseDto {
  @IsString()
  courseId!: string;

  @IsOptional()
  @IsString()
  studentId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;
}
