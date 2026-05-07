import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Gender, StudentStatus } from '@prisma/client';

export class CreateStudentDto {
  @IsString()
  studentNo!: string;

  @IsString()
  name!: string;

  @IsEnum(Gender)
  gender!: Gender;

  @IsString()
  idCard!: string;

  @IsString()
  phone!: string;

  @IsString()
  address!: string;

  @IsOptional()
  @IsString()
  nation?: string;

  @IsOptional()
  @IsString()
  politics?: string;

  @IsString()
  departmentId!: string;

  @IsString()
  majorId!: string;

  @IsString()
  classId!: string;

  @IsOptional()
  @IsString()
  counselorId?: string;

  @IsInt()
  entryYear!: number;

  @IsOptional()
  @IsEnum(StudentStatus)
  status?: StudentStatus;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  archiveCompletion?: number;

  @IsOptional()
  @IsNumber()
  gpa?: number;

  @IsOptional()
  @IsNumber()
  credits?: number;

  @IsOptional()
  @IsNumber()
  feeDue?: number;
}
