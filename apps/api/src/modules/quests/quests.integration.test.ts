import type { AddressInfo } from "node:net";
import { createServer, type Server as HttpServer } from "node:http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  BadgeKind,
  ChatMode,
  ClientSocketEvent,
  ParticipantKind,
  QuestCategory,
  ServerSocketEvent,
  type MatchedPayload,
  type SessionEndedPayload,
  type UsageUpdatePayload,
} from "@bhetly/types";
import { getNepalDateKey, hashForLookup } from "@bhetly/utils";
import { createSocketServer, shutdownSocketServer } from "../../socket-server.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { encodeGuestCookie, GUEST_COOKIE_NAME } from "../auth/guest-cookie.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { resetAccrualClock } from "../usage/accrual-clock.js";
import { questCacheStore } from "./quest-cache.store.js";

const SESSION_COUNT_TEMPLATE_ID = "test-quests-session-count";
const DISTINCT_PARTNERS_TEMPLATE_ID = "test-quests-distinct-partners";
const DURATION_TEMPLATE_ID = "test-quests-duration";
const STREAK_BADGE_ID = "test-quests-streak-badge";
const DURATION_TARGET_SECONDS = 30;
const HEARTBEAT_GAP_MS = 35_000;

let httpServer: HttpServer;
let io: AppSocketServer;
let baseUrl: string;
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

beforeAll(async () => {
  await prisma.questTemplate.createMany({
    data: [
      {
        id: SESSION_COUNT_TEMPLATE_ID,
        category: QuestCategory.SessionCount,
        titleKey: "test.session-count",
        descriptionKey: "test.session-count",
        targetCount: 1,
        xpReward: 30,
        coinReward: 10,
      },
      {
        id: DISTINCT_PARTNERS_TEMPLATE_ID,
        category: QuestCategory.DistinctPartners,
        titleKey: "test.distinct-partners",
        descriptionKey: "test.distinct-partners",
        targetCount: 1,
        xpReward: 25,
        coinReward: 5,
      },
      {
        id: DURATION_TEMPLATE_ID,
        category: QuestCategory.Duration,
        titleKey: "test.duration",
        descriptionKey: "test.duration",
        targetCount: DURATION_TARGET_SECONDS,
        xpReward: 40,
        coinReward: 15,
      },
    ],
  });
  await prisma.badgeDefinition.create({
    data: {
      id: STREAK_BADGE_ID,
      kind: BadgeKind.Streak,
      titleKey: "test.streak-badge",
      descriptionKey: "test.streak-badge",
      iconKey: "test.streak-badge",
      requirement: { type: "STREAK_DAYS", value: 1 },
    },
  });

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

  await prisma.badgeAward.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.badgeDefinition.deleteMany({ where: { id: STREAK_BADGE_ID } });
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.userProgress.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.questAssignment.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.questTemplate.deleteMany({
    where: {
      id: { in: [SESSION_COUNT_TEMPLATE_ID, DISTINCT_PARTNERS_TEMPLATE_ID, DURATION_TEMPLATE_ID] },
    },
  });
  await prisma.chatSession.deleteMany({ where: { participantAId: { in: createdParticipantIds } } });
  await prisma.usageLedger.deleteMany({ where: { participantId: { in: createdParticipantIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

interface TestClient {
  socket: ClientSocket;
  participantId: string;
}

async function connectAsGuest(): Promise<TestClient> {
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

async function connectAsUser(label: string): Promise<TestClient & { userId: string }> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-quests-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: "encrypted",
      nickname: label,
    },
  });
  createdUserIds.push(user.id);

  const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
  const cookie = `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`;
  const socket = ioClient(baseUrl, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie },
  });
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });

  return { socket, participantId: participant.id, userId: user.id };
}

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });
}

async function matchTwo(a: TestClient, b: TestClient): Promise<string> {
  const matchedA = waitForEvent<MatchedPayload>(a.socket, ServerSocketEvent.Matched);
  const matchedB = waitForEvent<MatchedPayload>(b.socket, ServerSocketEvent.Matched);
  a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Text });
  b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Text });
  const [payloadA] = await Promise.all([matchedA, matchedB]);
  return payloadA.sessionId;
}

describe("quest progression engine", () => {
  it("drives a full session lifecycle and awards xp, coins, and a badge to the signed-in user only", async () => {
    await questCacheStore.reset();
    resetAccrualClock();

    const userA = await connectAsUser("quest-user-a");
    const guestB = await connectAsGuest();
    const sessionId = await matchTwo(userA, guestB);

    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.now();

    const firstUsage = waitForEvent<UsageUpdatePayload>(
      userA.socket,
      ServerSocketEvent.UsageUpdate,
    );
    userA.socket.emit(ClientSocketEvent.Heartbeat, { sessionId });
    await firstUsage;

    vi.setSystemTime(t0 + HEARTBEAT_GAP_MS);

    const secondUsage = waitForEvent<UsageUpdatePayload>(
      userA.socket,
      ServerSocketEvent.UsageUpdate,
    );
    userA.socket.emit(ClientSocketEvent.Heartbeat, { sessionId });
    await secondUsage;

    await vi.waitFor(async () => {
      const durationAssignment = await prisma.questAssignment.findUniqueOrThrow({
        where: {
          userId_templateId_dateKey: {
            userId: userA.userId,
            templateId: DURATION_TEMPLATE_ID,
            dateKey: getNepalDateKey(),
          },
        },
      });
      expect(durationAssignment.completedAt).not.toBeNull();
    });

    const endedA = waitForEvent<SessionEndedPayload>(userA.socket, ServerSocketEvent.SessionEnded);
    userA.socket.emit(ClientSocketEvent.Skip, { sessionId });
    await endedA;

    await vi.waitFor(async () => {
      const progress = await prisma.userProgress.findUnique({ where: { userId: userA.userId } });
      expect(progress?.currentStreakDays).toBeGreaterThanOrEqual(1);

      const assignments = await prisma.questAssignment.findMany({
        where: { userId: userA.userId },
      });
      expect(assignments).toHaveLength(3);
      for (const assignment of assignments) {
        expect(assignment.completedAt).not.toBeNull();
      }
    });

    vi.useRealTimers();

    const finalProgress = await prisma.userProgress.findUniqueOrThrow({
      where: { userId: userA.userId },
    });
    expect(finalProgress.totalXp).toBe(30 + 25 + 40);
    expect(finalProgress.level).toBe(1);

    const wallet = await prisma.coinWallet.findUniqueOrThrow({ where: { userId: userA.userId } });
    expect(wallet.balance).toBe(10 + 5 + 15);

    const ledgerEntries = await prisma.coinLedgerEntry.findMany({
      where: { userId: userA.userId },
    });
    expect(ledgerEntries).toHaveLength(3);

    const badgeAwards = await prisma.badgeAward.findMany({ where: { userId: userA.userId } });
    expect(badgeAwards.map((award) => award.badgeDefinitionId)).toContain(STREAK_BADGE_ID);

    userA.socket.close();
    guestB.socket.close();
  });
});
