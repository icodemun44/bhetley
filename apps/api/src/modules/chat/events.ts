import {
  ChatMode,
  ClientSocketEvent,
  ModerationEventType,
  ServerSocketEvent,
  SessionEndReason,
  SocketErrorCode,
} from "@nepchat/types";
import type { AppSocket, AppSocketServer } from "../../shared/socket/types.js";
import { logger } from "../../shared/logger.js";
import { endActiveSessionForSocket } from "../matching/events.js";
import { getActivePair } from "../matching/registry.js";
import { moderateText } from "../moderation/text-classifier.js";
import { writeModerationEvent } from "../moderation/moderation-event.service.js";
import { createSessionMessage } from "./message.service.js";
import { sessionMessageLimiter } from "./rate-limits.js";
import { sendMessageSchema } from "./schemas.js";

export function registerChatHandlers(io: AppSocketServer, socket: AppSocket): void {
  socket.on(ClientSocketEvent.SendMessage, (payload) => {
    if (!sessionMessageLimiter.consume(socket.data.actor.participantId).allowed) return;

    const parsed = sendMessageSchema.safeParse(payload);
    if (!parsed.success) return;

    const pair = getActivePair(socket.id);
    if (!pair || pair.sessionId !== parsed.data.sessionId || pair.mode !== ChatMode.Text) {
      socket.emit(ServerSocketEvent.ErrorEvent, {
        code: SocketErrorCode.NoActiveSession,
        message: "No active text chat for this session",
      });
      return;
    }

    const partnerSocketId = pair.socketIdA === socket.id ? pair.socketIdB : pair.socketIdA;
    const partnerSocket = io.sockets.sockets.get(partnerSocketId);
    if (!partnerSocket) return;

    const moderation = moderateText(parsed.data.body);
    if (moderation.flagged) {
      void (async () => {
        try {
          await writeModerationEvent({
            participantId: socket.data.actor.participantId,
            type: ModerationEventType.TextFlagged,
            chatSessionId: pair.sessionId,
            ...(moderation.matchedTerm ? { detail: moderation.matchedTerm } : {}),
          });
          await endActiveSessionForSocket(io, socket, SessionEndReason.ModerationBlocked);
        } catch (error) {
          logger.error({ err: error }, "failed to record flagged message");
        }
      })();
      return;
    }

    void (async () => {
      try {
        const message = await createSessionMessage(
          pair.sessionId,
          socket.data.actor.participantId,
          parsed.data.body,
        );
        partnerSocket.emit(ServerSocketEvent.MessageReceived, {
          sessionId: pair.sessionId,
          body: message.body,
          sentAt: message.createdAt.toISOString(),
        });
      } catch (error) {
        logger.error({ err: error }, "failed to persist session message");
      }
    })();
  });
}
