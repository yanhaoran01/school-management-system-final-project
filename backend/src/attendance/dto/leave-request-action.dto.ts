import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class LeaveRequestActionDto {
  @IsIn(['APPROVE', 'REJECT'])
  action!: 'APPROVE' | 'REJECT';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}
