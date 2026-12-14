import type { ApiClientCore } from "./create-api-client.js";

export type AnalyticsRangePreset = "today" | "yesterday" | "7d" | "30d" | "custom";

export interface AnalyticsRangeParams {
  range: AnalyticsRangePreset;
  from?: string;
  to?: string;
}

export interface AnalyticsDeltaValue {
  value: number;
  previousValue: number | null;
  changePct: number | null;
}

export interface AnalyticsDurationStats {
  avgSeconds: number | null;
  medianSeconds: number | null;
  p25Seconds: number | null;
  p75Seconds: number | null;
  p90Seconds: number | null;
  sampleSize: number;
}

export interface AnalyticsOverviewResult {
  range: { label: string; start: string; end: string };
  dau: AnalyticsDeltaValue;
  sessionsPerUser: { value: number; totalSessions: number; activeUsers: number };
  avgConversationDuration: AnalyticsDurationStats;
  skipRate: { rate: number | null; skipped: number; successfulConnections: number };
  successfulConnectionRate: { rate: number | null; matchesFound: number; connected: number };
  returningUsers: { pct: number | null; returning: number; active: number };
  follows: { total: number; newInRange: number; perActiveUser: number | null };
  dmUsers: { activeUsers: number; messages: number; newThreads: number };
  meaningfulConversations: AnalyticsDeltaValue;
}

export interface AnalyticsTrendPoint {
  date: string;
  value: number | null;
}

export interface AnalyticsTrendsResult {
  dau: AnalyticsTrendPoint[];
  sessionsPerUser: AnalyticsTrendPoint[];
  avgConversationDurationSeconds: AnalyticsTrendPoint[];
  skipRate: AnalyticsTrendPoint[];
  successfulConnectionRate: AnalyticsTrendPoint[];
}

export interface AnalyticsFunnelStep {
  key: string;
  label: string;
  value: number;
  pctOfPrevious: number | null;
}

export interface AnalyticsFunnelResult {
  steps: AnalyticsFunnelStep[];
  conversationToFollowConversion: {
    rate: number | null;
    conversions: number;
    connectedSessions: number;
  };
}

export interface AnalyticsRetentionBucket {
  rate: number | null;
  returned: number;
  eligibleCohortSize: number;
}

export interface AnalyticsRetentionResult {
  returningUsersPct: number | null;
  cohortSize: number;
  d1: AnalyticsRetentionBucket;
  d7: AnalyticsRetentionBucket;
  d30: AnalyticsRetentionBucket;
}

function rangeParams(range: AnalyticsRangeParams): Record<string, string> {
  return {
    range: range.range,
    ...(range.from ? { from: range.from } : {}),
    ...(range.to ? { to: range.to } : {}),
  };
}

export function createAdminAnalyticsApi(client: ApiClientCore) {
  return {
    getOverview(range: AnalyticsRangeParams) {
      return client.get<AnalyticsOverviewResult>("/admin/analytics/overview", rangeParams(range));
    },
    getTrends(range: AnalyticsRangeParams) {
      return client.get<AnalyticsTrendsResult>("/admin/analytics/trends", rangeParams(range));
    },
    getFunnel(range: AnalyticsRangeParams) {
      return client.get<AnalyticsFunnelResult>("/admin/analytics/funnel", rangeParams(range));
    },
    getRetention(range: AnalyticsRangeParams) {
      return client.get<AnalyticsRetentionResult>("/admin/analytics/retention", rangeParams(range));
    },
  };
}

export type AdminAnalyticsApi = ReturnType<typeof createAdminAnalyticsApi>;
