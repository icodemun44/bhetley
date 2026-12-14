import { afterAll, describe, expect, it } from "vitest";
import { ChatMode, ParticipantKind, SessionEndReason } from "@nepchat/types";
import { encryptWithKey, hashForLookup, nepalDateKeyToUtcRange } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import type { ResolvedAnalyticsRange } from "./date-range.js";
import { getAnalyticsOverview } from "./overview.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];
const createdSessionIds: string[] = [];
const createdMessageIds: string[] = [];
const createdFollowIds: string[] = [];

afterAll(async () => {
  await prisma.follow.deleteMany({ where: { id: { in: createdFollowIds } } });
  await prisma.message.deleteMany({ where: { id: { in: createdMessageIds } } });
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newGuestParticipant(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.Guest } });
  createdParticipantIds.push(participant.id);
  return participant.id;
}

async function newUserParticipant(): Promise<{ participantId: string; userId: string }> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-overview-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
    },
  });
  createdUserIds.push(user.id);
  return { participantId: participant.id, userId: user.id };
}

interface SessionOptions {
  mode?: ChatMode;
  startedAt: Date;
  connectedAt?: Date | null;
  endedAt?: Date | null;
  endReason?: SessionEndReason | null;
}

async function newSession(
  participantAId: string,
  participantBId: string,
  options: SessionOptions,
): Promise<string> {
  const session = await prisma.chatSession.create({
    data: {
      mode: options.mode ?? ChatMode.Video,
      participantAId,
      participantBId,
      startedAt: options.startedAt,
      connectedAt: options.connectedAt ?? null,
      endedAt: options.endedAt ?? null,
      endReason: options.endReason ?? null,
    },
  });
  createdSessionIds.push(session.id);
  return session.id;
}

async function newDirectMessage(
  senderParticipantId: string,
  recipientParticipantId: string,
  createdAt: Date,
): Promise<void> {
  const message = await prisma.message.create({
    data: {
      kind: "DIRECT",
      senderParticipantId,
      recipientParticipantId,
      body: "hello",
      createdAt,
    },
  });
  createdMessageIds.push(message.id);
}

async function newAcceptedFollow(
  followerUserId: string,
  followingUserId: string,
  createdAt: Date,
): Promise<void> {
  const follow = await prisma.follow.create({
    data: { followerUserId, followingUserId, status: "ACCEPTED", createdAt },
  });
  createdFollowIds.push(follow.id);
}

function rangeForDay(dateKey: string): ResolvedAnalyticsRange {
  const { start, end } = nepalDateKeyToUtcRange(dateKey);
  const durationMs = end.getTime() - start.getTime();
  return {
    start,
    end,
    previousStart: new Date(start.getTime() - durationMs),
    previousEnd: start,
    label: dateKey,
  };
}

function rangeForDays(fromKey: string, toKey: string): ResolvedAnalyticsRange {
  const start = nepalDateKeyToUtcRange(fromKey).start;
  const end = nepalDateKeyToUtcRange(toKey).end;
  const durationMs = end.getTime() - start.getTime();
  return {
    start,
    end,
    previousStart: new Date(start.getTime() - durationMs),
    previousEnd: start,
    label: `${fromKey}..${toKey}`,
  };
}

