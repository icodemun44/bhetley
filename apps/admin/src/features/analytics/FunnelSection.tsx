import type { AnalyticsFunnelResult } from "@nepchat/client";
import { formatCount, formatPercent } from "./format";

export interface FunnelSectionProps {
  funnel: AnalyticsFunnelResult;
}

export function FunnelSection({ funnel }: FunnelSectionProps) {
  const maxValue = Math.max(1, ...funnel.steps.map((step) => step.value));

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div>
        <h2 className="font-display text-xl font-normal text-foreground">Conversation funnel</h2>
        <p className="text-sm text-muted-foreground">
          Conversation → follow conversion:{" "}
          {formatPercent(funnel.conversationToFollowConversion.rate)} (
          {formatCount(funnel.conversationToFollowConversion.conversions)} of{" "}
          {formatCount(funnel.conversationToFollowConversion.connectedSessions)} connected
          conversations)
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {funnel.steps.map((step) => (
          <div key={step.key} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-foreground">{step.label}</span>
              <span className="text-muted-foreground">
                {formatCount(step.value)}
                {step.pctOfPrevious !== null && (
                  <span className="ml-2 text-xs">({formatPercent(step.pctOfPrevious / 100)})</span>
                )}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.max(2, (step.value / maxValue) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
