import type { CursorPage } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";

const CONNECTIONS_PAGE_SIZE = 30;

export interface ConnectionSummary {
  userId: string;
  nickname: string | null;
  followedAt: Date;
}

export async function followUser(followerUserId: string, followingUserId: string): Promise<void> {
  await prisma.follow.upsert({
    where: { followerUserId_followingUserId: { followerUserId, followingUserId } },
    create: { followerUserId, followingUserId },
    update: {},
  });
}

export async function unfollowUser(followerUserId: string, followingUserId: string): Promise<void> {
  await prisma.follow.deleteMany({ where: { followerUserId, followingUserId } });
}

export async function isFollowing(
  followerUserId: string,
  followingUserId: string,
): Promise<boolean> {
  const follow = await prisma.follow.findUnique({
    where: { followerUserId_followingUserId: { followerUserId, followingUserId } },
    select: { id: true },
  });
  return follow !== null;
}

export async function listFollowedUserIds(
  followerUserId: string,
  candidateUserIds: string[],
): Promise<Set<string>> {
  if (candidateUserIds.length === 0) return new Set();

  const rows = await prisma.follow.findMany({
    where: { followerUserId, followingUserId: { in: candidateUserIds } },
    select: { followingUserId: true },
  });
  return new Set(rows.map((row) => row.followingUserId));
}

export async function hasAnyFollowRelation(userAId: string, userBId: string): Promise<boolean> {
  const [aFollowsB, bFollowsA] = await Promise.all([
    isFollowing(userAId, userBId),
    isFollowing(userBId, userAId),
  ]);
  return aFollowsB || bFollowsA;
}

export async function listFollowing(
  userId: string,
  cursor: string | null,
): Promise<CursorPage<ConnectionSummary>> {
  const rows = await prisma.follow.findMany({
    where: { followerUserId: userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: CONNECTIONS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { followingUser: { select: { id: true, nickname: true } } },
  });

  return toConnectionsPage(rows, (row) => row.followingUser);
}

export async function listFollowers(
  userId: string,
  cursor: string | null,
): Promise<CursorPage<ConnectionSummary>> {
  const rows = await prisma.follow.findMany({
    where: { followingUserId: userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: CONNECTIONS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { followerUser: { select: { id: true, nickname: true } } },
  });

  return toConnectionsPage(rows, (row) => row.followerUser);
}

interface FollowRow {
  id: string;
  createdAt: Date;
}

function toConnectionsPage<TRow extends FollowRow>(
  rows: TRow[],
  pickUser: (row: TRow) => { id: string; nickname: string | null },
): CursorPage<ConnectionSummary> {
  const hasMore = rows.length > CONNECTIONS_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, CONNECTIONS_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items = page.map((row) => {
    const user = pickUser(row);
    return { userId: user.id, nickname: user.nickname, followedAt: row.createdAt };
  });

  return { items, nextCursor };
}
