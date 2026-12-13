import type { Prisma } from "@prisma/client";
import type { AuditAction, AuditTargetType, CursorPage } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";

const AUDIT_LOG_PAGE_SIZE = 30;

export interface WriteAuditLogInput {
  actorUserId: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  metadata?: Record<string, unknown>;
}

export async function writeAuditLog(input: WriteAuditLogInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorUserId: input.actorUserId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      ...(input.metadata !== undefined
        ? { metadata: input.metadata as Prisma.InputJsonValue }
        : {}),
    },
  });
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string;
  actorNickname: string | null;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  metadata: unknown;
  createdAt: Date;
}

export async function listAuditLog(cursor: string | null): Promise<CursorPage<AuditLogEntry>> {
  const rows = await prisma.auditLog.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: AUDIT_LOG_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { actor: { select: { nickname: true } } },
  });

  const hasMore = rows.length > AUDIT_LOG_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, AUDIT_LOG_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items = page.map((row) => ({
    id: row.id,
    actorUserId: row.actorUserId,
    actorNickname: row.actor.nickname,
    action: row.action as AuditAction,
    targetType: row.targetType as AuditTargetType,
    targetId: row.targetId,
    metadata: row.metadata,
    createdAt: row.createdAt,
  }));

  return { items, nextCursor };
}
