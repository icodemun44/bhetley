import { getNepalDateKey, nepalDateKeyToUtcRange } from "@nepchat/utils";
import { AppError } from "../../shared/errors/app-error.js";
import type { AnalyticsRangeQuery } from "./schemas.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ResolvedAnalyticsRange {
  start: Date;
  end: Date;
  previousStart: Date;
  previousEnd: Date;
  label: string;
}

export function resolveAnalyticsRange(query: AnalyticsRangeQuery): ResolvedAnalyticsRange {
  const todayRange = nepalDateKeyToUtcRange(getNepalDateKey());

  let start: Date;
  let end: Date;
  let label: string;

  switch (query.range) {
    case "today":
      start = todayRange.start;
      end = todayRange.end;
      label = "Today";
      break;
    case "yesterday":
      start = new Date(todayRange.start.getTime() - DAY_MS);
      end = todayRange.start;
      label = "Yesterday";
      break;
    case "7d":
      start = new Date(todayRange.end.getTime() - 7 * DAY_MS);
      end = todayRange.end;
      label = "Last 7 days";
      break;
    case "30d":
      start = new Date(todayRange.end.getTime() - 30 * DAY_MS);
      end = todayRange.end;
      label = "Last 30 days";
      break;
    case "custom": {
      if (!query.from || !query.to) {
        throw AppError.validation("from and to are required for a custom range");
      }
      start = nepalDateKeyToUtcRange(query.from).start;
      end = nepalDateKeyToUtcRange(query.to).end;
      if (end <= start) throw AppError.validation("to must be after from");
      label = "Custom range";
      break;
    }
  }

  const durationMs = end.getTime() - start.getTime();
  const previousEnd = start;
  const previousStart = new Date(start.getTime() - durationMs);

  return { start, end, previousStart, previousEnd, label };
}
