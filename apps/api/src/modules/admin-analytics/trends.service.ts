import { Prisma } from "@prisma/client";
import { getNepalDateKey } from "@nepchat/utils";
import { prisma } from "../../shared/prisma/client.js";
import type { ResolvedAnalyticsRange } from "./date-range.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface TrendPoint {
  date: string;
  value: number | null;
}

function dayKeysInRange(start: Date, end: Date): string[] {
  const keys: string[] = [];
  for (let time = start.getTime(); time < end.getTime(); time += DAY_MS) {
    keys.push(getNepalDateKey(new Date(time)));
  }
  return keys;
}

function alignToDays(days: string[], rows: { day_key: string; value: number }[]): TrendPoint[] {
  const byDay = new Map(rows.map((row) => [row.day_key, row.value]));
  return days.map((date) => ({ date, value: byDay.get(date) ?? 0 }));
}

async function dauByDay(start: Date, end: Date): Promise<{ day_key: string; value: number }[]> {
  const rows = await prisma.$queryRaw<{ day_key: string; value: bigint }[]>(Prisma.sql`
    WITH qualifying AS (
      SELECT "participantAId" AS participant_id, "startedAt" AS activity_at
        FROM chat_sessions WHERE "startedAt" >= ${start} AND "startedAt" < ${end}
      UNION ALL
      SELECT "participantBId", "startedAt"
        FROM chat_sessions WHERE "startedAt" >= ${start} AND "startedAt" < ${end}
      UNION ALL
      SELECT "senderParticipantId", "createdAt"
        FROM messages WHERE kind = 'DIRECT' AND "createdAt" >= ${start} AND "createdAt" < ${end}
      UNION ALL
      SELECT "recipientParticipantId", "createdAt"
        FROM messages
        WHERE kind = 'DIRECT' AND "recipientParticipantId" IS NOT NULL
          AND "createdAt" >= ${start} AND "createdAt" < ${end}
      UNION ALL
      SELECT u."participantId", f."createdAt"
        FROM follows f JOIN users u ON u.id = f."followerUserId"
        WHERE f.status = 'ACCEPTED' AND f."createdAt" >= ${start} AND f."createdAt" < ${end}
      UNION ALL
      SELECT u."participantId", f."createdAt"
        FROM follows f JOIN users u ON u.id = f."followingUserId"
        WHERE f.status = 'ACCEPTED' AND f."createdAt" >= ${start} AND f."createdAt" < ${end}
    )
    SELECT
      (activity_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kathmandu')::date::text AS day_key,
      COUNT(DISTINCT participant_id)::bigint AS value
    FROM qualifying
    GROUP BY day_key
    ORDER BY day_key
  `);
  return rows.map((row) => ({ day_key: row.day_key, value: Number(row.value) }));
}

async function sessionsByDay(
  start: Date,
  end: Date,
): Promise<{ day_key: string; value: number }[]> {
  const rows = await prisma.$queryRaw<{ day_key: string; value: bigint }[]>(Prisma.sql`
    SELECT
      ("startedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kathmandu')::date::text AS day_key,
      COUNT(*)::bigint AS value
    FROM chat_sessions
    WHERE "startedAt" >= ${start} AND "startedAt" < ${end}
    GROUP BY day_key
    ORDER BY day_key
  `);
  return rows.map((row) => ({ day_key: row.day_key, value: Number(row.value) }));
}

interface ConnectionStatsRow {
  day_key: string;
  matches: number;
  connected: number;
  skipped: number;
  avg_seconds: number | null;
}

async function connectionStatsByDay(start: Date, end: Date): Promise<ConnectionStatsRow[]> {
  const rows = await prisma.$queryRaw<
    {
      day_key: string;
      matches: bigint;
      connected: bigint;
      skipped: bigint;
      avg_seconds: number | null;
    }[]
  >(Prisma.sql`
    SELECT
      ("startedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kathmandu')::date::text AS day_key,
      COUNT(*)::bigint AS matches,
      COUNT(*) FILTER (WHERE "connectedAt" IS NOT NULL)::bigint AS connected,
      COUNT(*) FILTER (WHERE "connectedAt" IS NOT NULL AND "endReason" = 'SKIPPED')::bigint AS skipped,
      AVG(EXTRACT(EPOCH FROM "endedAt" - "connectedAt"))
        FILTER (WHERE "connectedAt" IS NOT NULL AND "endedAt" IS NOT NULL)::float AS avg_seconds
    FROM chat_sessions
    WHERE "startedAt" >= ${start} AND "startedAt" < ${end}
    GROUP BY day_key
    ORDER BY day_key
  `);
  return rows.map((row) => ({
    day_key: row.day_key,
    matches: Number(row.matches),
    connected: Number(row.connected),
    skipped: Number(row.skipped),
    avg_seconds: row.avg_seconds,
  }));
}

export interface AnalyticsTrends {
  dau: TrendPoint[];
  sessionsPerUser: TrendPoint[];
  avgConversationDurationSeconds: TrendPoint[];
  skipRate: TrendPoint[];
  successfulConnectionRate: TrendPoint[];
}

export async function getAnalyticsTrends(range: ResolvedAnalyticsRange): Promise<AnalyticsTrends> {
  const { start, end } = range;
  const days = dayKeysInRange(start, end);

  const [dauRows, sessionRows, connectionRows] = await Promise.all([
    dauByDay(start, end),
    sessionsByDay(start, end),
    connectionStatsByDay(start, end),
  ]);

  const dauByDate = new Map(dauRows.map((row) => [row.day_key, row.value]));
  const sessionsByDate = new Map(sessionRows.map((row) => [row.day_key, row.value]));
  const connectionByDate = new Map(connectionRows.map((row) => [row.day_key, row]));

  return {
    dau: alignToDays(days, dauRows),
    sessionsPerUser: days.map((date) => {
      const dau = dauByDate.get(date) ?? 0;
      const sessions = sessionsByDate.get(date) ?? 0;
      return { date, value: dau > 0 ? sessions / dau : 0 };
    }),
    avgConversationDurationSeconds: days.map((date) => ({
      date,
      value: connectionByDate.get(date)?.avg_seconds ?? null,
    })),
    skipRate: days.map((date) => {
      const stats = connectionByDate.get(date);
      if (!stats || stats.connected === 0) return { date, value: null };
      return { date, value: stats.skipped / stats.connected };
    }),
    successfulConnectionRate: days.map((date) => {
      const stats = connectionByDate.get(date);
      if (!stats || stats.matches === 0) return { date, value: null };
      return { date, value: stats.connected / stats.matches };
    }),
  };
}
