import type { AddressInfo } from "node:net";
import { createServer, type Server as HttpServer } from "node:http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  ChatMode,
  ClientSocketEvent,
  ServerSocketEvent,
  SessionEndReason,
  type MatchedPayload,
  type SessionEndedPayload,
  type TimeExpiredPayload,
  type UsageUpdatePayload,
} from "@nepchat/types";
import { createSocketServer, shutdownSocketServer } from "../../socket-server.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { encodeGuestCookie, GUEST_COOKIE_NAME } from "../auth/guest-cookie.js";
import { resetAccrualClock } from "./accrual-clock.js";
import { updateFreeDailySeconds } from "./platform-config.service.js";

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

afterEach(async () => {
  vi.useRealTimers();
  resetAccrualClock();
  await updateFreeDailySeconds(env.FREE_DAILY_SECONDS);
});

afterAll(async () => {
  await shutdownSocketServer(io);
  io.close();
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));

  await prisma.chatSession.deleteMany({ where: { participantAId: { in: createdParticipantIds } } });
  await prisma.usageLedger.deleteMany({ where: { participantId: { in: createdParticipantIds } } });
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
  return connectWithParticipant(participant.id);
}

async function connectWithParticipant(participantId: string): Promise<GuestClient> {
  const cookie = `${GUEST_COOKIE_NAME}=${encodeGuestCookie(participantId)}`;
  const socket = ioClient(baseUrl, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie },
  });

  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });

  return { socket, participantId };
}

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });
}

async function matchTwo(a: GuestClient, b: GuestClient): Promise<string> {
  const matchedA = waitForEvent<MatchedPayload>(a.socket, ServerSocketEvent.Matched);
  const matchedB = waitForEvent<MatchedPayload>(b.socket, ServerSocketEvent.Matched);
  a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
  b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
  const [payloadA] = await Promise.all([matchedA, matchedB]);
  return payloadA.sessionId;
}

describe("server-authoritative usage limit", () => {
  it("drives heartbeats past the cap and asserts a server-forced disconnect", async () => {
    await updateFreeDailySeconds(2);

    const a = await connectAsGuest();
    const b = await connectAsGuest();
    const sessionId = await matchTwo(a, b);

    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();

    const firstUsage = waitForEvent<UsageUpdatePayload>(a.socket, ServerSocketEvent.UsageUpdate);
    a.socket.emit(ClientSocketEvent.Heartbeat, { sessionId });
    const first = await firstUsage;
    expect(first.secondsUsedToday).toBe(0);
    expect(first.remainingSeconds).toBe(2);

    vi.setSystemTime(t0 + 1_000);
    const secondUsage = waitForEvent<UsageUpdatePayload>(a.socket, ServerSocketEvent.UsageUpdate);
    a.socket.emit(ClientSocketEvent.Heartbeat, { sessionId });
    const second = await secondUsage;
    expect(second.secondsUsedToday).toBe(1);
    expect(second.remainingSeconds).toBe(1);

    vi.setSystemTime(t0 + 2_500);
    const timeExpiredA = waitForEvent<TimeExpiredPayload>(a.socket, ServerSocketEvent.TimeExpired);
    const endedA = waitForEvent<SessionEndedPayload>(a.socket, ServerSocketEvent.SessionEnded);
    const endedB = waitForEvent<SessionEndedPayload>(b.socket, ServerSocketEvent.SessionEnded);
    a.socket.emit(ClientSocketEvent.Heartbeat, { sessionId });

    const [expired, endA, endB] = await Promise.all([timeExpiredA, endedA, endedB]);
    expect(expired.sessionId).toBe(sessionId);
    expect(endA.reason).toBe(SessionEndReason.TimeLimitReached);
    expect(endB.reason).toBe(SessionEndReason.TimeLimitReached);

    vi.useRealTimers();
    const dbSession = await prisma.chatSession.findUniqueOrThrow({ where: { id: sessionId } });
    expect(dbSession.endReason).toBe(SessionEndReason.TimeLimitReached);
    expect(dbSession.endedAt).not.toBeNull();

    a.socket.close();
    b.socket.close();
  });

  it("a second tab cannot earn extra time: two concurrent calls for one participant only accrue the real wall-clock gap once", async () => {
    await updateFreeDailySeconds(1_000);

    const participant = await createGuestParticipant("127.0.0.1");
    createdParticipantIds.push(participant.id);

    const tabA = await connectWithParticipant(participant.id);
    const partnerX = await connectAsGuest();
    const sessionA = await matchTwo(tabA, partnerX);

    const tabB = await connectWithParticipant(participant.id);
    const partnerY = await connectAsGuest();
    const sessionB = await matchTwo(tabB, partnerY);

    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();

    const baselineA = waitForEvent<UsageUpdatePayload>(tabA.socket, ServerSocketEvent.UsageUpdate);
    tabA.socket.emit(ClientSocketEvent.Heartbeat, { sessionId: sessionA });
    await baselineA;

    const baselineB = waitForEvent<UsageUpdatePayload>(tabB.socket, ServerSocketEvent.UsageUpdate);
    tabB.socket.emit(ClientSocketEvent.Heartbeat, { sessionId: sessionB });
    await baselineB;

    vi.setSystemTime(t0 + 5_000);

    const afterA = waitForEvent<UsageUpdatePayload>(tabA.socket, ServerSocketEvent.UsageUpdate);
    tabA.socket.emit(ClientSocketEvent.Heartbeat, { sessionId: sessionA });
    const usageAfterA = await afterA;
    expect(usageAfterA.secondsUsedToday).toBe(5);

    const afterB = waitForEvent<UsageUpdatePayload>(tabB.socket, ServerSocketEvent.UsageUpdate);
    tabB.socket.emit(ClientSocketEvent.Heartbeat, { sessionId: sessionB });
    const usageAfterB = await afterB;

    expect(usageAfterB.secondsUsedToday).toBe(5);

    vi.useRealTimers();
    tabA.socket.close();
    tabB.socket.close();
    partnerX.socket.close();
    partnerY.socket.close();
  });
});
