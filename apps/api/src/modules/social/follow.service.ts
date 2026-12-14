import type { CursorPage } from "@bhetly/types";
import { FollowStatus } from "@bhetly/types";
import { prisma } from "../../shared/prisma/client.js";

const CONNECTIONS_PAGE_SIZE = 30;

export interface ConnectionSummary {
  userId: string;
  nickname: string | null;
  connectedAt: Date;
}

export interface IncomingRequestSummary {
  userId: string;
  nickname: string | null;
  requestedAt: Date;
}

export const RelationshipStatus = {
  None: "none",
  PendingOutgoing: "pending-outgoing",
  PendingIncoming: "pending-incoming",
  Accepted: "accepted",
} as const;
export type RelationshipStatus = (typeof RelationshipStatus)[keyof typeof RelationshipStatus];

async function findRow(userAId: string, userBId: string) {
  return prisma.follow.findFirst({
    where: {
      OR: [
        { followerUserId: userAId, followingUserId: userBId },
        { followerUserId: userBId, followingUserId: userAId },
      ],
    },
  });
}

export async function sendFollowRequest(
  requesterUserId: string,
  targetUserId: string,
  originChatSessionId?: string,
): Promise<RelationshipStatus> {
  const existing = await findRow(requesterUserId, targetUserId);

  if (!existing) {
    await prisma.follow.create({
      data: {
        followerUserId: requesterUserId,
        followingUserId: targetUserId,
        status: FollowStatus.Pending,
        ...(originChatSessionId ? { originChatSessionId } : {}),
      },
    });
    return RelationshipStatus.PendingOutgoing;
  }

  if (existing.status === FollowStatus.Accepted) return RelationshipStatus.Accepted;

  if (existing.followerUserId === targetUserId) {
    await prisma.follow.update({
      where: { id: existing.id },
      data: { status: FollowStatus.Accepted },
    });
    return RelationshipStatus.Accepted;
  }

  return RelationshipStatus.PendingOutgoing;
}

export async function acceptFollowRequest(
  accepterUserId: string,
  requesterUserId: string,
): Promise<boolean> {
  const result = await prisma.follow.updateMany({
    where: {
      followerUserId: requesterUserId,
      followingUserId: accepterUserId,
      status: FollowStatus.Pending,
    },
    data: { status: FollowStatus.Accepted },
  });
  return result.count > 0;
}

export async function removeConnection(userId: string, otherUserId: string): Promise<void> {
  await prisma.follow.deleteMany({
    where: {
      OR: [
        { followerUserId: userId, followingUserId: otherUserId },
        { followerUserId: otherUserId, followingUserId: userId },
      ],
    },
  });
}

export async function getRelationshipStatus(
  viewerUserId: string,
  otherUserId: string,
): Promise<RelationshipStatus> {
  const row = await findRow(viewerUserId, otherUserId);
  if (!row) return RelationshipStatus.None;
  if (row.status === FollowStatus.Accepted) return RelationshipStatus.Accepted;
  return row.followerUserId === viewerUserId
    ? RelationshipStatus.PendingOutgoing
    : RelationshipStatus.PendingIncoming;
}

export async function isConnected(userAId: string, userBId: string): Promise<boolean> {
  const row = await findRow(userAId, userBId);
  return row?.status === FollowStatus.Accepted;
}

export async function listConnectedUserIds(
  userId: string,
  candidateUserIds: string[],
): Promise<Set<string>> {
  if (candidateUserIds.length === 0) return new Set();

  const rows = await prisma.follow.findMany({
    where: {
      status: FollowStatus.Accepted,
      OR: [
        { followerUserId: userId, followingUserId: { in: candidateUserIds } },
        { followingUserId: userId, followerUserId: { in: candidateUserIds } },
      ],
    },
    select: { followerUserId: true, followingUserId: true },
  });

  return new Set(
    rows.map((row) => (row.followerUserId === userId ? row.followingUserId : row.followerUserId)),
  );
}

export async function listAllConnectedUserIds(userId: string): Promise<string[]> {
  const rows = await prisma.follow.findMany({
    where: {
      status: FollowStatus.Accepted,
      OR: [{ followerUserId: userId }, { followingUserId: userId }],
    },
    select: { followerUserId: true, followingUserId: true },
  });

  return rows.map((row) =>
    row.followerUserId === userId ? row.followingUserId : row.followerUserId,
  );
}

export async function listFriends(
  userId: string,
  cursor: string | null,
): Promise<CursorPage<ConnectionSummary>> {
  const rows = await prisma.follow.findMany({
    where: {
      status: FollowStatus.Accepted,
      OR: [{ followerUserId: userId }, { followingUserId: userId }],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: CONNECTIONS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      followerUser: { select: { id: true, nickname: true } },
      followingUser: { select: { id: true, nickname: true } },
    },
  });

  const hasMore = rows.length > CONNECTIONS_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, CONNECTIONS_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items = page.map((row) => {
    const other = row.followerUserId === userId ? row.followingUser : row.followerUser;
    return { userId: other.id, nickname: other.nickname, connectedAt: row.createdAt };
  });

  return { items, nextCursor };
}

export async function listIncomingRequests(
  userId: string,
  cursor: string | null,
): Promise<CursorPage<IncomingRequestSummary>> {
  const rows = await prisma.follow.findMany({
    where: { followingUserId: userId, status: FollowStatus.Pending },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: CONNECTIONS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { followerUser: { select: { id: true, nickname: true } } },
  });

  const hasMore = rows.length > CONNECTIONS_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, CONNECTIONS_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items = page.map((row) => ({
    userId: row.followerUser.id,
    nickname: row.followerUser.nickname,
    requestedAt: row.createdAt,
  }));

  return { items, nextCursor };
}
