import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateAvatarDto {
  @IsOptional()
  @IsString()
  @MaxLength(250000)
  avatarUrl?: string | null;
}
