import { ApiErrorCode } from "@nepchat/types";

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  [ApiErrorCode.ValidationFailed]: 400,
  [ApiErrorCode.Unauthorized]: 401,
  [ApiErrorCode.Forbidden]: 403,
  [ApiErrorCode.NotFound]: 404,
  [ApiErrorCode.Conflict]: 409,
  [ApiErrorCode.RateLimited]: 429,
  [ApiErrorCode.RegionBlocked]: 403,
  [ApiErrorCode.OtpInvalid]: 400,
  [ApiErrorCode.OtpExpired]: 410,
  [ApiErrorCode.OtpAttemptsExhausted]: 429,
  [ApiErrorCode.PaymentVerificationFailed]: 402,
  [ApiErrorCode.UsageLimitReached]: 403,
  [ApiErrorCode.ProviderUnavailable]: 503,
  [ApiErrorCode.Internal]: 500,
};

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details: Record<string, string[]> | undefined;

  constructor(code: ApiErrorCode, message: string, details?: Record<string, string[]>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = details;
  }

  static unauthorized(message = "Sign in to continue"): AppError {
    return new AppError(ApiErrorCode.Unauthorized, message);
  }

  static forbidden(message = "You do not have access to this"): AppError {
    return new AppError(ApiErrorCode.Forbidden, message);
  }

  static notFound(message = "Not found"): AppError {
    return new AppError(ApiErrorCode.NotFound, message);
  }

  static conflict(message = "This conflicts with existing data"): AppError {
    return new AppError(ApiErrorCode.Conflict, message);
  }

  static validation(
    message = "Check the highlighted fields and try again",
    details?: Record<string, string[]>,
  ): AppError {
    return new AppError(ApiErrorCode.ValidationFailed, message, details);
  }

  static rateLimited(message = "Too many attempts. Try again shortly"): AppError {
    return new AppError(ApiErrorCode.RateLimited, message);
  }
}
