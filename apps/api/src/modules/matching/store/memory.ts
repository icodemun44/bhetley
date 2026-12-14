import { type ChatMode } from "@nepchat/types";
import { env } from "../../../shared/config/env.js";
import {
  ALL_CHAT_MODES,
  type ActiveMatchStore,
  type ActivePair,
  type MatchmakingStore,
  type QueueEntry,
  type RecentlyMatchedStore,
} from "./types.js";

export class MemoryMatchmakingStore implements MatchmakingStore {
  private readonly queues = new Map<ChatMode, QueueEntry[]>();

  private queueFor(mode: ChatMode): QueueEntry[] {
    let queue = this.queues.get(mode);
    if (!queue) {
      queue = [];
      this.queues.set(mode, queue);
    }
    return queue;
  }

  enqueue(entry: QueueEntry): Promise<void> {
    const queue = this.queueFor(entry.mode);
    if (!queue.some((existing) => existing.socketId === entry.socketId)) queue.push(entry);
    return Promise.resolve();
  }

  enqueueFront(entry: QueueEntry): Promise<void> {
    const queue = this.queueFor(entry.mode);
    if (!queue.some((existing) => existing.socketId === entry.socketId)) queue.unshift(entry);
    return Promise.resolve();
  }

  dequeueBySocketId(mode: ChatMode, socketId: string): Promise<QueueEntry | null> {
    const queue = this.queueFor(mode);
    const index = queue.findIndex((entry) => entry.socketId === socketId);
    if (index === -1) return Promise.resolve(null);
    return Promise.resolve(queue.splice(index, 1)[0] ?? null);
  }

  async removeFromAllQueues(socketId: string): Promise<void> {
    for (const mode of ALL_CHAT_MODES) await this.dequeueBySocketId(mode, socketId);
  }

  findQueueEntry(socketId: string): Promise<QueueEntry | null> {
    for (const mode of ALL_CHAT_MODES) {
      const found = this.queueFor(mode).find((entry) => entry.socketId === socketId);
      if (found) return Promise.resolve(found);
    }
    return Promise.resolve(null);
  }

  positionInQueue(mode: ChatMode, socketId: string): Promise<number | null> {
    const index = this.queueFor(mode).findIndex((entry) => entry.socketId === socketId);
    return Promise.resolve(index === -1 ? null : index + 1);
  }

  queueSnapshot(mode: ChatMode): Promise<QueueEntry[]> {
    return Promise.resolve([...this.queueFor(mode)]);
  }

  clearMode(mode: ChatMode): Promise<QueueEntry[]> {
    const queue = this.queueFor(mode);
    const drained = [...queue];
    queue.length = 0;
    return Promise.resolve(drained);
  }

  async claimPair(mode: ChatMode, socketIdA: string, socketIdB: string): Promise<boolean> {
    const removedFirst = await this.dequeueBySocketId(mode, socketIdA);
    const removedSecond = await this.dequeueBySocketId(mode, socketIdB);
    if (removedFirst && removedSecond) return true;
    if (removedFirst) await this.enqueueFront(removedFirst);
    if (removedSecond) await this.enqueueFront(removedSecond);
    return false;
  }

  reset(): Promise<void> {
    this.queues.clear();
    return Promise.resolve();
  }
}

export class MemoryActiveMatchStore implements ActiveMatchStore {
  private readonly pairsBySocketId = new Map<string, ActivePair>();

  registerPair(pair: ActivePair): Promise<void> {
    this.pairsBySocketId.set(pair.socketIdA, pair);
    this.pairsBySocketId.set(pair.socketIdB, pair);
    return Promise.resolve();
  }

  getActivePair(socketId: string): Promise<ActivePair | null> {
    return Promise.resolve(this.pairsBySocketId.get(socketId) ?? null);
  }

  getActivePairByParticipant(participantId: string): Promise<ActivePair | null> {
    for (const pair of this.pairsBySocketId.values()) {
      if (pair.participantIdA === participantId || pair.participantIdB === participantId) {
        return Promise.resolve(pair);
      }
    }
    return Promise.resolve(null);
  }

  clearPair(socketId: string): Promise<ActivePair | null> {
    const pair = this.pairsBySocketId.get(socketId);
    if (!pair) return Promise.resolve(null);
    this.pairsBySocketId.delete(pair.socketIdA);
    this.pairsBySocketId.delete(pair.socketIdB);
    return Promise.resolve(pair);
  }

  localActivePairs(): Promise<ActivePair[]> {
    return Promise.resolve([...new Set(this.pairsBySocketId.values())]);
  }

  reset(): Promise<void> {
    this.pairsBySocketId.clear();
    return Promise.resolve();
  }
}

interface MatchRecord {
  partnerId: string;
  matchedAt: number;
}

export class MemoryRecentlyMatchedStore implements RecentlyMatchedStore {
  private readonly history = new Map<string, MatchRecord[]>();

  private addRecord(participantId: string, partnerId: string): void {
    const records = this.history.get(participantId) ?? [];
    records.push({ partnerId, matchedAt: Date.now() });
    while (records.length > env.RECENTLY_MATCHED_EXCLUSION_COUNT) records.shift();
    this.history.set(participantId, records);
  }

  recordMatch(participantAId: string, participantBId: string): Promise<void> {
    this.addRecord(participantAId, participantBId);
    this.addRecord(participantBId, participantAId);
    return Promise.resolve();
  }

  isRecentlyMatched(participantAId: string, participantBId: string): Promise<boolean> {
    const records = this.history.get(participantAId);
    if (!records) return Promise.resolve(false);
    const cutoff = Date.now() - env.RECENTLY_MATCHED_EXCLUSION_WINDOW_MS;
    return Promise.resolve(
      records.some((record) => record.partnerId === participantBId && record.matchedAt >= cutoff),
    );
  }

  reset(): Promise<void> {
    this.history.clear();
    return Promise.resolve();
  }
}
