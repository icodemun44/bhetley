import { afterAll, describe, expect, it } from "vitest";
import {
  ChatMode,
  ParticipantKind,
  ReportReason,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import {
  createDirectMessage,
  createSessionMessage,
  listDirectMessages,
  listSessionHistory,
  listSessionMessages,
  purgeExpiredSessionMessages,
} from "./message.service.js";

const createdParticipantIds: string[] = [];
const createdSessionIds: string[] = [];
const createdUserIds: string[] = [];

async function newParticipant(): Promise<string> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);
  return participant.id;
}

async function newPremiumParticipant(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977${Math.floor(9_600_000_000 + Math.random() * 99_999_999)}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
    },
  });
  createdUserIds.push(user.id);

  await prisma.subscription.create({
    data: {
      userId: user.id,
      plan: SubscriptionPlan.PremiumMonthly,
      status: SubscriptionStatus.Active,
      currentPeriodEnd: new Date("2099-01-01T00:00:00Z"),
    },
  });

  return participant.id;
}

interface UserFixture {
  participantId: string;
  userId: string;
}

async function newUserFixture(options: {
  premium?: boolean;
  hideFromMatchHistory?: boolean;
  nickname?: string;
}): Promise<UserFixture> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977${Math.floor(9_600_000_000 + Math.random() * 99_999_999)}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
      hideFromMatchHistory: options.hideFromMatchHistory ?? false,
      ...(options.nickname ? { nickname: options.nickname } : {}),
    },
  });
  createdUserIds.push(user.id);

  if (options.premium) {
    await prisma.subscription.create({
      data: {
        userId: user.id,
        plan: SubscriptionPlan.PremiumMonthly,
        status: SubscriptionStatus.Active,
        currentPeriodEnd: new Date("2099-01-01T00:00:00Z"),
      },
    });
  }

  return { participantId: participant.id, userId: user.id };
}

async function newChatSession(participantAId: string, participantBId: string): Promise<string> {
  const session = await prisma.chatSession.create({
    data: { mode: ChatMode.Text, participantAId, participantBId },
  });
  createdSessionIds.push(session.id);
  return session.id;
}

afterAll(async () => {
  await prisma.report.deleteMany({ where: { chatSessionId: { in: createdSessionIds } } });
  await prisma.message.deleteMany({
    where: {
      OR: [
        { chatSessionId: { in: createdSessionIds } },
        { senderParticipantId: { in: createdParticipantIds } },
      ],
    },
  });
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("session messages", () => {
  it("persists a message tied to a chat session", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const sessionId = await newChatSession(a, b);

    const message = await createSessionMessage(sessionId, a, "hello there");

    expect(message.chatSessionId).toBe(sessionId);
    expect(message.senderParticipantId).toBe(a);
    expect(message.body).toBe("hello there");
  });
});

describe("direct messages", () => {
  it("lists messages between two participants regardless of who sent which", async () => {
    const a = await newParticipant();
    const b = await newParticipant();

    await createDirectMessage(a, b, "first");
    await createDirectMessage(b, a, "second");
    await createDirectMessage(a, b, "third");

    const page = await listDirectMessages(a, b, null);

    expect(page.items.map((m) => m.body)).toEqual(["third", "second", "first"]);
    expect(page.nextCursor).toBeNull();
  });

  it("paginates with a cursor once there are more messages than one page", async () => {
    const a = await newParticipant();
    const b = await newParticipant();

    for (let i = 0; i < 35; i += 1) {
      await createDirectMessage(a, b, `message-${i}`);
    }

    const firstPage = await listDirectMessages(a, b, null);
    expect(firstPage.items).toHaveLength(30);
    expect(firstPage.nextCursor).not.toBeNull();

    const secondPage = await listDirectMessages(a, b, firstPage.nextCursor);
    expect(secondPage.items).toHaveLength(5);
    expect(secondPage.nextCursor).toBeNull();

    const allBodies = [...firstPage.items, ...secondPage.items].map((m) => m.body);
    expect(new Set(allBodies).size).toBe(35);
  });

  it("does not surface a DM between two other participants", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const stranger = await newParticipant();

    await createDirectMessage(a, stranger, "not for b");

    const page = await listDirectMessages(a, b, null);
    expect(page.items).toHaveLength(0);
  });
});

