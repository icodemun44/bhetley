import type { AddressInfo } from "node:net";
import { createServer, type Server as HttpServer } from "node:http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ChatMode,
  ClientSocketEvent,
  ServerSocketEvent,
  type MatchedPayload,
} from "@nepchat/types";
import { createSocketServer, shutdownSocketServer } from "../../socket-server.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { encodeGuestCookie, GUEST_COOKIE_NAME } from "../auth/guest-cookie.js";
import { prisma } from "../../shared/prisma/client.js";

let httpServer: HttpServer;
let io: AppSocketServer;
let baseUrl: string;
const createdParticipantIds: string[] = [];

beforeAll(async () => {
  httpServer = createServer();
  io = createSocketServer(httpServer);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const { port } = httpServer.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await shutdownSocketServer(io);
  io.close();
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));

  await prisma.chatSession.deleteMany({ where: { participantAId: { in: createdParticipantIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

interface GuestClient {
  socket: ClientSocket;
  participantId: string;
}

async function connectAsGuest(): Promise<GuestClient> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);

  const cookie = `${GUEST_COOKIE_NAME}=${encodeGuestCookie(participant.id)}`;
  const socket = ioClient(baseUrl, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie },
  });

  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });

  return { socket, participantId: participant.id };
}

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });
}

async function matchTwo(a: GuestClient, b: GuestClient, mode: ChatMode): Promise<string> {
  const matchedA = waitForEvent<MatchedPayload>(a.socket, ServerSocketEvent.Matched);
  const matchedB = waitForEvent<MatchedPayload>(b.socket, ServerSocketEvent.Matched);
  a.socket.emit(ClientSocketEvent.JoinQueue, { mode });
  b.socket.emit(ClientSocketEvent.JoinQueue, { mode });
  const [payloadA] = await Promise.all([matchedA, matchedB]);
  return payloadA.sessionId;
}

async function waitUntil(check: () => Promise<boolean>, timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("condition not met within timeout");
}

describe("webrtc:connected", () => {
  it("marks the chat session connected", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();
    const sessionId = await matchTwo(a, b, ChatMode.Video);

    a.socket.emit(ClientSocketEvent.WebrtcConnected, { sessionId });

    await waitUntil(async () => {
      const session = await prisma.chatSession.findUniqueOrThrow({ where: { id: sessionId } });
      return session.connectedAt !== null;
    });

    a.socket.close();
    b.socket.close();
  });

  it("is idempotent and ignores a mismatched session id", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();
    const sessionId = await matchTwo(a, b, ChatMode.Video);

    a.socket.emit(ClientSocketEvent.WebrtcConnected, { sessionId: "not-the-active-session" });
    await new Promise((resolve) => setTimeout(resolve, 100));
    const untouched = await prisma.chatSession.findUniqueOrThrow({ where: { id: sessionId } });
    expect(untouched.connectedAt).toBeNull();

    a.socket.emit(ClientSocketEvent.WebrtcConnected, { sessionId });
    await waitUntil(async () => {
      const session = await prisma.chatSession.findUniqueOrThrow({ where: { id: sessionId } });
      return session.connectedAt !== null;
    });
    const firstConnectedAt = (
      await prisma.chatSession.findUniqueOrThrow({ where: { id: sessionId } })
    ).connectedAt;

    b.socket.emit(ClientSocketEvent.WebrtcConnected, { sessionId });
    await new Promise((resolve) => setTimeout(resolve, 100));
    const afterSecondEmit = await prisma.chatSession.findUniqueOrThrow({
      where: { id: sessionId },
    });
    expect(afterSecondEmit.connectedAt?.getTime()).toBe(firstConnectedAt?.getTime());

    a.socket.close();
    b.socket.close();
  });
});
