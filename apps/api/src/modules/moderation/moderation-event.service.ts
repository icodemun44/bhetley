import type { CursorPage, ModerationEventType } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";

export interface WriteModerationEventInput {
  participantId: string;
  type: ModerationEventType;
  chatSessionId?: string;
  detail?: string;
}

export async function writeModerationEvent(input: WriteModerationEventInput): Promise<void> {
  await prisma.moderationEvent.create({
    data: {
      participantId: input.participantId,
      type: input.type,
      ...(input.chatSessionId !== undefined ? { chatSessionId: input.chatSessionId } : {}),
      ...(input.detail !== undefined ? { detail: input.detail } : {}),
    },
  });
}

export async function hasModerationHistory(participantId: string): Promise<boolean> {
  const existing = await prisma.moderationEvent.findFirst({
    where: { participantId },
    select: { id: true },
  });
  return existing !== null;
}

const MODERATION_EVENTS_PAGE_SIZE = 30;

export interface ModerationEventEntry {
  id: string;
  participantId: string;
  chatSessionId: string | null;
  type: ModerationEventType;
  detail: string | null;
  createdAt: Date;
}

export async function listModerationEvents(
  cursor: string | null,
): Promise<CursorPage<ModerationEventEntry>> {
  const rows = await prisma.moderationEvent.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MODERATION_EVENTS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > MODERATION_EVENTS_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, MODERATION_EVENTS_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  return {
    items: page.map((row) => ({
      id: row.id,
      participantId: row.participantId,
      chatSessionId: row.chatSessionId,
      type: row.type as ModerationEventType,
      detail: row.detail,
      createdAt: row.createdAt,
    })),
    nextCursor,
  };
}