describe("purgeExpiredSessionMessages", () => {
  it("deletes session messages older than the retention window", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const sessionId = await newChatSession(a, b);
    await createSessionMessage(sessionId, a, "old message");

    await prisma.message.updateMany({
      where: { chatSessionId: sessionId },
      data: { createdAt: new Date("2020-01-01T00:00:00Z") },
    });

    const deletedCount = await purgeExpiredSessionMessages(new Date("2026-01-01T00:00:00Z"));

    expect(deletedCount).toBeGreaterThanOrEqual(1);
    const remaining = await prisma.message.findMany({ where: { chatSessionId: sessionId } });
    expect(remaining).toHaveLength(0);
  });

  it("keeps a message younger than the retention window", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const sessionId = await newChatSession(a, b);
    await createSessionMessage(sessionId, a, "fresh message");

    const deletedCount = await purgeExpiredSessionMessages();
    expect(deletedCount).toBe(0);

    const remaining = await prisma.message.findMany({ where: { chatSessionId: sessionId } });
    expect(remaining).toHaveLength(1);
  });

  it("never deletes a direct message, regardless of age", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const dm = await createDirectMessage(a, b, "old dm");

    await prisma.message.update({
      where: { id: dm.id },
      data: { createdAt: new Date("2020-01-01T00:00:00Z") },
    });

    await purgeExpiredSessionMessages(new Date("2026-01-01T00:00:00Z"));

    const stillThere = await prisma.message.findUnique({ where: { id: dm.id } });
    expect(stillThere).not.toBeNull();
  });

  it("keeps a message past the retention window when either participant is premium", async () => {
    const free = await newParticipant();
    const premium = await newPremiumParticipant();
    const sessionId = await newChatSession(free, premium);
    await createSessionMessage(sessionId, free, "old message, premium partner");

    await prisma.message.updateMany({
      where: { chatSessionId: sessionId },
      data: { createdAt: new Date("2020-01-01T00:00:00Z") },
    });

    await purgeExpiredSessionMessages(new Date("2026-01-01T00:00:00Z"));

    const remaining = await prisma.message.findMany({ where: { chatSessionId: sessionId } });
    expect(remaining).toHaveLength(1);
  });

  it("keeps a message whose session has an open report, even past the retention window", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const sessionId = await newChatSession(a, b);
    await createSessionMessage(sessionId, a, "evidence");
    await prisma.report.create({
      data: {
        chatSessionId: sessionId,
        reporterParticipantId: b,
        reportedParticipantId: a,
        reason: ReportReason.Harassment,
      },
    });

    await prisma.message.updateMany({
      where: { chatSessionId: sessionId },
      data: { createdAt: new Date("2020-01-01T00:00:00Z") },
    });

    await purgeExpiredSessionMessages(new Date("2026-01-01T00:00:00Z"));

    const remaining = await prisma.message.findMany({ where: { chatSessionId: sessionId } });
    expect(remaining).toHaveLength(1);
  });
});

