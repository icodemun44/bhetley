export const ApiErrorCode = {
  ValidationFailed: "VALIDATION_FAILED",
  Unauthorized: "UNAUTHORIZED",
  Forbidden: "FORBIDDEN",
  NotFound: "NOT_FOUND",
  Conflict: "CONFLICT",
  RateLimited: "RATE_LIMITED",
  RegionBlocked: "REGION_BLOCKED",
  OtpInvalid: "OTP_INVALID",
  OtpExpired: "OTP_EXPIRED",
  OtpAttemptsExhausted: "OTP_ATTEMPTS_EXHAUSTED",
  PaymentVerificationFailed: "PAYMENT_VERIFICATION_FAILED",
  UsageLimitReached: "USAGE_LIMIT_REACHED",
  ProviderUnavailable: "PROVIDER_UNAVAILABLE",
  Internal: "INTERNAL",
} as const;
export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiSuccess<TData> {
  data: TData;
  error: null;
}

export interface ApiFailure {
  data: null;
  error: ApiErrorBody;
}

export type ApiResponse<TData> = ApiSuccess<TData> | ApiFailure;

export interface CursorPage<TItem> {
  items: TItem[];
  nextCursor: string | null;
}

export function isApiFailure<TData>(response: ApiResponse<TData>): response is ApiFailure {
  return response.error !== null;
}
