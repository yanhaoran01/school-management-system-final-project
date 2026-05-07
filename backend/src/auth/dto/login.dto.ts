import {
  IsEmail,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsUUID()
  challengeId!: string;

  @IsString()
  @MaxLength(8)
  @Matches(/^-?\d+$/)
  captchaAnswer!: string;
}
