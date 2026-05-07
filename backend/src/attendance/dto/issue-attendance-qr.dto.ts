import { IsOptional, IsUrl } from 'class-validator';

export class IssueAttendanceQrDto {
  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true })
  origin?: string;
}
