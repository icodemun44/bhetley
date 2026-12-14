import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AnalyticsRangeParams, AnalyticsRangePreset } from "@nepchat/client";
import { cn, Spinner, TrendChart } from "@nepchat/design-system";
import { useApiClient } from "@nepchat/hooks";
import { describeError } from "../../lib/describe-error";
import { MetricCard } from "./MetricCard";
import { FunnelSection } from "./FunnelSection";
import { RetentionSection } from "./RetentionSection";
import { formatCount, formatDecimal, formatDuration, formatPercent } from "./format";

const RANGE_PRESETS: { value: AnalyticsRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "custom", label: "Custom" },
];

export function AnalyticsPage() {
  const apiClient = useApiClient();
  const [preset, setPreset] = useState<AnalyticsRangePreset>("7d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const range: AnalyticsRangeParams = useMemo(() => {
    if (preset === "custom") {
      return {
        range: "custom",
        ...(customFrom ? { from: customFrom } : {}),
        ...(customTo ? { to: customTo } : {}),
      };
    }
    return { range: preset };
  }, [preset, customFrom, customTo]);

  const isCustomIncomplete = preset === "custom" && (!customFrom || !customTo);

  const overviewQuery = useQuery({
    queryKey: ["admin-analytics-overview", range],
    queryFn: () => apiClient.adminAnalytics.getOverview(range),
    enabled: !isCustomIncomplete,
  });
  const trendsQuery = useQuery({
    queryKey: ["admin-analytics-trends", range],
    queryFn: () => apiClient.adminAnalytics.getTrends(range),
    enabled: !isCustomIncomplete,
  });
  const funnelQuery = useQuery({
    queryKey: ["admin-analytics-funnel", range],
    queryFn: () => apiClient.adminAnalytics.getFunnel(range),
    enabled: !isCustomIncomplete,
  });
  const retentionQuery = useQuery({
    queryKey: ["admin-analytics-retention", range],
    queryFn: () => apiClient.adminAnalytics.getRetention(range),
    enabled: !isCustomIncomplete,
  });

  const overview = overviewQuery.data;
  const trends = trendsQuery.data;
  const funnel = funnelQuery.data;
  const retention = retentionQuery.data;

  const isLoading = overviewQuery.isLoading || trendsQuery.isLoading;
  const firstError =
    overviewQuery.error ?? trendsQuery.error ?? funnelQuery.error ?? retentionQuery.error;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-tight text-foreground">
          Analytics
        </h1>
        <p className="text-muted-foreground">
          Server-authoritative product metrics — see docs/analytics/metrics.md for exact
          definitions.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {RANGE_PRESETS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setPreset(option.value)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              preset === option.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-muted",
            )}
          >
            {option.label}
          </button>
        ))}
        {preset === "custom" && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customFrom}
              onChange={(event) => setCustomFrom(event.target.value)}
              className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm text-foreground"
            />
            <span className="text-muted-foreground">to</span>
            <input
              type="date"
              value={customTo}
              onChange={(event) => setCustomTo(event.target.value)}
              className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm text-foreground"
            />
          </div>
        )}
      </div>

      {isCustomIncomplete && (
        <p className="text-sm text-muted-foreground">Pick both a start and end date.</p>
      )}

      {!isCustomIncomplete && isLoading && (
        <div className="flex justify-center py-10">
          <Spinner size={28} />
        </div>
      )}

      {!isCustomIncomplete && firstError && (
        <p role="alert" className="text-destructive">
          {describeError(firstError)}
        </p>
      )}

      {!isCustomIncomplete && overview && !isLoading && (
        <>
          <MetricCard
            label="Meaningful conversations"
            value={formatCount(overview.meaningfulConversations.value)}
            changePct={overview.meaningfulConversations.changePct}
            detail="Connected and lasted at least 2 minutes"
            className="border-primary/30"
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="DAU"
              value={formatCount(overview.dau.value)}
              changePct={overview.dau.changePct}
            />
            <MetricCard
              label="Sessions / user"
              value={formatDecimal(overview.sessionsPerUser.value)}
              detail={`${formatCount(overview.sessionsPerUser.totalSessions)} sessions, ${formatCount(overview.sessionsPerUser.activeUsers)} active users`}
            />
            <MetricCard
              label="Avg conversation"
              value={formatDuration(overview.avgConversationDuration.avgSeconds)}
              detail={
                overview.avgConversationDuration.medianSeconds !== null
                  ? `Median ${formatDuration(overview.avgConversationDuration.medianSeconds)}`
                  : undefined
              }
            />
            <MetricCard
              label="Successful connection"
              value={formatPercent(overview.successfulConnectionRate.rate)}
              detail={`${formatCount(overview.successfulConnectionRate.connected)} of ${formatCount(overview.successfulConnectionRate.matchesFound)} matches`}
            />
            <MetricCard
              label="Skip rate"
              value={formatPercent(overview.skipRate.rate)}
              detail={`${formatCount(overview.skipRate.skipped)} of ${formatCount(overview.skipRate.successfulConnections)} connected`}
            />
            <MetricCard
              label="Returning users"
              value={formatPercent(overview.returningUsers.pct)}
              detail={`${formatCount(overview.returningUsers.returning)} of ${formatCount(overview.returningUsers.active)} active`}
            />
            <MetricCard
              label="Follows"
              value={formatCount(overview.follows.total)}
              detail={`+${formatCount(overview.follows.newInRange)} in range`}
            />
            <MetricCard
              label="DM users"
              value={formatCount(overview.dmUsers.activeUsers)}
              detail={`${formatCount(overview.dmUsers.messages)} messages, ${formatCount(overview.dmUsers.newThreads)} new threads`}
            />
          </div>

          {trends && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
                <h3 className="font-medium text-foreground">DAU</h3>
                <TrendChart data={trends.dau} tone={1} />
              </div>
              <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
                <h3 className="font-medium text-foreground">Sessions / user</h3>
                <TrendChart
                  data={trends.sessionsPerUser}
                  tone={2}
                  formatValue={(value) => formatDecimal(value)}
                />
              </div>
              <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
                <h3 className="font-medium text-foreground">Avg conversation duration</h3>
                <TrendChart
                  data={trends.avgConversationDurationSeconds}
                  tone={3}
                  formatValue={(value) => formatDuration(value)}
                />
              </div>
              <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
                <h3 className="font-medium text-foreground">Skip rate</h3>
                <TrendChart
                  data={trends.skipRate}
                  tone={4}
                  formatValue={(value) => formatPercent(value)}
                />
              </div>
              <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5 lg:col-span-2">
                <h3 className="font-medium text-foreground">Successful connection rate</h3>
                <TrendChart
                  data={trends.successfulConnectionRate}
                  tone={5}
                  formatValue={(value) => formatPercent(value)}
                />
              </div>
            </div>
          )}

          {funnel && <FunnelSection funnel={funnel} />}
          {retention && <RetentionSection retention={retention} />}
        </>
      )}
    </section>
  );
}
