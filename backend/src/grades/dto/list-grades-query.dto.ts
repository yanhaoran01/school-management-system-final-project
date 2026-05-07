import { IsEnum, IsOptional, IsString } from 'class-validator';
import { GradeAuditStatus } from '@prisma/client';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';

export class ListGradesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  studentId?: string;

  @IsOptional()
  @IsString()
  courseId?: string;

  @IsOptional()
  @IsEnum(GradeAuditStatus)
  status?: GradeAuditStatus;
}
