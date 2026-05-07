import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class AcademicChangeActionDto {
  @IsIn(['通过', '驳回', '转交', '撤销'])
  action!: '通过' | '驳回' | '转交' | '撤销';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}
