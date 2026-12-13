import { env } from "../../shared/config/env.js";

const MAX_ACCRUAL_PER_HEARTBEAT_MS = env.HEARTBEAT_INTERVAL_SECONDS * 1000 * 2;

const lastAccrualAtByParticipant = new Map<string, number>();

export function elapsedSecondsSinceLastAccrual(
  participantId: string,
  now: number = Date.now(),
): number {
  const last = lastAccrualAtByParticipant.get(participantId);
  lastAccrualAtByParticipant.set(participantId, now);

  if (last === undefined) return 0;

  const elapsedMs = Math.min(Math.max(now - last, 0), MAX_ACCRUAL_PER_HEARTBEAT_MS);
  return Math.floor(elapsedMs / 1000);
}

export function resetAccrualClock(): void {
  lastAccrualAtByParticipant.clear();
}
