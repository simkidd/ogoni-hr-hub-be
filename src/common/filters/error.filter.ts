import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from "@nestjs/common";
import type { Response } from "express";
import type { ApiErrorResponse } from "../types/api-response.type";

/** Database errors that are the caller's mistake, by Prisma error code. */
const databaseErrors: Record<string, () => HttpException> = {
  P2002: () => new ConflictException("This already exists."),
  P2003: () => new BadRequestException("A related record does not exist."),
  P2025: () => new NotFoundException("Record not found."),
};

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger("Error");

  catch(cause: unknown, host: ArgumentsHost) {
    // Express's body parser throws its own error type, not an HttpException.
    const tooLarge =
      (cause as { type?: string } | null)?.type === "entity.too.large";
    const error = tooLarge
      ? new PayloadTooLargeException("The request is too large.")
      : (databaseErrors[
          String((cause as { code?: unknown } | null)?.code)
        ]?.() ?? cause);
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const body =
      error instanceof HttpException
        ? (error.getResponse() as string | { message?: string | string[] })
        : null;
    const raw = typeof body === "string" ? body : body?.message;
    const details = Array.isArray(raw) ? raw : undefined;
    const message = details
      ? "Check the highlighted fields."
      : status === 500
        ? "Something went wrong."
        : String(raw);
    if (status === 500)
      this.logger.error(error instanceof Error ? error.stack : error);
    const codes: Record<number, string> = {
      400: "VALIDATION_ERROR",
      401: "UNAUTHENTICATED",
      403: "FORBIDDEN",
      404: "NOT_FOUND",
      409: "CONFLICT",
      413: "PAYLOAD_TOO_LARGE",
      429: "RATE_LIMITED",
    };
    const payload: ApiErrorResponse = {
      success: false,
      statusCode: status,
      message,
      error: { code: codes[status] ?? "INTERNAL_ERROR", details },
      timestamp: new Date().toISOString(),
    };
    host.switchToHttp().getResponse<Response>().status(status).json(payload);
  }
}
