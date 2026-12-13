import type { RequestHandler } from "express";
import type { ParticipantKind, UserRole } from "@nepchat/types";
import { AppError } from "../errors/app-error.js";

export interface RequestActor {
  participantId: string;
  kind: ParticipantKind;
  userId: string | null;
  role: UserRole | null;
}

declare module "express-serve-static-core" {
  interface Request {
    actor?: RequestActor;
  }
}

export const requireAuth: RequestHandler = (_req, _res, _next) => {
  throw new AppError("INTERNAL", "requireAuth is not implemented until the auth module lands");
};

export function requireRole(_role: UserRole): RequestHandler {
  return (_req, _res, _next) => {
    throw new AppError("INTERNAL", "requireRole is not implemented until the auth module lands");
  };
}
