import { PartialType } from '@nestjs/swagger';
import { CreateTeacherDto } from '@/teachers/dto/create-teacher.dto';

export class UpdateTeacherDto extends PartialType(CreateTeacherDto) {}
