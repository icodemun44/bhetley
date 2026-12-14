import type { ReactNode } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@nepchat/design-system";

export interface MetricCardProps {
  label: string;
  value: ReactNode;
  changePct?: number | null;
  detail?: ReactNode;
  className?: string;
}

export function MetricCard({ label, value, changePct, detail, className }: MetricCardProps) {
  const hasChange = changePct !== undefined && changePct !== null;
  const isPositive = hasChange && changePct >= 0;

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-2xl border border-border bg-card p-5",
        className,
      )}
    >
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      <span className="font-display text-3xl font-normal tracking-tight text-foreground">
        {value}
      </span>
      {hasChange && (
        <span
          className={cn(
            "inline-flex w-fit items-center gap-1 text-xs font-medium",
            isPositive ? "text-success" : "text-destructive",
          )}
        >
          {isPositive ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
          {Math.abs(changePct).toFixed(1)}% vs previous period
        </span>
      )}
      {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
    </div>
  );
}
