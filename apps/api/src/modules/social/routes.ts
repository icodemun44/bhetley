import { Router, type Request } from "express";
import { ParticipantKind } from "@nepchat/types";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { requireAuth, type RequestActor } from "../../shared/middleware/require-auth.js";
import { prisma } from "../../shared/prisma/client.js";
import { isBlockedPair } from "../safety/block.service.js";
import { resolveOtherParticipantUser } from "../chat-session/service.js";
import { createDirectMessage, listDirectMessages } from "../chat/message.service.js";
import {
  acceptFollowRequest,
  getRelationshipStatus,
  isConnected,
  listFriends,
  listIncomingRequests,
  removeConnection,
  sendFollowRequest,
} from "./follow.service.js";
import { dmSendLimiter, followActionLimiter } from "./rate-limits.js";
import {
  cursorQuerySchema,
  sendDirectMessageSchema,
  sendFollowRequestSchema,
  sessionIdParamSchema,
  userIdParamSchema,
} from "./schemas.js";

export const socialRouter: Router = Router();

interface AuthenticatedUserActor extends RequestActor {
  userId: string;
}

function requireUserActor(req: Request): AuthenticatedUserActor {
  if (req.actor?.kind !== ParticipantKind.User || !req.actor.userId) {
    throw AppError.unauthorized();
  }
  return req.actor as AuthenticatedUserActor;
}

async function findUserByIdOrThrow(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, participantId: true, allowFollow: true },
  });
  if (!user) throw AppError.notFound("User not found");
  return user;
}

async function verifiedOriginSessionId(
  chatSessionId: string | undefined,
  actorParticipantId: string,
  targetParticipantId: string,
): Promise<string | undefined> {
  if (!chatSessionId) return undefined;
  const session = await prisma.chatSession.findUnique({
    where: { id: chatSessionId },
    select: { participantAId: true, participantBId: true },
  });
  if (!session) return undefined;
  const pairsActorAndTarget =
    (session.participantAId === actorParticipantId &&
      session.participantBId === targetParticipantId) ||
    (session.participantBId === actorParticipantId &&
      session.participantAId === targetParticipantId);
  return pairsActorAndTarget ? chatSessionId : undefined;
}

socialRouter.post("/social/follow/:userId", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!followActionLimiter.consume(actor.participantId).allowed) throw AppError.rateLimited();
    const params = userIdParamSchema.parse(req.params);
    const target = await findUserByIdOrThrow(params.userId);
    if (target.id === actor.userId) throw AppError.validation("You can't add yourself");
    if (await isBlockedPair(actor.participantId, target.participantId)) {
      throw AppError.forbidden();
    }
    if (!target.allowFollow) {
      throw AppError.forbidden("This user isn't accepting friend requests");
    }

    const input = sendFollowRequestSchema.parse(req.body ?? {});
    const originChatSessionId = await verifiedOriginSessionId(
      input.chatSessionId,
      actor.participantId,
      target.participantId,
    );
    const status = await sendFollowRequest(actor.userId, target.id, originChatSessionId);
    sendData(res, { status });
  } catch (error) {
    next(error);
  }
});

socialRouter.post("/social/follow/:userId/accept", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!followActionLimiter.consume(actor.participantId).allowed) throw AppError.rateLimited();
    const params = userIdParamSchema.parse(req.params);
    const accepted = await acceptFollowRequest(actor.userId, params.userId);
    if (!accepted) throw AppError.notFound("No pending request from this user");
    sendData(res, { status: "accepted" });
  } catch (error) {
    next(error);
  }
});

socialRouter.delete("/social/follow/:userId", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!followActionLimiter.consume(actor.participantId).allowed) throw AppError.rateLimited();
    const params = userIdParamSchema.parse(req.params);
    await removeConnection(actor.userId, params.userId);
    sendData(res, { status: "none" });
  } catch (error) {
    next(error);
  }
});

socialRouter.get("/social/follow/:userId/status", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const params = userIdParamSchema.parse(req.params);
    const status = await getRelationshipStatus(actor.userId, params.userId);
    sendData(res, { status });
  } catch (error) {
    next(error);
  }
});

socialRouter.get(
  "/social/session/:sessionId/follow-status",
  requireAuth,
  async (req, res, next) => {
    try {
      const actor = requireUserActor(req);
      const params = sessionIdParamSchema.parse(req.params);
      const result = await resolveOtherParticipantUser(params.sessionId, actor.participantId);

      if (result.status === "not-participant") throw AppError.forbidden();
      if (result.status === "guest") {
        sendData(res, { userId: null, status: "none" });
        return;
      }

      const status = await getRelationshipStatus(actor.userId, result.recipientUserId);
      sendData(res, { userId: result.recipientUserId, status });
    } catch (error) {
      next(error);
    }
  },
);

socialRouter.get("/social/connections", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const query = cursorQuerySchema.parse(req.query);
    const page = await listFriends(actor.userId, query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

socialRouter.get("/social/connections/requests", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const query = cursorQuerySchema.parse(req.query);
    const page = await listIncomingRequests(actor.userId, query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

socialRouter.get("/social/messages/:userId", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const params = userIdParamSchema.parse(req.params);
    const target = await findUserByIdOrThrow(params.userId);
    const query = cursorQuerySchema.parse(req.query);
    const page = await listDirectMessages(
      actor.participantId,
      target.participantId,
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

socialRouter.post("/social/messages/:userId", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!dmSendLimiter.consume(actor.participantId).allowed) throw AppError.rateLimited();
    const params = userIdParamSchema.parse(req.params);
    const target = await findUserByIdOrThrow(params.userId);
    if (target.id === actor.userId) throw AppError.validation("You can't message yourself");

    if (await isBlockedPair(actor.participantId, target.participantId)) {
      throw AppError.forbidden();
    }
    if (!(await isConnected(actor.userId, target.id))) {
      throw AppError.forbidden("You can only message a connection");
    }

    const input = sendDirectMessageSchema.parse(req.body);
    const message = await createDirectMessage(
      actor.participantId,
      target.participantId,
      input.body,
    );
    sendData(
      res,
      { id: message.id, body: message.body, createdAt: message.createdAt, isSelf: true },
      201,
    );
  } catch (error) {
    next(error);
  }
});
