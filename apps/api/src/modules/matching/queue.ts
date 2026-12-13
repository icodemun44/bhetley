import { ChatMode, type Interest, type NepalCity } from "@nepchat/types";

export const ALL_CHAT_MODES: readonly ChatMode[] = [ChatMode.Video, ChatMode.Text];

export interface QueueEntry {
  socketId: string;
  participantId: string;
  mode: ChatMode;
  joinedAt: number;
  interests: Interest[];
  city: NepalCity | null;
}

const queues = new Map<ChatMode, QueueEntry[]>();

function queueFor(mode: ChatMode): QueueEntry[] {
  let queue = queues.get(mode);
  if (!queue) {
    queue = [];
    queues.set(mode, queue);
  }
  return queue;
}

export function enqueue(entry: QueueEntry): void {
  const queue = queueFor(entry.mode);
  if (queue.some((existing) => existing.socketId === entry.socketId)) return;
  queue.push(entry);
}

export function enqueueFront(entry: QueueEntry): void {
  const queue = queueFor(entry.mode);
  if (queue.some((existing) => existing.socketId === entry.socketId)) return;
  queue.unshift(entry);
}

export function dequeueBySocketId(mode: ChatMode, socketId: string): QueueEntry | null {
  const queue = queueFor(mode);
  const index = queue.findIndex((entry) => entry.socketId === socketId);
  if (index === -1) return null;
  return queue.splice(index, 1)[0] ?? null;
}

export function removeFromAllQueues(socketId: string): void {
  for (const mode of ALL_CHAT_MODES) {
    dequeueBySocketId(mode, socketId);
  }
}

export function findQueueEntry(socketId: string): QueueEntry | null {
  for (const mode of ALL_CHAT_MODES) {
    const found = queueFor(mode).find((entry) => entry.socketId === socketId);
    if (found) return found;
  }
  return null;
}

export function positionInQueue(mode: ChatMode, socketId: string): number | null {
  const index = queueFor(mode).findIndex((entry) => entry.socketId === socketId);
  return index === -1 ? null : index + 1;
}

export function queueSnapshot(mode: ChatMode): QueueEntry[] {
  return [...queueFor(mode)];
}

export function clearMode(mode: ChatMode): QueueEntry[] {
  const queue = queueFor(mode);
  const drained = [...queue];
  queue.length = 0;
  return drained;
}
