import { Router, type Request } from "express";
import { ParticipantKind } from "@nepchat/types";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { requireAuth, type RequestActor } from "../../shared/middleware/require-auth.js";
import { listConnectedUserIds } from "../social/follow.service.js";
import { hasActiveSubscription } from "../usage/subscription.service.js";
import { getHistoryVisibility, setHistoryVisibility } from "./history-visibility.service.js";
import { listSessionHistory, listSessionMessages } from "./message.service.js";
import { cursorQuerySchema, sessionIdParamSchema, setHistoryVisibilitySchema } from "./schemas.js";

export const chatRouter: Router = Router();

interface AuthenticatedUserActor extends RequestActor {
  userId: string;
}

function requireUserActor(req: Request): AuthenticatedUserActor {
  if (req.actor?.kind !== ParticipantKind.User || !req.actor.userId) {
    throw AppError.unauthorized();
  }
  return req.actor as AuthenticatedUserActor;
}

async function requirePremiumActor(req: Request): Promise<AuthenticatedUserActor> {
  const actor = requireUserActor(req);
  if (!(await hasActiveSubscription(actor.userId))) {
    throw AppError.forbidden("Chat history is a premium feature");
  }
  return actor;
}

chatRouter.get("/chat/history", requireAuth, async (req, res, next) => {
  try {
    const actor = await requirePremiumActor(req);
    const query = cursorQuerySchema.parse(req.query);
    const page = await listSessionHistory(actor.participantId, query.cursor ?? null);

    const partnerUserIds = page.items
      .map((item) => item.partner?.userId)
      .filter((userId): userId is string => userId !== undefined);
    const connectedUserIds = await listConnectedUserIds(actor.userId, partnerUserIds);

    sendData(res, {
      nextCursor: page.nextCursor,
      items: page.items.map((item) => ({
        id: item.id,
        mode: item.mode,
        startedAt: item.startedAt,
        endedAt: item.endedAt,
        endReason: item.endReason,
        partner: item.partner
          ? { ...item.partner, isFollowing: connectedUserIds.has(item.partner.userId) }
          : null,
      })),
    });
  } catch (error) {
    next(error);
  }
});

chatRouter.get("/chat/history/:sessionId/messages", requireAuth, async (req, res, next) => {
  try {
    const actor = await requirePremiumActor(req);
    const params = sessionIdParamSchema.parse(req.params);
    const query = cursorQuerySchema.parse(req.query);
    const page = await listSessionMessages(
      params.sessionId,
      actor.participantId,
      query.cursor ?? null,
    );
    sendData(res, {
      nextCursor: page.nextCursor,
      items: page.items.map((message) => ({
        id: message.id,
        body: message.body,
        createdAt: message.createdAt,
        isSelf: message.senderParticipantId === actor.participantId,
      })),
    });
  } catch (error) {
    next(error);
  }
});

chatRouter.get("/chat/history-visibility", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const hidden = await getHistoryVisibility(actor.userId);
    sendData(res, { hidden });
  } catch (error) {
    next(error);
  }
});

chatRouter.patch("/chat/history-visibility", requireAuth, async (req, res, next) => {
  try {
    const actor = await requirePremiumActor(req);
    const input = setHistoryVisibilitySchema.parse(req.body);
    const hidden = await setHistoryVisibility(actor.userId, input.hidden);
    sendData(res, { hidden });
  } catch (error) {
    next(error);
  }
});