describe("getAnalyticsOverview - DAU", () => {
  it("counts one participant once even with multiple sessions", async () => {
    const day = "2026-01-10";
    const mid = nepalDateKeyToUtcRange(day).start;
    const a = await newGuestParticipant();
    const b = await newGuestParticipant();
    await newSession(a, b, { startedAt: mid, connectedAt: mid, endedAt: mid });
    await newSession(a, b, { startedAt: new Date(mid.getTime() + 60_000) });

    const overview = await getAnalyticsOverview(rangeForDay(day));
    expect(overview.dau.value).toBe(2);
    expect(overview.sessionsPerUser.totalSessions).toBe(2);
  });

  it("counts two independent pairs as four distinct participants", async () => {
    const day = "2026-01-11";
    const mid = nepalDateKeyToUtcRange(day).start;
    const a = await newGuestParticipant();
    const b = await newGuestParticipant();
    const c = await newGuestParticipant();
    const d = await newGuestParticipant();
    await newSession(a, b, { startedAt: mid });
    await newSession(c, d, { startedAt: new Date(mid.getTime() + 1000) });

    const overview = await getAnalyticsOverview(rangeForDay(day));
    expect(overview.dau.value).toBe(4);
  });

  it("does not count activity outside the requested range", async () => {
    const day = "2026-01-12";
    const outsideDay = "2026-01-13";
    const inside = nepalDateKeyToUtcRange(day).start;
    const outside = nepalDateKeyToUtcRange(outsideDay).start;
    const a = await newGuestParticipant();
    const b = await newGuestParticipant();
    await newSession(a, b, { startedAt: outside });

    const overview = await getAnalyticsOverview(rangeForDay(day));
    expect(overview.dau.value).toBe(0);
    void inside;
  });
});

describe("getAnalyticsOverview - sessions per user", () => {
  it("divides total sessions by DAU-qualifying participants", async () => {
    const day = "2026-01-14";
    const mid = nepalDateKeyToUtcRange(day).start;
    const a = await newGuestParticipant();
    const b = await newGuestParticipant();
    await newSession(a, b, { startedAt: mid });
    await newSession(a, b, { startedAt: new Date(mid.getTime() + 1000) });
    await newSession(a, b, { startedAt: new Date(mid.getTime() + 2000) });

    const overview = await getAnalyticsOverview(rangeForDay(day));
    expect(overview.sessionsPerUser.totalSessions).toBe(3);
    expect(overview.sessionsPerUser.activeUsers).toBe(2);
    expect(overview.sessionsPerUser.value).toBeCloseTo(1.5);
  });
});

describe("getAnalyticsOverview - conversation duration", () => {
  it("only includes connected sessions, excludes failed connections", async () => {
    const day = "2026-01-15";
    const mid = nepalDateKeyToUtcRange(day).start;
    const a = await newGuestParticipant();
    const b = await newGuestParticipant();

    await newSession(a, b, {
      startedAt: mid,
      connectedAt: mid,
      endedAt: new Date(mid.getTime() + 60_000),
      endReason: SessionEndReason.Skipped,
    });
    await newSession(a, b, {
      startedAt: new Date(mid.getTime() + 1000),
      connectedAt: new Date(mid.getTime() + 1000),
      endedAt: new Date(mid.getTime() + 1000 + 180_000),
      endReason: SessionEndReason.PeerDisconnected,
    });
    // Never connected - must not affect the average.
    await newSession(a, b, {
      startedAt: new Date(mid.getTime() + 2000),
      connectedAt: null,
      endedAt: new Date(mid.getTime() + 2000 + 5_000),
      endReason: SessionEndReason.ConnectionFailed,
    });

    const overview = await getAnalyticsOverview(rangeForDay(day));
    expect(overview.avgConversationDuration.sampleSize).toBe(2);
    expect(overview.avgConversationDuration.avgSeconds).toBeCloseTo(120, 0);
  });
});

