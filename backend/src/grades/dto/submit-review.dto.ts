import { IsOptional, IsString } from 'class-validator';

export class SubmitReviewDto {
  @IsString()
  courseId!: string;

  @IsOptional()
  @IsString()
  summary?: string;
}
