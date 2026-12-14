export const NEPAL_TIME_ZONE = "Asia/Kathmandu";

const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: NEPAL_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getNepalDateKey(at: Date = new Date()): string {
  return dateKeyFormatter.format(at);
}

export function isSameNepalDay(a: Date, b: Date): boolean {
  return getNepalDateKey(a) === getNepalDateKey(b);
}

export interface UtcRange {
  start: Date;
  end: Date;
}

const NEPAL_UTC_OFFSET = "+05:45";

export function nepalDateKeyToUtcRange(dateKey: string): UtcRange {
  const start = new Date(`${dateKey}T00:00:00.000${NEPAL_UTC_OFFSET}`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

export function daysBetweenNepalDateKeys(fromDateKey: string, toDateKey: string): number {
  const fromStart = nepalDateKeyToUtcRange(fromDateKey).start;
  const toStart = nepalDateKeyToUtcRange(toDateKey).start;
  return Math.round((toStart.getTime() - fromStart.getTime()) / (24 * 60 * 60 * 1000));
}
