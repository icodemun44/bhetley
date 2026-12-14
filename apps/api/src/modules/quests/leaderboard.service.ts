import type { NepalCity } from "@bhetly/types";
import { prisma } from "../../shared/prisma/client.js";
import { logger } from "../../shared/logger.js";
import { listAllConnectedUserIds } from "../social/follow.service.js";
import { leaderboardStore, type CityAggregate } from "./leaderboard.store.js";

export interface FriendLeaderboardEntry {
  userId: string;
  nickname: string | null;
  level: number;
  totalXp: number;
  rank: number;
  isSelf: boolean;
}

export async function getFriendLeaderboard(userId: string): Promise<FriendLeaderboardEntry[]> {
  const friendUserIds = await listAllConnectedUserIds(userId);
  const allUserIds = Array.from(new Set([userId, ...friendUserIds]));

  const users = await prisma.user.findMany({
    where: { id: { in: allUserIds } },
    select: {
      id: true,
      nickname: true,
      userProgress: { select: { level: true, totalXp: true } },
    },
  });

  const entries = users
    .map((user) => ({
      userId: user.id,
      nickname: user.nickname,
      level: user.userProgress?.level ?? 1,
      totalXp: user.userProgress?.totalXp ?? 0,
      isSelf: user.id === userId,
    }))
    .sort((a, b) => b.totalXp - a.totalXp);

  return entries.map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function getCityAggregate(city: NepalCity): Promise<CityAggregate> {
  return leaderboardStore.getCityAggregate(city);
}

export async function setHomeCityIfUnset(userId: string, city: NepalCity): Promise<void> {
  try {
    await prisma.user.updateMany({
      where: { id: userId, homeCity: null },
      data: { homeCity: city },
    });
  } catch (error) {
    logger.error({ err: error, userId }, "quests: failed to set home city");
  }
}

export async function setLeaderboardOptIn(userId: string, optIn: boolean): Promise<void> {
  const existing = await prisma.userProgress.upsert({
    where: { userId },
    create: { userId, leaderboardOptIn: optIn },
    update: { leaderboardOptIn: optIn },
    include: { user: { select: { homeCity: true } } },
  });

  if (!existing.user.homeCity) return;

  if (optIn) {
    await leaderboardStore.recordScore(userId, existing.user.homeCity, existing.totalXp);
  } else {
    await leaderboardStore.removeScore(userId, existing.user.homeCity);
  }
}

export async function syncLeaderboardScore(userId: string, totalXp: number): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { homeCity: true, userProgress: { select: { leaderboardOptIn: true } } },
    });
    if (!user?.homeCity || !user.userProgress?.leaderboardOptIn) return;

    await leaderboardStore.recordScore(userId, user.homeCity, totalXp);
  } catch (error) {
    logger.error({ err: error, userId }, "quests: failed to sync leaderboard score");
  }
}
