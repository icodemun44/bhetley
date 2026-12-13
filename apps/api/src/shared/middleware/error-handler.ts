import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { ApiErrorCode } from "@nepchat/types";
import { AppError } from "../errors/app-error.js";
import { sendError } from "../http/respond.js";
import { logger } from "../logger.js";
import { isProduction } from "../config/env.js";

export const notFoundHandler: RequestHandler = (_req, res) => {
  sendError(res, { code: ApiErrorCode.NotFound, message: "This endpoint does not exist" }, 404);
};

function toFieldDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "(root)";
    const existing = details[key] ?? [];
    existing.push(issue.message);
    details[key] = existing;
  }
  return details;
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    sendError(
      res,
      {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
      error.status,
    );
    return;
  }

  if (error instanceof ZodError) {
    sendError(
      res,
      {
        code: ApiErrorCode.ValidationFailed,
        message: "Check the highlighted fields and try again",
        details: toFieldDetails(error),
      },
      400,
    );
    return;
  }

  logger.error({ err: error }, "unhandled error");

  sendError(
    res,
    {
      code: ApiErrorCode.Internal,
      message: isProduction
        ? "Something went wrong. Try again shortly"
        : String(error instanceof Error ? error.message : error),
    },
    500,
  );
};
