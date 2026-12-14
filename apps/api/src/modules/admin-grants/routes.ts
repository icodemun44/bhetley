import { Router } from "express";
import { AuditAction, AuditTargetType } from "@bhetly/types";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import {
  requireAdmin,
  requireAuth,
  type RequestActor,
} from "../../shared/middleware/require-auth.js";
import { adminMutationLimiter } from "../admin/rate-limits.js";
import { writeAuditLog } from "../admin/audit-log.service.js";
import { resolveUserByEmailOrThrow } from "./lookup.js";
import { grantSubscription } from "./subscription-grant.service.js";
import { grantCoins } from "./coin-grant.service.js";
import { grantBonusTime } from "./time-grant.service.js";
import { grantBadge } from "./badge-grant.service.js";
import {
  grantBadgeSchema,
  grantBonusTimeSchema,
  grantCoinsSchema,
  grantSubscriptionSchema,
} from "./schemas.js";

export const adminGrantsRouter: Router = Router();

type AuthenticatedActor = RequestActor & { userId: string };

function actorOf(req: { actor?: RequestActor }): AuthenticatedActor {
  if (!req.actor?.userId) throw AppError.unauthorized();
  return req.actor as AuthenticatedActor;
}

adminGrantsRouter.post(
  "/admin/grants/subscription",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const input = grantSubscriptionSchema.parse(req.body);
      const target = await resolveUserByEmailOrThrow(input.email);
      const result = await grantSubscription(target.id, input.plan, input.durationDays);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.SubscriptionGranted,
        targetType: AuditTargetType.User,
        targetId: target.id,
        metadata: {
          email: input.email,
          plan: input.plan,
          durationDays: input.durationDays,
          newPeriodEnd: result.subscription.currentPeriodEnd,
        },
      });

      sendData(res, result, 201);
    } catch (error) {
      next(error);
    }
  },
);

adminGrantsRouter.post("/admin/grants/coins", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const actor = actorOf(req);
    if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

    const input = grantCoinsSchema.parse(req.body);
    const target = await resolveUserByEmailOrThrow(input.email);
    const result = await grantCoins(target.id, input.amount);

    await writeAuditLog({
      actorUserId: actor.userId,
      action: AuditAction.CoinsGranted,
      targetType: AuditTargetType.User,
      targetId: target.id,
      metadata: { email: input.email, amount: input.amount },
    });

    sendData(res, result, 201);
  } catch (error) {
    next(error);
  }
});

adminGrantsRouter.post(
  "/admin/grants/bonus-time",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const input = grantBonusTimeSchema.parse(req.body);
      const target = await resolveUserByEmailOrThrow(input.email);
      const result = await grantBonusTime(target.participantId, input.secondsPerDay, input.days);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.BonusTimeGranted,
        targetType: AuditTargetType.User,
        targetId: target.id,
        metadata: { email: input.email, secondsPerDay: input.secondsPerDay, days: input.days },
      });

      sendData(res, result, 201);
    } catch (error) {
      next(error);
    }
  },
);

adminGrantsRouter.post("/admin/grants/badge", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const actor = actorOf(req);
    if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

    const input = grantBadgeSchema.parse(req.body);
    const target = await resolveUserByEmailOrThrow(input.email);
    const result = await grantBadge(target.id, input.badgeDefinitionId);

    await writeAuditLog({
      actorUserId: actor.userId,
      action: AuditAction.BadgeGranted,
      targetType: AuditTargetType.User,
      targetId: target.id,
      metadata: { email: input.email, badgeDefinitionId: input.badgeDefinitionId },
    });

    sendData(res, result, 201);
  } catch (error) {
    next(error);
  }
});
