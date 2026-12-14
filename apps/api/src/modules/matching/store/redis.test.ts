import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ChatMode } from "@bhetly/types";
import { closeRedis, getRedis } from "../../../shared/redis/redis.client.js";
import { redisKeys } from "../../../shared/redis/redis.keys.js";
import { flushTestRedis, redisTestsEnabled } from "../../../shared/redis/redis.test-helpers.js";
import { RedisMatchmakingStore } from "./redis.js";
import type { QueueEntry } from "./types.js";

function entry(socketId: string, participantId: string): QueueEntry {
  return {
    socketId,
    participantId,
    mode: ChatMode.Video,
    joinedAt: Date.now(),
    interests: [],
    city: null,
    targetCity: null,
  };
}

describe.skipIf(!redisTestsEnabled)("RedisMatchmakingStore", () => {
  const store = new RedisMatchmakingStore();

  beforeEach(flushTestRedis);
  afterAll(closeRedis);

  it("enqueues in FIFO order and reports queue position", async () => {
    await store.enqueue(entry("s1", "p1"));
    await store.enqueue(entry("s2", "p2"));

    const snapshot = await store.queueSnapshot(ChatMode.Video);
    expect(snapshot.map((e) => e.socketId)).toEqual(["s1", "s2"]);
    expect(await store.positionInQueue(ChatMode.Video, "s2")).toBe(2);
  });

  it("ignores a duplicate enqueue for the same socket", async () => {
    await store.enqueue(entry("s1", "p1"));
    await store.enqueue(entry("s1", "p1"));

    expect(await getRedis().llen(redisKeys.matchQueue(ChatMode.Video))).toBe(1);
  });

  it("drops a stale queue id whose entry payload has expired", async () => {
    await store.enqueue(entry("s1", "p1"));
    await store.enqueue(entry("s2", "p2"));
    await getRedis().del(redisKeys.matchQueueEntry("s1"));

    const snapshot = await store.queueSnapshot(ChatMode.Video);
    expect(snapshot.map((e) => e.socketId)).toEqual(["s2"]);
    expect(await getRedis().llen(redisKeys.matchQueue(ChatMode.Video))).toBe(1);
  });

  it("refreshes a live entry's ttl on every snapshot so a long wait doesn't drop it", async () => {
    await store.enqueue(entry("s1", "p1"));
    await getRedis().expire(redisKeys.matchQueueEntry("s1"), 1);

    await store.queueSnapshot(ChatMode.Video);
    await new Promise((resolve) => setTimeout(resolve, 1200));

    const snapshot = await store.queueSnapshot(ChatMode.Video);
    expect(snapshot.map((e) => e.socketId)).toEqual(["s1"]);
  });

  it("claimPair removes both sockets atomically and only succeeds once", async () => {
    await store.enqueue(entry("s1", "p1"));
    await store.enqueue(entry("s2", "p2"));

    const [first, second] = await Promise.all([
      store.claimPair(ChatMode.Video, "s1", "s2"),
      store.claimPair(ChatMode.Video, "s1", "s2"),
    ]);

    expect([first, second].filter(Boolean)).toHaveLength(1);
    expect(await store.queueSnapshot(ChatMode.Video)).toHaveLength(0);
  });

  it("claimPair fails when one socket already left the queue", async () => {
    await store.enqueue(entry("s1", "p1"));
    expect(await store.claimPair(ChatMode.Video, "s1", "s2")).toBe(false);
    expect(await store.positionInQueue(ChatMode.Video, "s1")).toBe(1);
  });
});
