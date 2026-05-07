import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from '@/auth/auth.service';
import { LoginDto } from '@/auth/dto/login.dto';
import { RefreshTokenDto } from '@/auth/dto/refresh-token.dto';
import { ChangePasswordDto } from '@/auth/dto/change-password.dto';
import { UpdateAvatarDto } from '@/auth/dto/update-avatar.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import type { JwtUser } from '@/common/types/jwt-user.type';
import type { Request } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Throttle({ default: { limit: 8, ttl: 60_000, blockDuration: 5 * 60_000 } })
  async login(@Body() dto: LoginDto, @Req() request: Request) {
    return this.authService.login(dto, {
      ip: request.ip,
      userAgent: request.headers['user-agent'] ?? '',
    });
  }

  @Get('login-challenge')
  @Throttle({ default: { limit: 20, ttl: 60_000, blockDuration: 2 * 60_000 } })
  async loginChallenge(@Req() request: Request) {
    return this.authService.createLoginChallenge({
      ip: request.ip,
      userAgent: request.headers['user-agent'] ?? '',
    });
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser() user: JwtUser, @Body() dto: RefreshTokenDto) {
    return this.authService.logout(user, dto);
  }

  @Post('refresh')
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: JwtUser) {
    return this.authService.me(user);
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @CurrentUser() user: JwtUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user, dto);
  }

  @Patch('me/avatar')
  @UseGuards(JwtAuthGuard)
  async updateAvatar(
    @CurrentUser() user: JwtUser,
    @Body() dto: UpdateAvatarDto,
  ) {
    return this.authService.updateAvatar(user, dto);
  }
}
