import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/prisma/client.js";
import type { ResolvedAnalyticsRange } from "./date-range.js";
import { countActiveDmParticipants, countMeaningfulConversations } from "./queries.js";

interface FunnelStep {
  key: "matchesFound" | "connectionsEstablished" | "meaningfulConversations" | "follows" | "dms";
  label: string;
  value: number;
  pctOfPrevious: number | null;
}

export interface AnalyticsFunnel {
  steps: FunnelStep[];
  conversationToFollowConversion: {
    rate: number | null;
    conversions: number;
    connectedSessions: number;
  };
}

async function countConversationsWithOriginFollow(start: Date, end: Date): Promise<number> {
  const rows = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT COUNT(DISTINCT f."originChatSessionId")::bigint AS count
    FROM follows f
    JOIN chat_sessions cs ON cs.id = f."originChatSessionId"
    WHERE f.status = 'ACCEPTED' AND cs."startedAt" >= ${start} AND cs."startedAt" < ${end}
  `);
  return Number(rows[0]?.count ?? 0n);
}

export async function getAnalyticsFunnel(range: ResolvedAnalyticsRange): Promise<AnalyticsFunnel> {
  const { start, end } = range;

  const [matchesFound, connected, meaningful, follows, dmParticipants, conversationsWithFollow] =
    await Promise.all([
      prisma.chatSession.count({ where: { startedAt: { gte: start, lt: end } } }),
      prisma.chatSession.count({
        where: { startedAt: { gte: start, lt: end }, connectedAt: { not: null } },
      }),
      countMeaningfulConversations(start, end),
      prisma.follow.count({ where: { status: "ACCEPTED", createdAt: { gte: start, lt: end } } }),
      countActiveDmParticipants(start, end),
      countConversationsWithOriginFollow(start, end),
    ]);

  function pct(value: number, previous: number): number | null {
    return previous > 0 ? (value / previous) * 100 : null;
  }

  const steps: FunnelStep[] = [
    { key: "matchesFound", label: "Matches found", value: matchesFound, pctOfPrevious: null },
    {
      key: "connectionsEstablished",
      label: "Connections established",
      value: connected,
      pctOfPrevious: pct(connected, matchesFound),
    },
    {
      key: "meaningfulConversations",
      label: "Meaningful conversations (2+ min)",
      value: meaningful,
      pctOfPrevious: pct(meaningful, connected),
    },
    {
      key: "follows",
      label: "Follows",
      value: follows,
      pctOfPrevious: pct(follows, meaningful),
    },
    {
      key: "dms",
      label: "DM participants",
      value: dmParticipants,
      pctOfPrevious: pct(dmParticipants, follows),
    },
  ];

  return {
    steps,
    conversationToFollowConversion: {
      rate: connected > 0 ? conversationsWithFollow / connected : null,
      conversions: conversationsWithFollow,
      connectedSessions: connected,
    },
  };
}
