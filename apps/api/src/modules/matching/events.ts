import {
  type ChatMode,
  ClientSocketEvent,
  ServerSocketEvent,
  SessionEndReason,
  SocketErrorCode,
} from "@nepchat/types";
import type { AppSocket, AppSocketServer } from "../../shared/socket/types.js";
import { logger } from "../../shared/logger.js";
import { endChatSession } from "../chat-session/service.js";
import { clearExpectationsForSession } from "../moderation/sampling-tracker.js";
import { fileReport } from "../safety/report.service.js";
import { reportSchema } from "../safety/schemas.js";
import {
  dequeueBySocketId,
  enqueue,
  findQueueEntry,
  positionInQueue,
  removeFromAllQueues,
} from "./queue.js";
import { triggerPairingTick } from "./pairing.js";
import { queueActionLimiter, reportLimiter } from "./rate-limits.js";
import { clearPair, getActivePair } from "./registry.js";
import { joinQueueSchema, skipSchema } from "./schemas.js";

function emitQueueStatus(socket: AppSocket, mode: ChatMode): void {
  socket.emit(ServerSocketEvent.QueueStatus, {
    queued: findQueueEntry(socket.id) !== null,
    position: positionInQueue(mode, socket.id),
  });
}

export async function endActiveSessionForSocket(
  io: AppSocketServer,
  socket: AppSocket,
  reason: SessionEndReason,
): Promise<void> {
  const pair = clearPair(socket.id);
  if (!pair) return;

  clearExpectationsForSession(pair.sessionId);
  await endChatSession(pair.sessionId, reason);

  const partnerSocketId = pair.socketIdA === socket.id ? pair.socketIdB : pair.socketIdA;
  const partnerSocket = io.sockets.sockets.get(partnerSocketId);

  const payload = { sessionId: pair.sessionId, reason };
  socket.emit(ServerSocketEvent.SessionEnded, payload);
  partnerSocket?.emit(ServerSocketEvent.SessionEnded, payload);
}

export function registerMatchingHandlers(io: AppSocketServer, socket: AppSocket): void {
  socket.on(ClientSocketEvent.JoinQueue, (payload) => {
    const participantId = socket.data.actor.participantId;

    if (!queueActionLimiter.consume(participantId).allowed) {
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
    if (getActivePair(socket.id)) {
      logger.info({ participantId }, "join queue ignored: already in an active pair");
      return;
    }
    if (findQueueEntry(socket.id)) {
      logger.info({ participantId }, "join queue ignored: already queued");
      return;
    }

    enqueue({
      socketId: socket.id,
      participantId,
      mode: parsed.data.mode,
      joinedAt: Date.now(),
      interests: parsed.data.interests ?? [],
      city: parsed.data.city ?? null,
    });
    logger.info({ participantId, mode: parsed.data.mode }, "joined matching queue");
    emitQueueStatus(socket, parsed.data.mode);
    void triggerPairingTick(io);
  });

  socket.on(ClientSocketEvent.LeaveQueue, () => {
    const entry = findQueueEntry(socket.id);
    if (!entry) return;
    dequeueBySocketId(entry.mode, socket.id);
    socket.emit(ServerSocketEvent.QueueStatus, { queued: false, position: null });
  });

  socket.on(ClientSocketEvent.Skip, (payload) => {
    if (!queueActionLimiter.consume(socket.data.actor.participantId).allowed) return;

    const parsed = skipSchema.safeParse(payload);
    if (!parsed.success) return;

    const pair = getActivePair(socket.id);
    if (!pair || pair.sessionId !== parsed.data.sessionId) {
      socket.emit(ServerSocketEvent.ErrorEvent, {
        code: SocketErrorCode.NoActiveSession,
        message: "No active call to skip",
      });
      return;
    }
    void endActiveSessionForSocket(io, socket, SessionEndReason.Skipped);
  });

  socket.on(ClientSocketEvent.Report, (payload) => {
    if (!reportLimiter.consume(socket.data.actor.participantId).allowed) {
      socket.emit(ServerSocketEvent.ErrorEvent, {
        code: SocketErrorCode.RateLimited,
        message: "Too many reports. Try again later",
      });
      return;
    }

    const parsed = reportSchema.safeParse(payload);
    if (!parsed.success) return;

    const pair = getActivePair(socket.id);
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

    void (async () => {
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
    removeFromAllQueues(socket.id);
    void endActiveSessionForSocket(io, socket, SessionEndReason.PeerDisconnected);
  });
}
