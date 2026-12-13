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
