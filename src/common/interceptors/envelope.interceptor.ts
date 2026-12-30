import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { map, Observable } from 'rxjs';
import { RESPONSE_MESSAGE } from '../decorators/response-message.decorator';
import { ApiResponse, Paginated } from '../types/api-response.type';

/** Wraps every successful result in ApiResponse. Errors are shaped by ErrorFilter. */
@Injectable()
export class EnvelopeInterceptor implements NestInterceptor<unknown, ApiResponse<unknown>> {
  constructor(private readonly reflector: Reflector) {}

  intercept(ctx: ExecutionContext, next: CallHandler<unknown>): Observable<ApiResponse<unknown>> {
    const res = ctx.switchToHttp().getResponse<Response>();
    const message = this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE, [ctx.getHandler(), ctx.getClass()]) ?? 'Request successful.';
    return next.handle().pipe(
      map((result) => ({
        success: true,
        statusCode: res.statusCode,
        message,
        data: result instanceof Paginated ? result.items : (result ?? null),
        ...(result instanceof Paginated && { meta: result.meta }),
        timestamp: new Date().toISOString(),
      })),
    );
  }
}
