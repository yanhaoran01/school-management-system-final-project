import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class GradeComponentDto {
  @IsString()
  name!: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  weight!: number;

  @IsNumber()
  @Min(1)
  orderNo!: number;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;
}

export class SaveGradeComponentsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeComponentDto)
  components!: GradeComponentDto[];
}
