import { env } from "../../shared/config/env.js";

interface MatchRecord {
  partnerId: string;
  matchedAt: number;
}

const history = new Map<string, MatchRecord[]>();

function addRecord(participantId: string, partnerId: string): void {
  const records = history.get(participantId) ?? [];
  records.push({ partnerId, matchedAt: Date.now() });
  while (records.length > env.RECENTLY_MATCHED_EXCLUSION_COUNT) records.shift();
  history.set(participantId, records);
}

export function recordMatch(participantAId: string, participantBId: string): void {
  addRecord(participantAId, participantBId);
  addRecord(participantBId, participantAId);
}

export function isRecentlyMatched(participantAId: string, participantBId: string): boolean {
  const records = history.get(participantAId);
  if (!records) return false;
  const cutoff = Date.now() - env.RECENTLY_MATCHED_EXCLUSION_WINDOW_MS;
  return records.some(
    (record) => record.partnerId === participantBId && record.matchedAt >= cutoff,
  );
}

export function clearRecentlyMatchedHistory(): void {
  history.clear();
}
