import type { AddressInfo } from "node:net";
import { createServer, type Server as HttpServer } from "node:http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, describe, expect, it } from "vitest";
import {
  ChatMode,
  ClientSocketEvent,
  ServerSocketEvent,
  SessionEndReason,
  type MatchedPayload,
  type QueueStatusPayload,
  type SessionEndedPayload,
} from "@nepchat/types";
import { createSocketServer, shutdownSocketServer } from "./socket-server.js";
import type { AppSocketServer } from "./shared/socket/types.js";
import { createGuestParticipant } from "./modules/auth/guest.service.js";
import { encodeGuestCookie, GUEST_COOKIE_NAME } from "./modules/auth/guest-cookie.js";
import { prisma } from "./shared/prisma/client.js";

const createdParticipantIds: string[] = [];

async function connectAsGuest(
  baseUrl: string,
  extraHeaders: Record<string, string> = {},
): Promise<{ socket: ClientSocket; participantId: string }> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);

  const cookie = `${GUEST_COOKIE_NAME}=${encodeGuestCookie(participant.id)}`;
  const socket = ioClient(baseUrl, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie, ...extraHeaders },
  });

  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });

  return { socket, participantId: participant.id };
}

async function connectAsGuestExpectingRejection(
  baseUrl: string,
  extraHeaders: Record<string, string>,
): Promise<Error> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);

  const cookie = `${GUEST_COOKIE_NAME}=${encodeGuestCookie(participant.id)}`;
  const socket = ioClient(baseUrl, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie, ...extraHeaders },
  });

  const error = await new Promise<Error>((resolve, reject) => {
    socket.once("connect", () => reject(new Error("expected connect_error, got connect")));
    socket.once("connect_error", (err: Error) => resolve(err));
  });
  socket.close();
  return error;
}

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });
}

afterAll(async () => {
  await prisma.chatSession.deleteMany({
    where: { participantAId: { in: createdParticipantIds } },
  });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("geo-lock", () => {
  it("rejects a socket connection whose IP resolves to a country other than Nepal", async () => {
    let httpServer: HttpServer | undefined;
    let io: AppSocketServer | undefined;

    try {
      httpServer = createServer();
      io = createSocketServer(httpServer);
      await new Promise<void>((resolve) => httpServer?.listen(0, resolve));
      const { port } = httpServer.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${port}`;

      const error = await connectAsGuestExpectingRejection(baseUrl, { "cf-ipcountry": "US" });
      expect(error.message).toBe("REGION_BLOCKED");
    } finally {
      io?.close();
      await new Promise<void>((resolve) =>
        httpServer ? httpServer.close(() => resolve()) : resolve(),
      );
    }
  });

  it("allows a socket connection whose IP resolves to Nepal", async () => {
    let httpServer: HttpServer | undefined;
    let io: AppSocketServer | undefined;

    try {
      httpServer = createServer();
      io = createSocketServer(httpServer);
      await new Promise<void>((resolve) => httpServer?.listen(0, resolve));
      const { port } = httpServer.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${port}`;

      const { socket } = await connectAsGuest(baseUrl, { "cf-ipcountry": "NP" });
      expect(socket.connected).toBe(true);
      socket.close();
    } finally {
      io?.close();
      await new Promise<void>((resolve) =>
        httpServer ? httpServer.close(() => resolve()) : resolve(),
      );
    }
  });
});

describe("graceful shutdown", () => {
  it("ends active sessions and clears queued sockets when the server drains", async () => {
    let httpServer: HttpServer | undefined;
    let io: AppSocketServer | undefined;

    try {
      httpServer = createServer();
      io = createSocketServer(httpServer);
      await new Promise<void>((resolve) => httpServer?.listen(0, resolve));
      const { port } = httpServer.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${port}`;

      const a = await connectAsGuest(baseUrl);
      const b = await connectAsGuest(baseUrl);
      const c = await connectAsGuest(baseUrl);

      const matchedA = waitForEvent<MatchedPayload>(a.socket, ServerSocketEvent.Matched);
      const matchedB = waitForEvent<MatchedPayload>(b.socket, ServerSocketEvent.Matched);
      a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
      b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
      const [payloadA] = await Promise.all([matchedA, matchedB]);
      const sessionId = payloadA.sessionId;

      const cQueueStatus = waitForEvent<QueueStatusPayload>(
        c.socket,
        ServerSocketEvent.QueueStatus,
      );
      c.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Text });
      await cQueueStatus;

      const endedA = waitForEvent<SessionEndedPayload>(a.socket, ServerSocketEvent.SessionEnded);
      const endedB = waitForEvent<SessionEndedPayload>(b.socket, ServerSocketEvent.SessionEnded);
      const cCleared = waitForEvent<QueueStatusPayload>(c.socket, ServerSocketEvent.QueueStatus);

      await shutdownSocketServer(io);

      const [endA, endB, cStatus] = await Promise.all([endedA, endedB, cCleared]);
      expect(endA.sessionId).toBe(sessionId);
      expect(endA.reason).toBe(SessionEndReason.ServerShutdown);
      expect(endB.reason).toBe(SessionEndReason.ServerShutdown);
      expect(cStatus.queued).toBe(false);

      const dbSession = await prisma.chatSession.findUniqueOrThrow({ where: { id: sessionId } });
      expect(dbSession.endReason).toBe(SessionEndReason.ServerShutdown);

      a.socket.close();
      b.socket.close();
      c.socket.close();
    } finally {
      io?.close();
      await new Promise<void>((resolve) =>
        httpServer ? httpServer.close(() => resolve()) : resolve(),
      );
    }
  });
});
