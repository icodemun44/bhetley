import type { NepalCity } from "@bhetly/types";
import { isRedisRealtime } from "../../shared/config/env.js";
import { getRedis } from "../../shared/redis/redis.client.js";
import { redisKeys } from "../../shared/redis/redis.keys.js";
import { prisma } from "../../shared/prisma/client.js";
import { getLevelProgress } from "./xp-curve.js";

export interface CityAggregate {
  city: NepalCity;
  activeQuesterCount: number;
  totalXp: number;
  averageLevel: number;
}

export interface LeaderboardStore {
  recordScore(userId: string, city: NepalCity, totalXp: number): Promise<void>;
  removeScore(userId: string, city: NepalCity): Promise<void>;
  getCityAggregate(city: NepalCity): Promise<CityAggregate>;
  reset(): Promise<void>;
}

function buildAggregate(city: NepalCity, xpValues: number[]): CityAggregate {
  const activeQuesterCount = xpValues.length;
  const totalXp = xpValues.reduce((sum, xp) => sum + xp, 0);
  const averageLevel =
    activeQuesterCount > 0 ? getLevelProgress(Math.round(totalXp / activeQuesterCount)).level : 0;
  return { city, activeQuesterCount, totalXp, averageLevel };
}

export class RedisLeaderboardStore implements LeaderboardStore {
  async recordScore(userId: string, city: NepalCity, totalXp: number): Promise<void> {
    await getRedis().zadd(redisKeys.cityLeaderboard(city), String(totalXp), userId);
  }

  async removeScore(userId: string, city: NepalCity): Promise<void> {
    await getRedis().zrem(redisKeys.cityLeaderboard(city), userId);
  }

  async getCityAggregate(city: NepalCity): Promise<CityAggregate> {
    const raw = await getRedis().zrange(redisKeys.cityLeaderboard(city), "0", "-1", "WITHSCORES");
    const xpValues: number[] = [];
    for (let i = 1; i < raw.length; i += 2) {
      xpValues.push(Number(raw[i]));
    }
    return buildAggregate(city, xpValues);
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

export class PostgresLeaderboardStore implements LeaderboardStore {
  recordScore(): Promise<void> {
    return Promise.resolve();
  }

  removeScore(): Promise<void> {
    return Promise.resolve();
  }

  async getCityAggregate(city: NepalCity): Promise<CityAggregate> {
    const rows = await prisma.userProgress.findMany({
      where: { leaderboardOptIn: true, user: { homeCity: city } },
      select: { totalXp: true },
    });
    return buildAggregate(
      city,
      rows.map((row) => row.totalXp),
    );
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

export const leaderboardStore: LeaderboardStore = isRedisRealtime
  ? new RedisLeaderboardStore()
  : new PostgresLeaderboardStore();
