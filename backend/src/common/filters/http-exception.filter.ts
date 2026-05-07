import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import type { ApiErrorResponse } from '@/common/interfaces/api-response.interface';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload =
      exception instanceof HttpException
        ? exception.getResponse()
        : { message: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' };

    const parsed =
      typeof payload === 'string'
        ? { message: payload }
        : (payload as Record<string, unknown>);
    const errorBody: ApiErrorResponse = {
      success: false,
      code:
        typeof parsed.code === 'string'
          ? parsed.code
          : this.statusToCode(status),
      message:
        typeof parsed.message === 'string' ? parsed.message : 'Request failed',
      details: parsed.details ?? parsed.error ?? undefined,
      timestamp: new Date().toISOString(),
    };

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status} ${errorBody.code} ${errorBody.message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(status).json(errorBody);
  }

  private statusToCode(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'VALIDATION_FAILED';
      default:
        return 'INTERNAL_SERVER_ERROR';
    }
  }
}