describe("getAnalyticsOverview - skip rate and connection rate", () => {
  it("classifies skip vs disconnect vs never-connected correctly", async () => {
    const day = "2026-01-16";
    const mid = nepalDateKeyToUtcRange(day).start;
    const a = await newGuestParticipant();
    const b = await newGuestParticipant();

    await newSession(a, b, {
      startedAt: mid,
      connectedAt: mid,
      endedAt: mid,
      endReason: SessionEndReason.Skipped,
    });
    await newSession(a, b, {
      startedAt: new Date(mid.getTime() + 1000),
      connectedAt: new Date(mid.getTime() + 1000),
      endedAt: new Date(mid.getTime() + 1000),
      endReason: SessionEndReason.PeerDisconnected,
    });
    await newSession(a, b, {
      startedAt: new Date(mid.getTime() + 2000),
      connectedAt: null,
      endReason: SessionEndReason.ConnectionFailed,
    });

    const overview = await getAnalyticsOverview(rangeForDay(day));
    // 1 skip out of 2 connected sessions.
    expect(overview.skipRate.successfulConnections).toBe(2);
    expect(overview.skipRate.skipped).toBe(1);
    expect(overview.skipRate.rate).toBeCloseTo(0.5);
    // 2 connected out of 3 total matches.
    expect(overview.successfulConnectionRate.matchesFound).toBe(3);
    expect(overview.successfulConnectionRate.connected).toBe(2);
    expect(overview.successfulConnectionRate.rate).toBeCloseTo(2 / 3);
  });
});

describe("getAnalyticsOverview - returning users", () => {
  it("treats >=2 sessions on the same day as a daily repeat user", async () => {
    const day = "2026-01-17";
    const mid = nepalDateKeyToUtcRange(day).start;
    const a = await newGuestParticipant();
    const b = await newGuestParticipant();
    const c = await newGuestParticipant();
    // a and b: two sessions together (both repeat).
    await newSession(a, b, { startedAt: mid });
    await newSession(a, b, { startedAt: new Date(mid.getTime() + 1000) });
    // c: a single session with a - not a repeat for c, but a already qualifies via the pair above.
    await newSession(a, c, { startedAt: new Date(mid.getTime() + 2000) });

    const overview = await getAnalyticsOverview(rangeForDay(day));
    expect(overview.dau.value).toBe(3);
    expect(overview.returningUsers.returning).toBe(2); // a and b
  });

  it("treats activity on >=2 distinct days as a weekly returning user over a multi-day range", async () => {
    const dayOne = nepalDateKeyToUtcRange("2026-01-18").start;
    const dayTwo = nepalDateKeyToUtcRange("2026-01-19").start;
    const a = await newGuestParticipant();
    const b = await newGuestParticipant();
    const c = await newGuestParticipant();
    await newSession(a, b, { startedAt: dayOne });
    await newSession(a, c, { startedAt: dayTwo });

    const overview = await getAnalyticsOverview(rangeForDays("2026-01-18", "2026-01-19"));
    expect(overview.dau.value).toBe(3);
    expect(overview.returningUsers.returning).toBe(1); // only a was active on both days
  });
});

describe("getAnalyticsOverview - follows", () => {
  it("counts an accepted follow once even if requested twice", async () => {
    const day = "2026-01-20";
    const mid = nepalDateKeyToUtcRange(day).start;
    const follower = await newUserParticipant();
    const following = await newUserParticipant();
    await newAcceptedFollow(follower.userId, following.userId, mid);

    await expect(
      prisma.follow.create({
        data: {
          followerUserId: follower.userId,
          followingUserId: following.userId,
          status: "ACCEPTED",
          createdAt: mid,
        },
      }),
    ).rejects.toThrow();

    const overview = await getAnalyticsOverview(rangeForDay(day));
    expect(overview.follows.newInRange).toBe(1);
  });
});

describe("getAnalyticsOverview - DMs", () => {
  it("counts direct-message metadata without needing message content", async () => {
    const day = "2026-01-21";
    const mid = nepalDateKeyToUtcRange(day).start;
    const sender = await newGuestParticipant();
    const recipient = await newGuestParticipant();
    await newDirectMessage(sender, recipient, mid);
    await newDirectMessage(recipient, sender, new Date(mid.getTime() + 1000));

    const overview = await getAnalyticsOverview(rangeForDay(day));
    expect(overview.dmUsers.messages).toBe(2);
    expect(overview.dmUsers.activeUsers).toBe(2);
    expect(overview.dmUsers.newThreads).toBe(1);
  });
});
