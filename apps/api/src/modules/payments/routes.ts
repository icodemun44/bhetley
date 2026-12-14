import { Router, type Request } from "express";
import { ParticipantKind } from "@bhetly/types";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { requireAuth, type RequestActor } from "../../shared/middleware/require-auth.js";
import { decodeEsewaCallbackData } from "./esewa-signature.js";
import {
  getPaymentAttemptForUser,
  initiatePayment,
  resolvePaymentCallback,
} from "./payment-attempt.service.js";
import {
  PURCHASABLE_SUBSCRIPTION_PLANS,
  getPlanPeriodDays,
  getPlanPriceNpr,
} from "./plan-config.js";
import { paymentCallbackLimiter, paymentInitiateLimiter } from "./rate-limits.js";
import {
  initiatePaymentSchema,
  paymentCallbackSchema,
  setTargetCitySchema,
  transactionUuidParamSchema,
} from "./schemas.js";
import {
  getSubscriptionStatus,
  hasActiveSubscription,
  setTargetCity,
} from "../usage/subscription.service.js";

export const paymentsRouter: Router = Router();

interface AuthenticatedUserActor extends RequestActor {
  userId: string;
}

function requireUserActor(req: Request): AuthenticatedUserActor {
  if (req.actor?.kind !== ParticipantKind.User || !req.actor.userId) {
    throw AppError.unauthorized();
  }
  return req.actor as AuthenticatedUserActor;
}

paymentsRouter.get("/payments/plans", (_req, res) => {
  sendData(res, {
    plans: PURCHASABLE_SUBSCRIPTION_PLANS.map((plan) => ({
      plan,
      priceNpr: getPlanPriceNpr(plan),
      periodDays: getPlanPeriodDays(plan),
    })),
  });
});

paymentsRouter.post("/payments/initiate", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!paymentInitiateLimiter.consume(actor.userId).allowed) {
      throw AppError.rateLimited();
    }

    const input = initiatePaymentSchema.parse(req.body);
    const { attempt, form } = await initiatePayment(actor.userId, input.plan);
    sendData(res, { transactionUuid: attempt.transactionUuid, form }, 201);
  } catch (error) {
    next(error);
  }
});

paymentsRouter.post("/payments/callback", async (req, res, next) => {
  try {
    const ip = req.ip ?? "unknown";
    if (!paymentCallbackLimiter.consume(ip).allowed) {
      throw AppError.rateLimited();
    }

    const input = paymentCallbackSchema.parse(req.body);
    const payload = decodeEsewaCallbackData(input.data);
    if (!payload) throw AppError.validation("Malformed payment callback data");

    const result = await resolvePaymentCallback(payload);
    sendData(res, { status: result.attempt.status, alreadyResolved: result.alreadyResolved });
  } catch (error) {
    next(error);
  }
});

paymentsRouter.get("/payments/subscription", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const status = await getSubscriptionStatus(actor.userId);
    sendData(res, status);
  } catch (error) {
    next(error);
  }
});

paymentsRouter.patch("/payments/subscription/target-city", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!(await hasActiveSubscription(actor.userId))) throw AppError.forbidden();

    const input = setTargetCitySchema.parse(req.body);
    await setTargetCity(actor.userId, input.city ?? null);
    sendData(res, { targetCity: input.city ?? null });
  } catch (error) {
    next(error);
  }
});

paymentsRouter.get("/payments/attempts/:transactionUuid", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const params = transactionUuidParamSchema.parse(req.params);
    const attempt = await getPaymentAttemptForUser(actor.userId, params.transactionUuid);
    sendData(res, { status: attempt.status, plan: attempt.plan, amountNpr: attempt.amountNpr });
  } catch (error) {
    next(error);
  }
});
