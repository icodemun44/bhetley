import { Prisma } from "@prisma/client";
import { getNepalDateKey } from "@nepchat/utils";
import { prisma } from "../../shared/prisma/client.js";
import type { ResolvedAnalyticsRange } from "./date-range.js";
import { getQualifyingActivitySummary } from "./queries.js";

const COHORT_LOOKBACK_DAYS = 60;
const ACTIVITY_SCAN_LOOKBACK_DAYS = COHORT_LOOKBACK_DAYS + 5;
const DAY_MS = 24 * 60 * 60 * 1000;

interface RetentionBucket {
  rate: number | null;
  returned: number;
  eligibleCohortSize: number;
}

export interface AnalyticsRetention {
  returningUsersPct: number | null;
  cohortSize: number;
  d1: RetentionBucket;
  d7: RetentionBucket;
  d30: RetentionBucket;
}

interface CohortDayRow {
  cohort_day: string;
  cohort_size: bigint;
  d1_returned: bigint;
  d1_eligible: bigint;
  d7_returned: bigint;
  d7_eligible: bigint;
  d30_returned: bigint;
  d30_eligible: bigint;
}

export async function getAnalyticsRetention(
  range: ResolvedAnalyticsRange,
): Promise<AnalyticsRetention> {
  const { start, end } = range;
  const today = new Date(getNepalDateKey());
  const activityScanStart = new Date(today.getTime() - ACTIVITY_SCAN_LOOKBACK_DAYS * DAY_MS);
  const cohortWindowStart = new Date(
    Math.max(start.getTime(), today.getTime() - COHORT_LOOKBACK_DAYS * DAY_MS),
  );

  const [returningActivity, cohortRows] = await Promise.all([
    getQualifyingActivitySummary(start, end),
    prisma.$queryRaw<CohortDayRow[]>(Prisma.sql`
      WITH activity AS (
        SELECT "participantAId" AS participant_id, "startedAt" AS activity_at FROM chat_sessions
        UNION ALL
        SELECT "participantBId", "startedAt" FROM chat_sessions
        UNION ALL
        SELECT "senderParticipantId", "createdAt" FROM messages WHERE kind = 'DIRECT'
        UNION ALL
        SELECT "recipientParticipantId", "createdAt" FROM messages
          WHERE kind = 'DIRECT' AND "recipientParticipantId" IS NOT NULL
        UNION ALL
        SELECT u."participantId", f."createdAt" FROM follows f
          JOIN users u ON u.id = f."followerUserId" WHERE f.status = 'ACCEPTED'
        UNION ALL
        SELECT u."participantId", f."createdAt" FROM follows f
          JOIN users u ON u.id = f."followingUserId" WHERE f.status = 'ACCEPTED'
      ),
      first_activity AS (
        SELECT
          participant_id,
          MIN((activity_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kathmandu')::date) AS cohort_day
        FROM activity
        GROUP BY participant_id
      ),
      distinct_days AS (
        SELECT DISTINCT
          participant_id,
          (activity_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kathmandu')::date AS day
        FROM activity
        WHERE activity_at >= ${activityScanStart}
      ),
      cohort AS (
        SELECT participant_id, cohort_day FROM first_activity
        WHERE cohort_day >= ${cohortWindowStart}::date AND cohort_day < ${end}::date
      )
      SELECT
        c.cohort_day::text AS cohort_day,
        COUNT(*)::bigint AS cohort_size,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM distinct_days d
            WHERE d.participant_id = c.participant_id AND d.day = c.cohort_day + 1
          )
        )::bigint AS d1_returned,
        COUNT(*) FILTER (WHERE (c.cohort_day + 1) <= ${today}::date)::bigint AS d1_eligible,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM distinct_days d
            WHERE d.participant_id = c.participant_id AND d.day = c.cohort_day + 7
          )
        )::bigint AS d7_returned,
        COUNT(*) FILTER (WHERE (c.cohort_day + 7) <= ${today}::date)::bigint AS d7_eligible,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM distinct_days d
            WHERE d.participant_id = c.participant_id AND d.day = c.cohort_day + 30
          )
        )::bigint AS d30_returned,
        COUNT(*) FILTER (WHERE (c.cohort_day + 30) <= ${today}::date)::bigint AS d30_eligible
      FROM cohort c
      GROUP BY c.cohort_day
    `),
  ]);

  let cohortSize = 0;
  let d1Returned = 0;
  let d1Eligible = 0;
  let d7Returned = 0;
  let d7Eligible = 0;
  let d30Returned = 0;
  let d30Eligible = 0;

  for (const row of cohortRows) {
    cohortSize += Number(row.cohort_size);
    d1Returned += Number(row.d1_returned);
    d1Eligible += Number(row.d1_eligible);
    d7Returned += Number(row.d7_returned);
    d7Eligible += Number(row.d7_eligible);
    d30Returned += Number(row.d30_returned);
    d30Eligible += Number(row.d30_eligible);
  }

  const dau = returningActivity.totalParticipants;

  return {
    returningUsersPct: dau > 0 ? returningActivity.multiDayParticipants / dau : null,
    cohortSize,
    d1: {
      rate: d1Eligible > 0 ? d1Returned / d1Eligible : null,
      returned: d1Returned,
      eligibleCohortSize: d1Eligible,
    },
    d7: {
      rate: d7Eligible > 0 ? d7Returned / d7Eligible : null,
      returned: d7Returned,
      eligibleCohortSize: d7Eligible,
    },
    d30: {
      rate: d30Eligible > 0 ? d30Returned / d30Eligible : null,
      returned: d30Returned,
      eligibleCohortSize: d30Eligible,
    },
  };
}
