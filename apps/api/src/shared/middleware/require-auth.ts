import type { RequestHandler } from "express";
import { ParticipantKind, UserRole, type UserRole as UserRoleType } from "@nepchat/types";
import { AppError } from "../errors/app-error.js";

export interface RequestActor {
  participantId: string;
  kind: ParticipantKind;
  userId: string | null;
  role: UserRoleType | null;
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

export function requireRole(...roles: UserRoleType[]): RequestHandler {
  return (req, _res, next) => {
    if (req.actor?.kind !== ParticipantKind.User || !req.actor.userId) {
      next(AppError.unauthorized());
      return;
    }
    if (!req.actor.role || !roles.includes(req.actor.role)) {
      next(AppError.forbidden());
      return;
    }
    next();
  };
}

export const requireAdmin: RequestHandler = requireRole(UserRole.Admin, UserRole.SuperAdmin);
export const requireSuperAdmin: RequestHandler = requireRole(UserRole.SuperAdmin);
