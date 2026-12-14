import { ApiRequestError } from "@nepchat/client";
import { ApiErrorCode } from "@nepchat/types";

export function describeError(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.code === ApiErrorCode.Unauthorized) return "Sign in as an admin to manage this.";
    if (error.code === ApiErrorCode.Forbidden) return "Your account does not have admin access.";
    return error.message;
  }
  return "Something went wrong. Try again.";
}
