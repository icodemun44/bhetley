import { Router, type Request } from "express";
import { ParticipantKind } from "@nepchat/types";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { requireAuth, type RequestActor } from "../../shared/middleware/require-auth.js";
import { decodeEsewaCallbackData } from "../payments/esewa-signature.js";
import {
  claimGift,
  countClaimableGifts,
  listReceivedGifts,
  listSentGifts,
  sendGift,
} from "./coin-gift.service.js";
import { getBalance } from "./coin-wallet.service.js";
import {
  getCoinPurchaseAttemptForUser,
  initiateCoinPurchase,
  resolveCoinPurchaseCallback,
} from "./coin-purchase.service.js";
import {
  coinGiftClaimLimiter,
  coinGiftSendLimiter,
  coinPurchaseCallbackLimiter,
  coinPurchaseInitiateLimiter,
} from "./rate-limits.js";
import {
  coinPurchaseCallbackSchema,
  coinTransactionUuidParamSchema,
  coinsCursorQuerySchema,
  giftIdParamSchema,
  initiateCoinPurchaseSchema,
  sendGiftSchema,
} from "./schemas.js";

export const coinsRouter: Router = Router();

interface AuthenticatedUserActor extends RequestActor {
  userId: string;
}

function requireUserActor(req: Request): AuthenticatedUserActor {
  if (req.actor?.kind !== ParticipantKind.User || !req.actor.userId) {
    throw AppError.unauthorized();
  }
  return req.actor as AuthenticatedUserActor;
}

coinsRouter.get("/coins/wallet", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const [balance, claimableGiftCount] = await Promise.all([
      getBalance(actor.userId),
      countClaimableGifts(actor.userId),
    ]);
    sendData(res, { balance, claimableGiftCount });
  } catch (error) {
    next(error);
  }
});

coinsRouter.get("/coins/gifts/received", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const query = coinsCursorQuerySchema.parse(req.query);
    const page = await listReceivedGifts(actor.userId, query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

coinsRouter.get("/coins/gifts/sent", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const query = coinsCursorQuerySchema.parse(req.query);
    const page = await listSentGifts(actor.userId, query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

coinsRouter.post("/coins/gifts", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!coinGiftSendLimiter.consume(actor.participantId).allowed) throw AppError.rateLimited();

    const input = sendGiftSchema.parse(req.body);
    const gift =
      input.chatSessionId !== undefined
        ? await sendGift({
            mode: "session",
            chatSessionId: input.chatSessionId,
            senderParticipantId: actor.participantId,
            senderUserId: actor.userId,
            amount: input.amount,
          })
        : await sendGift({
            mode: "direct",
            recipientUserId: input.recipientUserId as string,
            senderParticipantId: actor.participantId,
            senderUserId: actor.userId,
            amount: input.amount,
          });

    sendData(res, { id: gift.id, amount: gift.amount, status: gift.status }, 201);
  } catch (error) {
    next(error);
  }
});

coinsRouter.post("/coins/gifts/:giftId/claim", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!coinGiftClaimLimiter.consume(actor.participantId).allowed) throw AppError.rateLimited();

    const params = giftIdParamSchema.parse(req.params);
    const gift = await claimGift(params.giftId, actor.userId);
    sendData(res, { id: gift.id, amount: gift.amount, status: gift.status });
  } catch (error) {
    next(error);
  }
});

coinsRouter.post("/coins/purchases/initiate", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!coinPurchaseInitiateLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

    const input = initiateCoinPurchaseSchema.parse(req.body);
    const { attempt, form } = await initiateCoinPurchase(actor.userId, input.coins);
    sendData(res, { transactionUuid: attempt.transactionUuid, form }, 201);
  } catch (error) {
    next(error);
  }
});

coinsRouter.post("/coins/purchases/callback", async (req, res, next) => {
  try {
    const ip = req.ip ?? "unknown";
    if (!coinPurchaseCallbackLimiter.consume(ip).allowed) throw AppError.rateLimited();

    const input = coinPurchaseCallbackSchema.parse(req.body);
    const payload = decodeEsewaCallbackData(input.data);
    if (!payload) throw AppError.validation("Malformed payment callback data");

    const result = await resolveCoinPurchaseCallback(payload);
    sendData(res, { status: result.attempt.status, alreadyResolved: result.alreadyResolved });
  } catch (error) {
    next(error);
  }
});

coinsRouter.get("/coins/purchases/:transactionUuid", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const params = coinTransactionUuidParamSchema.parse(req.params);
    const attempt = await getCoinPurchaseAttemptForUser(actor.userId, params.transactionUuid);
    sendData(res, { status: attempt.status, coins: attempt.coins, amountNpr: attempt.amountNpr });
  } catch (error) {
    next(error);
  }
});
