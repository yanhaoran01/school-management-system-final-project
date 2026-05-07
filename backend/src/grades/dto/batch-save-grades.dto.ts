import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class GradeInputRowDto {
  @IsString()
  studentId!: string;

  @IsString()
  courseId!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  regularScore?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  midtermScore?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  finalScore?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  experimentScore?: number;

  @IsOptional()
  @IsString()
  remarks?: string;
}

export class BatchSaveGradesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeInputRowDto)
  records!: GradeInputRowDto[];
}
