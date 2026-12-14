import {
  type ChatMode,
  ClientSocketEvent,
  ServerSocketEvent,
  SessionEndReason,
  SocketErrorCode,
} from "@bhetly/types";
import type { AppSocket, AppSocketServer } from "../../shared/socket/types.js";
import { logger } from "../../shared/logger.js";
import { endChatSession, getSessionParticipantUsers } from "../chat-session/service.js";
import { clearExpectationsForSession } from "../moderation/sampling-tracker.js";
import { fileReport } from "../safety/report.service.js";
import { reportSchema } from "../safety/schemas.js";
import { getTargetCity } from "../usage/subscription.service.js";
import { recordSessionEvent } from "../quests/progress.service.js";
import { setHomeCityIfUnset } from "../quests/leaderboard.service.js";
import { recordSessionReferralEvent } from "../referrals/referral.service.js";
import {
  dequeueBySocketId,
  enqueue,
  findQueueEntry,
  positionInQueue,
  removeFromAllQueues,
} from "./queue.js";
import { triggerPairingTick } from "./pairing.js";
import { queueActionLimiter, reportLimiter } from "./rate-limits.js";
import { clearPair, getActivePair, type ActivePair } from "./registry.js";
import { joinQueueSchema, skipSchema } from "./schemas.js";

async function emitQueueStatus(socket: AppSocket, mode: ChatMode): Promise<void> {
  socket.emit(ServerSocketEvent.QueueStatus, {
    queued: (await findQueueEntry(socket.id)) !== null,
    position: await positionInQueue(mode, socket.id),
  });
}

export async function endActiveSessionForSocket(
  io: AppSocketServer,
  socket: AppSocket,
  reason: SessionEndReason,
): Promise<void> {
  const pair = await clearPair(socket.id);
  if (!pair) return;

  clearExpectationsForSession(pair.sessionId);
  await endChatSession(pair.sessionId, reason);

  const partnerSocketId = pair.socketIdA === socket.id ? pair.socketIdB : pair.socketIdA;

  const payload = { sessionId: pair.sessionId, reason };
  socket.emit(ServerSocketEvent.SessionEnded, payload);
  io.to(partnerSocketId).emit(ServerSocketEvent.SessionEnded, payload);

  recordSessionEngagementEvents(pair, reason, io).catch((error: unknown) => {
    logger.error({ err: error, sessionId: pair.sessionId }, "engagement: session hook failed");
  });
}

async function recordSessionEngagementEvents(
  pair: ActivePair,
  reason: SessionEndReason,
  io: AppSocketServer,
): Promise<void> {
  const session = await getSessionParticipantUsers(pair.sessionId);
  if (!session) return;

  const endedAt = new Date();

  await recordSessionEvent(
    {
      mode: session.mode,
      reason,
      connectedAt: session.connectedAt,
      endedAt,
      participantIdA: pair.participantIdA,
      userIdA: session.userIdA,
      socketIdA: pair.socketIdA,
      participantIdB: pair.participantIdB,
      userIdB: session.userIdB,
      socketIdB: pair.socketIdB,
    },
    io,
  );

  await recordSessionReferralEvent({
    reason,
    connectedAt: session.connectedAt,
    endedAt,
    userIdA: session.userIdA,
    userIdB: session.userIdB,
  });
}

