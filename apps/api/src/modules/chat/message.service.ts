import type { Message } from "@prisma/client";
import { MessageKind, ReportStatus } from "@nepchat/types";
import type { CursorPage } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";

const RETENTION_DAYS = 30;
const OPEN_REPORT_STATUSES = [ReportStatus.Open, ReportStatus.UnderReview];
const DIRECT_MESSAGE_PAGE_SIZE = 30;

export async function createSessionMessage(
  chatSessionId: string,
  senderParticipantId: string,
  body: string,
): Promise<Message> {
  return prisma.message.create({
    data: { kind: MessageKind.Session, chatSessionId, senderParticipantId, body },
  });
}

export async function createDirectMessage(
  senderParticipantId: string,
  recipientParticipantId: string,
  body: string,
): Promise<Message> {
  return prisma.message.create({
    data: { kind: MessageKind.Direct, senderParticipantId, recipientParticipantId, body },
  });
}

export async function listDirectMessages(
  participantAId: string,
  participantBId: string,
  cursor: string | null,
): Promise<CursorPage<Message>> {
  const rows = await prisma.message.findMany({
    where: {
      kind: MessageKind.Direct,
      OR: [
        { senderParticipantId: participantAId, recipientParticipantId: participantBId },
        { senderParticipantId: participantBId, recipientParticipantId: participantAId },
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: DIRECT_MESSAGE_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > DIRECT_MESSAGE_PAGE_SIZE;
  const items = hasMore ? rows.slice(0, DIRECT_MESSAGE_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;

  return { items, nextCursor };
}

export async function purgeExpiredSessionMessages(now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000);

  const result = await prisma.message.deleteMany({
    where: {
      kind: MessageKind.Session,
      createdAt: { lt: cutoff },
      chatSession: {
        reports: { none: { status: { in: OPEN_REPORT_STATUSES } } },
      },
    },
  });

  return result.count;
}