describe("listSessionHistory", () => {
  it("lists past sessions the participant was part of, newest first, excluding empty ones", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const stranger = await newParticipant();

    const olderSessionId = await newChatSession(a, b);
    await createSessionMessage(olderSessionId, a, "hi");
    await prisma.chatSession.update({
      where: { id: olderSessionId },
      data: { startedAt: new Date("2026-01-01T00:00:00Z") },
    });

    const newerSessionId = await newChatSession(b, a);
    await createSessionMessage(newerSessionId, b, "hey");
    await prisma.chatSession.update({
      where: { id: newerSessionId },
      data: { startedAt: new Date("2026-02-01T00:00:00Z") },
    });

    const emptySessionId = await newChatSession(a, b);
    void emptySessionId;

    const otherSessionId = await newChatSession(a, stranger);
    await createSessionMessage(otherSessionId, a, "not b's business");

    const page = await listSessionHistory(a, null);

    expect(page.items.map((item) => item.id)).toEqual([
      otherSessionId,
      newerSessionId,
      olderSessionId,
    ]);
  });

  it("paginates with a cursor once there are more sessions than one page", async () => {
    const a = await newParticipant();
    const b = await newParticipant();

    for (let i = 0; i < 22; i += 1) {
      const sessionId = await newChatSession(a, b);
      await createSessionMessage(sessionId, a, `msg-${i}`);
    }

    const firstPage = await listSessionHistory(a, null);
    expect(firstPage.items).toHaveLength(20);
    expect(firstPage.nextCursor).not.toBeNull();

    const secondPage = await listSessionHistory(a, firstPage.nextCursor);
    expect(secondPage.items).toHaveLength(2);
    expect(secondPage.nextCursor).toBeNull();
  });

  it("never reveals a guest partner's identity", async () => {
    const viewer = await newParticipant();
    const guestPartner = await newParticipant();
    const sessionId = await newChatSession(viewer, guestPartner);
    await createSessionMessage(sessionId, viewer, "hi");

    const page = await listSessionHistory(viewer, null);

    expect(page.items.find((item) => item.id === sessionId)?.partner).toBeNull();
  });

  it("reveals a registered partner's identity by default", async () => {
    const viewer = await newParticipant();
    const partner = await newUserFixture({ nickname: "Riya" });
    const sessionId = await newChatSession(viewer, partner.participantId);
    await createSessionMessage(sessionId, viewer, "hi");

    const page = await listSessionHistory(viewer, null);

    expect(page.items.find((item) => item.id === sessionId)?.partner).toEqual({
      userId: partner.userId,
      nickname: "Riya",
    });
  });

  it("hides a partner who is premium and has toggled the anonymity setting on", async () => {
    const viewer = await newParticipant();
    const partner = await newUserFixture({ premium: true, hideFromMatchHistory: true });
    const sessionId = await newChatSession(viewer, partner.participantId);
    await createSessionMessage(sessionId, viewer, "hi");

    const page = await listSessionHistory(viewer, null);

    expect(page.items.find((item) => item.id === sessionId)?.partner).toBeNull();
  });

  it("still reveals a partner who toggled the setting on but is not premium", async () => {
    const viewer = await newParticipant();
    const partner = await newUserFixture({ premium: false, hideFromMatchHistory: true });
    const sessionId = await newChatSession(viewer, partner.participantId);
    await createSessionMessage(sessionId, viewer, "hi");

    const page = await listSessionHistory(viewer, null);

    expect(page.items.find((item) => item.id === sessionId)?.partner?.userId).toBe(partner.userId);
  });
});

describe("listSessionMessages", () => {
  it("returns a session's messages, newest first", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const sessionId = await newChatSession(a, b);
    await createSessionMessage(sessionId, a, "first");
    await createSessionMessage(sessionId, b, "second");

    const page = await listSessionMessages(sessionId, a, null);

    expect(page.items.map((m) => m.body)).toEqual(["second", "first"]);
    expect(page.nextCursor).toBeNull();
  });

  it("refuses to return messages from a session the requester was not part of", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const stranger = await newParticipant();
    const sessionId = await newChatSession(a, b);
    await createSessionMessage(sessionId, a, "private");

    await expect(listSessionMessages(sessionId, stranger, null)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("refuses an unknown session id the same way as a real one you're not part of", async () => {
    const a = await newParticipant();
    await expect(listSessionMessages("not-a-real-session", a, null)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
