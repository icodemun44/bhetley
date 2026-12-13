import type { RequestHandler } from "express";
import { ParticipantKind, type UserRole } from "@nepchat/types";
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

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (req.actor?.kind !== ParticipantKind.User || !req.actor.userId) {
    next(AppError.unauthorized());
    return;
  }
  next();
};

export function requireRole(role: UserRole): RequestHandler {
  return (req, _res, next) => {
    if (req.actor?.kind !== ParticipantKind.User || !req.actor.userId) {
      next(AppError.unauthorized());
      return;
    }
    if (req.actor.role !== role) {
      next(AppError.forbidden());
      return;
    }
    next();
  };
}
