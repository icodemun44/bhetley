import { prisma } from "../../shared/prisma/client.js";
import type { ResolvedAnalyticsRange } from "./date-range.js";
import {
  countActiveDmParticipants,
  countMeaningfulConversations,
  countNewDmThreads,
  type DurationStats,
  getDurationStats,
  getQualifyingActivitySummary,
} from "./queries.js";

const DAY_MS = 24 * 60 * 60 * 1000;

interface DeltaValue {
  value: number;
  previousValue: number | null;
  changePct: number | null;
}

function withDelta(value: number, previousValue: number): DeltaValue {
  return {
    value,
    previousValue,
    changePct: previousValue > 0 ? ((value - previousValue) / previousValue) * 100 : null,
  };
}

export interface AnalyticsOverview {
  range: { label: string; start: string; end: string };
  dau: DeltaValue;
  sessionsPerUser: { value: number; totalSessions: number; activeUsers: number };
  avgConversationDuration: DurationStats;
  skipRate: { rate: number | null; skipped: number; successfulConnections: number };
  successfulConnectionRate: { rate: number | null; matchesFound: number; connected: number };
  returningUsers: { pct: number | null; returning: number; active: number };
  follows: { total: number; newInRange: number; perActiveUser: number | null };
  dmUsers: { activeUsers: number; messages: number; newThreads: number };
  meaningfulConversations: DeltaValue;
}

export async function getAnalyticsOverview(
  range: ResolvedAnalyticsRange,
): Promise<AnalyticsOverview> {
  const { start, end, previousStart, previousEnd, label } = range;
  const isSingleDayRange = end.getTime() - start.getTime() <= DAY_MS;

  const [
    currentActivity,
    previousActivity,
    totalSessions,
    connectedSessions,
    skippedSessions,
    matchesFound,
    durationStats,
    meaningfulCurrent,
    meaningfulPrevious,
    totalFollows,
    newFollows,
    dmMessages,
    activeDmParticipants,
    newDmThreads,
  ] = await Promise.all([
    getQualifyingActivitySummary(start, end),
    getQualifyingActivitySummary(previousStart, previousEnd),
    prisma.chatSession.count({ where: { startedAt: { gte: start, lt: end } } }),
    prisma.chatSession.count({
      where: { startedAt: { gte: start, lt: end }, connectedAt: { not: null } },
    }),
    prisma.chatSession.count({
      where: {
        startedAt: { gte: start, lt: end },
        connectedAt: { not: null },
        endReason: "SKIPPED",
      },
    }),
    prisma.chatSession.count({ where: { startedAt: { gte: start, lt: end } } }),
    getDurationStats(start, end),
    countMeaningfulConversations(start, end),
    countMeaningfulConversations(previousStart, previousEnd),
    prisma.follow.count({ where: { status: "ACCEPTED" } }),
    prisma.follow.count({ where: { status: "ACCEPTED", createdAt: { gte: start, lt: end } } }),
    prisma.message.count({ where: { kind: "DIRECT", createdAt: { gte: start, lt: end } } }),
    countActiveDmParticipants(start, end),
    countNewDmThreads(start, end),
  ]);

  const dau = currentActivity.totalParticipants;
  const returning = isSingleDayRange
    ? currentActivity.multiActivityParticipants
    : currentActivity.multiDayParticipants;

  return {
    range: { label, start: start.toISOString(), end: end.toISOString() },
    dau: withDelta(dau, previousActivity.totalParticipants),
    sessionsPerUser: {
      value: dau > 0 ? totalSessions / dau : 0,
      totalSessions,
      activeUsers: dau,
    },
    avgConversationDuration: durationStats,
    skipRate: {
      rate: connectedSessions > 0 ? skippedSessions / connectedSessions : null,
      skipped: skippedSessions,
      successfulConnections: connectedSessions,
    },
    successfulConnectionRate: {
      rate: matchesFound > 0 ? connectedSessions / matchesFound : null,
      matchesFound,
      connected: connectedSessions,
    },
    returningUsers: {
      pct: dau > 0 ? returning / dau : null,
      returning,
      active: dau,
    },
    follows: {
      total: totalFollows,
      newInRange: newFollows,
      perActiveUser: dau > 0 ? newFollows / dau : null,
    },
    dmUsers: {
      activeUsers: activeDmParticipants,
      messages: dmMessages,
      newThreads: newDmThreads,
    },
    meaningfulConversations: withDelta(meaningfulCurrent, meaningfulPrevious),
  };
}
