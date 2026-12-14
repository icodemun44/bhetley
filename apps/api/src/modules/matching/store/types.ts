import { ChatMode, type Interest, type NepalCity } from "@bhetly/types";

export const ALL_CHAT_MODES: readonly ChatMode[] = [ChatMode.Video, ChatMode.Text];

export interface QueueEntry {
  socketId: string;
  participantId: string;
  mode: ChatMode;
  joinedAt: number;
  interests: Interest[];
  city: NepalCity | null;
  targetCity: NepalCity | null;
}

export interface ActivePair {
  sessionId: string;
  mode: ChatMode;
  socketIdA: string;
  socketIdB: string;
  participantIdA: string;
  participantIdB: string;
}

export interface MatchmakingStore {
  enqueue(entry: QueueEntry): Promise<void>;
  enqueueFront(entry: QueueEntry): Promise<void>;
  dequeueBySocketId(mode: ChatMode, socketId: string): Promise<QueueEntry | null>;
  removeFromAllQueues(socketId: string): Promise<void>;
  findQueueEntry(socketId: string): Promise<QueueEntry | null>;
  positionInQueue(mode: ChatMode, socketId: string): Promise<number | null>;
  queueSnapshot(mode: ChatMode): Promise<QueueEntry[]>;
  clearMode(mode: ChatMode): Promise<QueueEntry[]>;
  claimPair(mode: ChatMode, socketIdA: string, socketIdB: string): Promise<boolean>;
  reset(): Promise<void>;
}

export interface ActiveMatchStore {
  registerPair(pair: ActivePair): Promise<void>;
  getActivePair(socketId: string): Promise<ActivePair | null>;
  getActivePairByParticipant(participantId: string): Promise<ActivePair | null>;
  clearPair(socketId: string): Promise<ActivePair | null>;
  localActivePairs(): Promise<ActivePair[]>;
  reset(): Promise<void>;
}

export interface RecentlyMatchedStore {
  recordMatch(participantAId: string, participantBId: string): Promise<void>;
  isRecentlyMatched(participantAId: string, participantBId: string): Promise<boolean>;
  reset(): Promise<void>;
}
