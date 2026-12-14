import type { AddressInfo } from "node:net";
import { createServer, type Server as HttpServer } from "node:http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ChatMode,
  ClientSocketEvent,
  ServerSocketEvent,
  type MatchedPayload,
  type MessageReceivedPayload,
  type SocketErrorPayload,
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

  await prisma.message.deleteMany({
    where: { senderParticipantId: { in: createdParticipantIds } },
  });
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

describe("real-time text chat", () => {
  it("relays a message to the partner and persists it", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();
    const sessionId = await matchTwo(a, b, ChatMode.Text);

    const received = waitForEvent<MessageReceivedPayload>(
      b.socket,
      ServerSocketEvent.MessageReceived,
    );
    a.socket.emit(ClientSocketEvent.SendMessage, { sessionId, body: "hello from a" });
    const payload = await received;

    expect(payload.sessionId).toBe(sessionId);
    expect(payload.body).toBe("hello from a");

    const stored = await prisma.message.findFirst({ where: { chatSessionId: sessionId } });
    expect(stored?.body).toBe("hello from a");
    expect(stored?.senderParticipantId).toBe(a.participantId);

    a.socket.close();
    b.socket.close();
  });

  it("relays a message alongside a video-mode session", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();
    const sessionId = await matchTwo(a, b, ChatMode.Video);

    const received = waitForEvent<MessageReceivedPayload>(
      b.socket,
      ServerSocketEvent.MessageReceived,
    );
    a.socket.emit(ClientSocketEvent.SendMessage, { sessionId, body: "hello during the call" });
    const payload = await received;

    expect(payload.sessionId).toBe(sessionId);
    expect(payload.body).toBe("hello during the call");

    const stored = await prisma.message.findFirst({ where: { chatSessionId: sessionId } });
    expect(stored?.body).toBe("hello during the call");

    a.socket.close();
    b.socket.close();
  });

  it("rejects a message sent outside of any active session", async () => {
    const a = await connectAsGuest();

    const error = waitForEvent<SocketErrorPayload>(a.socket, ServerSocketEvent.ErrorEvent);
    a.socket.emit(ClientSocketEvent.SendMessage, {
      sessionId: "nonexistent-session",
      body: "should not be allowed",
    });
    const payload = await error;

    expect(payload.code).toBe("NO_ACTIVE_SESSION");

    a.socket.close();
  });
});
