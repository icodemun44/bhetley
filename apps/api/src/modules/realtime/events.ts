import {
  ClientSocketEvent,
  ServerSocketEvent,
  SessionEndReason,
  SocketErrorCode,
} from "@nepchat/types";
import type { AppSocket, AppSocketServer } from "../../shared/socket/types.js";
import { markChatSessionConnected } from "../chat-session/service.js";
import { endActiveSessionForSocket } from "../matching/events.js";
import { getActivePair } from "../matching/registry.js";
import { signalingLimiter } from "./rate-limits.js";
import {
  webrtcAnswerSchema,
  webrtcConnectedSchema,
  webrtcFailedSchema,
  webrtcIceCandidateSchema,
  webrtcOfferSchema,
} from "./schemas.js";

async function partnerSocketIdFor(socket: AppSocket, sessionId: string): Promise<string | null> {
  const pair = await getActivePair(socket.id);
  if (!pair || pair.sessionId !== sessionId) return null;
  return pair.socketIdA === socket.id ? pair.socketIdB : pair.socketIdA;
}

export function registerRealtimeHandlers(io: AppSocketServer, socket: AppSocket): void {
  socket.on(ClientSocketEvent.WebrtcOffer, (payload) => {
    void (async () => {
      if (!(await signalingLimiter.consume(socket.data.actor.participantId)).allowed) return;
      const parsed = webrtcOfferSchema.safeParse(payload);
      if (!parsed.success) return;

      const partnerSocketId = await partnerSocketIdFor(socket, parsed.data.sessionId);
      if (!partnerSocketId) {
        socket.emit(ServerSocketEvent.ErrorEvent, {
          code: SocketErrorCode.NoActiveSession,
          message: "No active call for this session",
        });
        return;
      }
      io.to(partnerSocketId).emit(ServerSocketEvent.WebrtcOffer, parsed.data);
    })();
  });

  socket.on(ClientSocketEvent.WebrtcAnswer, (payload) => {
    void (async () => {
      if (!(await signalingLimiter.consume(socket.data.actor.participantId)).allowed) return;
      const parsed = webrtcAnswerSchema.safeParse(payload);
      if (!parsed.success) return;

      const partnerSocketId = await partnerSocketIdFor(socket, parsed.data.sessionId);
      if (!partnerSocketId) {
        socket.emit(ServerSocketEvent.ErrorEvent, {
          code: SocketErrorCode.NoActiveSession,
          message: "No active call for this session",
        });
        return;
      }
      io.to(partnerSocketId).emit(ServerSocketEvent.WebrtcAnswer, parsed.data);
    })();
  });

  socket.on(ClientSocketEvent.WebrtcIceCandidate, (payload) => {
    void (async () => {
      if (!(await signalingLimiter.consume(socket.data.actor.participantId)).allowed) return;
      const parsed = webrtcIceCandidateSchema.safeParse(payload);
      if (!parsed.success) return;

      const partnerSocketId = await partnerSocketIdFor(socket, parsed.data.sessionId);
      if (!partnerSocketId) return;
      io.to(partnerSocketId).emit(ServerSocketEvent.WebrtcIceCandidate, parsed.data);
    })();
  });

  socket.on(ClientSocketEvent.WebrtcFailed, (payload) => {
    void (async () => {
      if (!(await signalingLimiter.consume(socket.data.actor.participantId)).allowed) return;
      const parsed = webrtcFailedSchema.safeParse(payload);
      if (!parsed.success) return;

      const pair = await getActivePair(socket.id);
      if (!pair || pair.sessionId !== parsed.data.sessionId) return;

      await endActiveSessionForSocket(io, socket, SessionEndReason.ConnectionFailed);
    })();
  });

  socket.on(ClientSocketEvent.WebrtcConnected, (payload) => {
    void (async () => {
      if (!(await signalingLimiter.consume(socket.data.actor.participantId)).allowed) return;
      const parsed = webrtcConnectedSchema.safeParse(payload);
      if (!parsed.success) return;

      const pair = await getActivePair(socket.id);
      if (!pair || pair.sessionId !== parsed.data.sessionId) return;

      await markChatSessionConnected(pair.sessionId);
    })();
  });
}
