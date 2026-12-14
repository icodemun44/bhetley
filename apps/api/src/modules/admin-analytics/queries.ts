import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/prisma/client.js";

export const MEANINGFUL_CONVERSATION_SECONDS = 120;

export interface QualifyingActivitySummary {
  totalParticipants: number;
  multiDayParticipants: number;
  multiActivityParticipants: number;
}

export async function getQualifyingActivitySummary(
  start: Date,
  end: Date,
): Promise<QualifyingActivitySummary> {
  const rows = await prisma.$queryRaw<
    {
      total_participants: bigint;
      multi_day_participants: bigint;
      multi_activity_participants: bigint;
    }[]
  >(Prisma.sql`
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
    ),
    per_participant AS (
      SELECT
        participant_id,
        COUNT(DISTINCT (activity_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kathmandu')::date) AS distinct_days,
        COUNT(*) AS activity_count
      FROM qualifying
      GROUP BY participant_id
    )
    SELECT
      COUNT(*)::bigint AS total_participants,
      COUNT(*) FILTER (WHERE distinct_days >= 2)::bigint AS multi_day_participants,
      COUNT(*) FILTER (WHERE activity_count >= 2)::bigint AS multi_activity_participants
    FROM per_participant
  `);

  const row = rows[0];
  return {
    totalParticipants: Number(row?.total_participants ?? 0n),
    multiDayParticipants: Number(row?.multi_day_participants ?? 0n),
    multiActivityParticipants: Number(row?.multi_activity_participants ?? 0n),
  };
}

export interface DurationStats {
  avgSeconds: number | null;
  medianSeconds: number | null;
  p25Seconds: number | null;
  p75Seconds: number | null;
  p90Seconds: number | null;
  sampleSize: number;
}

export async function getDurationStats(start: Date, end: Date): Promise<DurationStats> {
  const rows = await prisma.$queryRaw<
    {
      avg_seconds: number | null;
      median_seconds: number | null;
      p25_seconds: number | null;
      p75_seconds: number | null;
      p90_seconds: number | null;
      sample_size: bigint;
    }[]
  >(Prisma.sql`
    SELECT
      AVG(EXTRACT(EPOCH FROM "endedAt" - "connectedAt"))::float AS avg_seconds,
      PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM "endedAt" - "connectedAt"))::float AS median_seconds,
      PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM "endedAt" - "connectedAt"))::float AS p25_seconds,
      PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM "endedAt" - "connectedAt"))::float AS p75_seconds,
      PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM "endedAt" - "connectedAt"))::float AS p90_seconds,
      COUNT(*)::bigint AS sample_size
    FROM chat_sessions
    WHERE "connectedAt" IS NOT NULL AND "endedAt" IS NOT NULL
      AND "startedAt" >= ${start} AND "startedAt" < ${end}
  `);

  const row = rows[0];
  return {
    avgSeconds: row?.avg_seconds ?? null,
    medianSeconds: row?.median_seconds ?? null,
    p25Seconds: row?.p25_seconds ?? null,
    p75Seconds: row?.p75_seconds ?? null,
    p90Seconds: row?.p90_seconds ?? null,
    sampleSize: Number(row?.sample_size ?? 0n),
  };
}

export async function countMeaningfulConversations(start: Date, end: Date): Promise<number> {
  const rows = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT COUNT(*)::bigint AS count
    FROM chat_sessions
    WHERE "connectedAt" IS NOT NULL AND "endedAt" IS NOT NULL
      AND EXTRACT(EPOCH FROM "endedAt" - "connectedAt") >= ${MEANINGFUL_CONVERSATION_SECONDS}
      AND "startedAt" >= ${start} AND "startedAt" < ${end}
  `);
  return Number(rows[0]?.count ?? 0n);
}

export async function countActiveDmParticipants(start: Date, end: Date): Promise<number> {
  const rows = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT COUNT(DISTINCT participant_id)::bigint AS count FROM (
      SELECT "senderParticipantId" AS participant_id FROM messages
        WHERE kind = 'DIRECT' AND "createdAt" >= ${start} AND "createdAt" < ${end}
      UNION
      SELECT "recipientParticipantId" FROM messages
        WHERE kind = 'DIRECT' AND "recipientParticipantId" IS NOT NULL
          AND "createdAt" >= ${start} AND "createdAt" < ${end}
    ) t
  `);
  return Number(rows[0]?.count ?? 0n);
}

export async function countNewDmThreads(start: Date, end: Date): Promise<number> {
  const rows = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    WITH pairs AS (
      SELECT
        LEAST("senderParticipantId", "recipientParticipantId") AS p1,
        GREATEST("senderParticipantId", "recipientParticipantId") AS p2,
        MIN("createdAt") AS first_at
      FROM messages
      WHERE kind = 'DIRECT' AND "recipientParticipantId" IS NOT NULL
      GROUP BY p1, p2
    )
    SELECT COUNT(*)::bigint AS count FROM pairs WHERE first_at >= ${start} AND first_at < ${end}
  `);
  return Number(rows[0]?.count ?? 0n);
}
