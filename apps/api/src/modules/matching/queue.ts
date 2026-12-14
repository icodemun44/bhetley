import type { ChatMode } from "@nepchat/types";
import { matchmakingStore } from "./store/index.js";
import type { QueueEntry } from "./store/types.js";

export { ALL_CHAT_MODES } from "./store/types.js";
export type { QueueEntry } from "./store/types.js";

export const enqueue = (entry: QueueEntry): Promise<void> => matchmakingStore.enqueue(entry);

export const enqueueFront = (entry: QueueEntry): Promise<void> =>
  matchmakingStore.enqueueFront(entry);

export const dequeueBySocketId = (mode: ChatMode, socketId: string): Promise<QueueEntry | null> =>
  matchmakingStore.dequeueBySocketId(mode, socketId);

export const removeFromAllQueues = (socketId: string): Promise<void> =>
  matchmakingStore.removeFromAllQueues(socketId);

export const findQueueEntry = (socketId: string): Promise<QueueEntry | null> =>
  matchmakingStore.findQueueEntry(socketId);

export const positionInQueue = (mode: ChatMode, socketId: string): Promise<number | null> =>
  matchmakingStore.positionInQueue(mode, socketId);

export const queueSnapshot = (mode: ChatMode): Promise<QueueEntry[]> =>
  matchmakingStore.queueSnapshot(mode);

export const clearMode = (mode: ChatMode): Promise<QueueEntry[]> =>
  matchmakingStore.clearMode(mode);
