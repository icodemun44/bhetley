import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { ServerSocketEvent, SessionEndReason } from "@nepchat/types";
import { env } from "./shared/config/env.js";
import { logger } from "./shared/logger.js";
import { resolveSocketActor } from "./shared/socket/auth.js";
import { resolveRequestCountryCode } from "./shared/geo/resolve-country.js";
import type { AppSocket, AppSocketServer } from "./shared/socket/types.js";
import { endChatSession } from "./modules/chat-session/service.js";
import { registerMatchingHandlers } from "./modules/matching/events.js";
import { startPairingLoop, stopPairingLoop } from "./modules/matching/pairing.js";
import { ALL_CHAT_MODES, clearMode } from "./modules/matching/queue.js";
import { allActivePairs, clearPair } from "./modules/matching/registry.js";
import { getIceServers } from "./modules/realtime/ice-config.js";
import { registerRealtimeHandlers } from "./modules/realtime/events.js";
import { registerUsageHandlers } from "./modules/usage/events.js";
import { registerChatHandlers } from "./modules/chat/events.js";
import { registerModerationHandlers } from "./modules/moderation/events.js";
import {
  startSamplingSweepLoop,
  stopSamplingSweepLoop,
} from "./modules/moderation/sampling-tracker.js";

const NEPAL_COUNTRY_CODE = "NP";

export function createSocketServer(httpServer: HttpServer): AppSocketServer {
  const io: AppSocketServer = new Server(httpServer, {
    cors: { origin: env.ALLOWED_ORIGINS, credentials: true },
  });

  io.use((socket, next) => {
    resolveSocketActor(socket.handshake.headers.cookie)
      .then((actor) => {
        if (!actor) {
          logger.warn(
            { hasCookieHeader: Boolean(socket.handshake.headers.cookie) },
            "socket rejected: unauthenticated",
          );
          next(new Error("UNAUTHENTICATED"));
          return;
        }

        const countryCode = resolveRequestCountryCode(socket.handshake.headers);
        if (countryCode !== null && countryCode !== NEPAL_COUNTRY_CODE) {
          logger.warn(
            { participantId: actor.participantId, countryCode },
            "socket rejected: region blocked",
          );
          next(new Error("REGION_BLOCKED"));
          return;
        }

        socket.data.actor = actor;
        next();
      })
      .catch((error: unknown) => {
        logger.error({ err: error }, "socket auth middleware failed");
        next(error instanceof Error ? error : new Error("UNAUTHENTICATED"));
      });
  });

  io.on("connection", (socket: AppSocket) => {
    logger.info({ participantId: socket.data.actor.participantId }, "socket connected");

    getIceServers(socket.data.actor.participantId)
      .then((payload) => socket.emit(ServerSocketEvent.IceServers, payload))
      .catch((error: unknown) => {
        logger.error({ err: error }, "failed to resolve ICE servers for socket connection");
      });

    registerMatchingHandlers(io, socket);
    registerRealtimeHandlers(io, socket);
    registerUsageHandlers(io, socket);
    registerChatHandlers(io, socket);
    registerModerationHandlers(io, socket);

    socket.on("disconnect", (reason) => {
      logger.info(
        { participantId: socket.data.actor.participantId, reason },
        "socket disconnected",
      );
    });
  });

  startPairingLoop(io);
  startSamplingSweepLoop();

  return io;
}

export async function shutdownSocketServer(io: AppSocketServer): Promise<void> {
  stopPairingLoop();
  stopSamplingSweepLoop();

  for (const mode of ALL_CHAT_MODES) {
    for (const entry of clearMode(mode)) {
      io.sockets.sockets.get(entry.socketId)?.emit(ServerSocketEvent.QueueStatus, {
        queued: false,
        position: null,
      });
    }
  }

  const pairs = allActivePairs();
  for (const pair of pairs) {
    clearPair(pair.socketIdA);
    await endChatSession(pair.sessionId, SessionEndReason.ServerShutdown);

    const payload = { sessionId: pair.sessionId, reason: SessionEndReason.ServerShutdown };
    io.sockets.sockets.get(pair.socketIdA)?.emit(ServerSocketEvent.SessionEnded, payload);
    io.sockets.sockets.get(pair.socketIdB)?.emit(ServerSocketEvent.SessionEnded, payload);
  }

  logger.info({ endedSessions: pairs.length }, "socket server drained for shutdown");
}
