import type { ChatMode } from "@nepchat/types";

export interface ActivePair {
  sessionId: string;
  mode: ChatMode;
  socketIdA: string;
  socketIdB: string;
  participantIdA: string;
  participantIdB: string;
}

const pairsBySocketId = new Map<string, ActivePair>();

export function registerPair(pair: ActivePair): void {
  pairsBySocketId.set(pair.socketIdA, pair);
  pairsBySocketId.set(pair.socketIdB, pair);
}

export function getActivePair(socketId: string): ActivePair | null {
  return pairsBySocketId.get(socketId) ?? null;
}

export function clearPair(socketId: string): ActivePair | null {
  const pair = pairsBySocketId.get(socketId);
  if (!pair) return null;
  pairsBySocketId.delete(pair.socketIdA);
  pairsBySocketId.delete(pair.socketIdB);
  return pair;
}

export function allActivePairs(): ActivePair[] {
  return [...new Set(pairsBySocketId.values())];
}