export function registerMatchingHandlers(io: AppSocketServer, socket: AppSocket): void {
  socket.on(ClientSocketEvent.JoinQueue, (payload) => {
    void (async () => {
      const participantId = socket.data.actor.participantId;

      if (!(await queueActionLimiter.consume(participantId)).allowed) {
        logger.warn({ participantId }, "join queue rate limited");
        return;
      }

      const parsed = joinQueueSchema.safeParse(payload);
      if (!parsed.success) {
        logger.warn(
          { participantId, payload, issues: parsed.error.issues },
          "join queue validation failed",
        );
        socket.emit(ServerSocketEvent.ErrorEvent, {
          code: SocketErrorCode.ValidationFailed,
          message: "Invalid queue request",
        });
        return;
      }
      if (await getActivePair(socket.id)) {
        logger.info({ participantId }, "join queue ignored: already in an active pair");
        return;
      }
      if (await findQueueEntry(socket.id)) {
        logger.info({ participantId }, "join queue ignored: already queued");
        return;
      }

      if (parsed.data.city && socket.data.actor.userId) {
        void setHomeCityIfUnset(socket.data.actor.userId, parsed.data.city);
      }

      try {
        const targetCity = await getTargetCity(socket.data.actor.userId);
        await enqueue({
          socketId: socket.id,
          participantId,
          mode: parsed.data.mode,
          joinedAt: Date.now(),
          interests: parsed.data.interests ?? [],
          city: parsed.data.city ?? null,
          targetCity,
        });
      } catch (error) {
        logger.error({ err: error, participantId }, "matchmaking:join failed");
        socket.emit(ServerSocketEvent.ErrorEvent, {
          code: SocketErrorCode.RealtimeUnavailable,
          message: "Matchmaking is temporarily unavailable. Try again shortly",
        });
        return;
      }

      socket.data.queued = true;
      logger.info({ participantId, mode: parsed.data.mode }, "matchmaking:join");
      await emitQueueStatus(socket, parsed.data.mode);
      void triggerPairingTick(io);
    })();
  });

  socket.on(ClientSocketEvent.LeaveQueue, () => {
    void (async () => {
      const entry = await findQueueEntry(socket.id);
      if (!entry) return;
      await dequeueBySocketId(entry.mode, socket.id);
      socket.data.queued = false;
      logger.info({ participantId: socket.data.actor.participantId }, "matchmaking:leave");
      socket.emit(ServerSocketEvent.QueueStatus, { queued: false, position: null });
    })();
  });

  socket.on(ClientSocketEvent.Skip, (payload) => {
    void (async () => {
      if (!(await queueActionLimiter.consume(socket.data.actor.participantId)).allowed) return;

      const parsed = skipSchema.safeParse(payload);
      if (!parsed.success) return;

      const pair = await getActivePair(socket.id);
      if (!pair || pair.sessionId !== parsed.data.sessionId) {
        socket.emit(ServerSocketEvent.ErrorEvent, {
          code: SocketErrorCode.NoActiveSession,
          message: "No active call to skip",
        });
        return;
      }
      await endActiveSessionForSocket(io, socket, SessionEndReason.Skipped);
    })();
  });

  socket.on(ClientSocketEvent.Report, (payload) => {
    void (async () => {
      if (!(await reportLimiter.consume(socket.data.actor.participantId)).allowed) {
        socket.emit(ServerSocketEvent.ErrorEvent, {
          code: SocketErrorCode.RateLimited,
          message: "Too many reports. Try again later",
        });
        return;
      }

      const parsed = reportSchema.safeParse(payload);
      if (!parsed.success) return;

      const pair = await getActivePair(socket.id);
      if (!pair || pair.sessionId !== parsed.data.sessionId) {
        socket.emit(ServerSocketEvent.ErrorEvent, {
          code: SocketErrorCode.NoActiveSession,
          message: "No active call to report",
        });
        return;
      }

      const reportedParticipantId =
        pair.participantIdA === socket.data.actor.participantId
          ? pair.participantIdB
          : pair.participantIdA;

      try {
        await fileReport({
          chatSessionId: pair.sessionId,
          reporterParticipantId: socket.data.actor.participantId,
          reportedParticipantId,
          reason: parsed.data.reason,
          ...(parsed.data.details !== undefined ? { details: parsed.data.details } : {}),
        });
        await endActiveSessionForSocket(io, socket, SessionEndReason.Reported);
      } catch (error) {
        logger.error({ err: error }, "failed to file report");
      }
    })();
  });

  socket.on("disconnect", () => {
    void (async () => {
      await removeFromAllQueues(socket.id);
      await endActiveSessionForSocket(io, socket, SessionEndReason.PeerDisconnected);
    })();
  });
}
