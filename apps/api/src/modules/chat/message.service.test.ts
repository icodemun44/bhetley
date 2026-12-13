import { afterAll, describe, expect, it } from "vitest";
import { ChatMode, ReportReason } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import {
  createDirectMessage,
  createSessionMessage,
  listDirectMessages,
  purgeExpiredSessionMessages,
} from "./message.service.js";

const createdParticipantIds: string[] = [];
const createdSessionIds: string[] = [];

async function newParticipant(): Promise<string> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);
  return participant.id;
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
