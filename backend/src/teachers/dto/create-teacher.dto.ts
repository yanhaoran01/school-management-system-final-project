import { IsBoolean, IsEmail, IsOptional, IsString } from 'class-validator';

export class CreateTeacherDto {
  @IsString()
  employeeNo!: string;

  @IsString()
  name!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsString()
  departmentId!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
