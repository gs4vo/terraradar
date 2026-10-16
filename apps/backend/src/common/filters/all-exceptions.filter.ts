import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger
} from "@nestjs/common";
import { Response } from "express";

interface ErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : "Internal server error";

    if (status >= 500) {
      const message = exception instanceof Error ? exception.message : "Unknown error";
      this.logger.error(message);
    }

    const payload = this.normalizeResponse(status, exceptionResponse);
    response.status(status).json({
      ...payload,
      timestamp: new Date().toISOString()
    });
  }

  private normalizeResponse(statusCode: number, value: string | object): ErrorResponse {
    if (typeof value === "string") {
      return {
        statusCode,
        message: value
      };
    }

    const record = value as Partial<ErrorResponse>;
    return {
      statusCode,
      message: record.message ?? "A requisição falhou",
      error: record.error
    };
  }
}
