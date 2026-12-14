import { Router, type Request } from "express";
import { ParticipantKind } from "@nepchat/types";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { requireAuth, type RequestActor } from "../../shared/middleware/require-auth.js";
import { prisma } from "../../shared/prisma/client.js";
import { isBlockedPair } from "../safety/block.service.js";
import { createDirectMessage, listDirectMessages } from "../chat/message.service.js";
import {
  followUser,
  hasAnyFollowRelation,
  listFollowers,
  listFollowing,
  unfollowUser,
} from "./follow.service.js";
import { dmSendLimiter, followActionLimiter } from "./rate-limits.js";
import { cursorQuerySchema, sendDirectMessageSchema, userIdParamSchema } from "./schemas.js";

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
    select: { id: true, participantId: true },
  });
  if (!user) throw AppError.notFound("User not found");
  return user;
}

socialRouter.post("/social/follow/:userId", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!followActionLimiter.consume(actor.participantId).allowed) throw AppError.rateLimited();
    const params = userIdParamSchema.parse(req.params);
    const target = await findUserByIdOrThrow(params.userId);
    if (target.id === actor.userId) throw AppError.validation("You can't follow yourself");
    if (await isBlockedPair(actor.participantId, target.participantId)) {
      throw AppError.forbidden();
    }

    await followUser(actor.userId, target.id);
    sendData(res, { following: true });
  } catch (error) {
    next(error);
  }
});

socialRouter.delete("/social/follow/:userId", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    if (!followActionLimiter.consume(actor.participantId).allowed) throw AppError.rateLimited();
    const params = userIdParamSchema.parse(req.params);
    await unfollowUser(actor.userId, params.userId);
    sendData(res, { following: false });
  } catch (error) {
    next(error);
  }
});

socialRouter.get("/social/following", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const query = cursorQuerySchema.parse(req.query);
    const page = await listFollowing(actor.userId, query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

socialRouter.get("/social/followers", requireAuth, async (req, res, next) => {
  try {
    const actor = requireUserActor(req);
    const query = cursorQuerySchema.parse(req.query);
    const page = await listFollowers(actor.userId, query.cursor ?? null);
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
    if (!(await hasAnyFollowRelation(actor.userId, target.id))) {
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
