import type { Message, Prisma } from "@prisma/client";
import { MessageKind, ReportStatus, type ChatMode, type SessionEndReason } from "@nepchat/types";
import type { CursorPage } from "@nepchat/types";
import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";
import {
  activeSubscriptionUserFilter,
  isSubscriptionActive,
} from "../usage/subscription.service.js";

const RETENTION_DAYS = 30;
const OPEN_REPORT_STATUSES = [ReportStatus.Open, ReportStatus.UnderReview];
const DIRECT_MESSAGE_PAGE_SIZE = 30;
const SESSION_HISTORY_PAGE_SIZE = 20;
const SESSION_MESSAGE_PAGE_SIZE = 50;

function notPremiumParticipantFilter(now: Date): Prisma.ParticipantWhereInput {
  return { user: { isNot: activeSubscriptionUserFilter(now) } };
}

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
        participantA: notPremiumParticipantFilter(now),
        participantB: notPremiumParticipantFilter(now),
      },
    },
  });

  return result.count;
}

export interface SessionHistoryPartner {
  userId: string;
  nickname: string | null;
}

export interface SessionHistoryItem {
  id: string;
  mode: ChatMode;
  startedAt: Date;
  endedAt: Date | null;
  endReason: SessionEndReason | null;
  partner: SessionHistoryPartner | null;
}

const partnerParticipantSelect = {
  user: {
    select: {
      id: true,
      nickname: true,
      hideFromMatchHistory: true,
      subscription: { select: { status: true, currentPeriodEnd: true } },
    },
  },
} satisfies Prisma.ParticipantSelect;

type PartnerParticipant = Prisma.ParticipantGetPayload<{ select: typeof partnerParticipantSelect }>;

function resolvePartner(
  requestingParticipantId: string,
  participantAId: string,
  participantA: PartnerParticipant,
  participantB: PartnerParticipant,
): SessionHistoryPartner | null {
  const other = participantAId === requestingParticipantId ? participantB : participantA;
  const otherUser = other.user;
  if (!otherUser) return null;

  const staysAnonymous =
    otherUser.hideFromMatchHistory && isSubscriptionActive(otherUser.subscription);
  if (staysAnonymous) return null;

  return { userId: otherUser.id, nickname: otherUser.nickname };
}

export async function listSessionHistory(
  participantId: string,
  cursor: string | null,
): Promise<CursorPage<SessionHistoryItem>> {
  const rows = await prisma.chatSession.findMany({
    where: {
      OR: [{ participantAId: participantId }, { participantBId: participantId }],
      messages: { some: {} },
    },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }],
    take: SESSION_HISTORY_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      participantA: { select: partnerParticipantSelect },
      participantB: { select: partnerParticipantSelect },
    },
  });

  const hasMore = rows.length > SESSION_HISTORY_PAGE_SIZE;
  const items = hasMore ? rows.slice(0, SESSION_HISTORY_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;

  return {
    items: items.map((row) => ({
      id: row.id,
      mode: row.mode,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      endReason: row.endReason,
      partner: resolvePartner(
        participantId,
        row.participantAId,
        row.participantA,
        row.participantB,
      ),
    })),
    nextCursor,
  };
}

export async function listSessionMessages(
  chatSessionId: string,
  requestingParticipantId: string,
  cursor: string | null,
): Promise<CursorPage<Message>> {
  const session = await prisma.chatSession.findUnique({
    where: { id: chatSessionId },
    select: { participantAId: true, participantBId: true },
  });
  const isParticipant =
    session?.participantAId === requestingParticipantId ||
    session?.participantBId === requestingParticipantId;
  if (!isParticipant) throw AppError.notFound("Session not found");

  const rows = await prisma.message.findMany({
    where: { chatSessionId, kind: MessageKind.Session },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: SESSION_MESSAGE_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > SESSION_MESSAGE_PAGE_SIZE;
  const items = hasMore ? rows.slice(0, SESSION_MESSAGE_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (items[items.length - 1]?.id ?? null) : null;

  return { items, nextCursor };
}
