import type { AddressInfo } from "node:net";
import { createServer, type Server as HttpServer } from "node:http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ChatMode,
  ClientSocketEvent,
  ServerSocketEvent,
  SessionEndReason,
  type MatchedPayload,
  type SessionEndedPayload,
} from "@nepchat/types";
import { createSocketServer, shutdownSocketServer } from "../../socket-server.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { encodeGuestCookie, GUEST_COOKIE_NAME } from "../auth/guest-cookie.js";
import { prisma } from "../../shared/prisma/client.js";
import { mockFlaggedFrameBytes } from "./frame-classifier.js";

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

  await prisma.moderationEvent.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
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

async function matchTwo(
  a: GuestClient,
  b: GuestClient,
  mode: ChatMode,
): Promise<{ sessionId: string; matchedA: MatchedPayload; matchedB: MatchedPayload }> {
  const matchedAPromise = waitForEvent<MatchedPayload>(a.socket, ServerSocketEvent.Matched);
  const matchedBPromise = waitForEvent<MatchedPayload>(b.socket, ServerSocketEvent.Matched);
  a.socket.emit(ClientSocketEvent.JoinQueue, { mode });
  b.socket.emit(ClientSocketEvent.JoinQueue, { mode });
  const [matchedA, matchedB] = await Promise.all([matchedAPromise, matchedBPromise]);
  return { sessionId: matchedA.sessionId, matchedA, matchedB };
}

describe("moderation auto-disconnect pipeline", () => {
  it("ends the session and records a ModerationEvent when a sampled frame is flagged", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();
    const { sessionId } = await matchTwo(a, b, ChatMode.Video);

    const endedA = waitForEvent<SessionEndedPayload>(a.socket, ServerSocketEvent.SessionEnded);
    const endedB = waitForEvent<SessionEndedPayload>(b.socket, ServerSocketEvent.SessionEnded);

    a.socket.emit(ClientSocketEvent.FrameSample, {
      sessionId,
      imageBase64: mockFlaggedFrameBytes().toString("base64"),
    });

    const [payloadA, payloadB] = await Promise.all([endedA, endedB]);
    expect(payloadA.reason).toBe(SessionEndReason.ModerationBlocked);
    expect(payloadB.reason).toBe(SessionEndReason.ModerationBlocked);

    const events = await prisma.moderationEvent.findMany({
      where: { chatSessionId: sessionId, type: "FRAME_FLAGGED" },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.participantId).toBe(b.participantId);

    a.socket.close();
    b.socket.close();
  });

  it("does not end the session for an unflagged frame sample", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();
    const { sessionId } = await matchTwo(a, b, ChatMode.Video);

    a.socket.emit(ClientSocketEvent.FrameSample, {
      sessionId,
      imageBase64: Buffer.from("ordinary-frame-bytes").toString("base64"),
    });

    await new Promise((resolve) => setTimeout(resolve, 200));

    const session = await prisma.chatSession.findUniqueOrThrow({ where: { id: sessionId } });
    expect(session.endedAt).toBeNull();

    a.socket.close();
    b.socket.close();
  });

  it("ends the session and records a ModerationEvent for a flagged text message", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();
    const { sessionId } = await matchTwo(a, b, ChatMode.Text);

    const endedA = waitForEvent<SessionEndedPayload>(a.socket, ServerSocketEvent.SessionEnded);
    const endedB = waitForEvent<SessionEndedPayload>(b.socket, ServerSocketEvent.SessionEnded);

    a.socket.emit(ClientSocketEvent.SendMessage, { sessionId, body: "kill yourself" });

    const [payloadA, payloadB] = await Promise.all([endedA, endedB]);
    expect(payloadA.reason).toBe(SessionEndReason.ModerationBlocked);
    expect(payloadB.reason).toBe(SessionEndReason.ModerationBlocked);

    const events = await prisma.moderationEvent.findMany({
      where: { chatSessionId: sessionId, type: "TEXT_FLAGGED" },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.participantId).toBe(a.participantId);

    const stored = await prisma.message.findFirst({ where: { chatSessionId: sessionId } });
    expect(stored).toBeNull();

    a.socket.close();
    b.socket.close();
  });
});
