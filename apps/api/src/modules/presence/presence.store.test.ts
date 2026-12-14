import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeRedis } from "../../shared/redis/redis.client.js";
import { flushTestRedis, redisTestsEnabled } from "../../shared/redis/redis.test-helpers.js";
import { MemoryPresenceStore, RedisPresenceStore, type PresenceStore } from "./presence.store.js";

function presenceContract(name: string, makeStore: () => PresenceStore): void {
  describe(name, () => {
    let store: PresenceStore;

    beforeEach(async () => {
      await flushTestRedis();
      store = makeStore();
      await store.reset();
    });

    it("reports a participant online after markOnline and offline after markOffline", async () => {
      expect(await store.isOnline("p1")).toBe(false);
      await store.markOnline("p1", "socket-1");
      expect(await store.isOnline("p1")).toBe(true);
      await store.markOffline("p1", "socket-1");
      expect(await store.isOnline("p1")).toBe(false);
    });

    it("keeps a participant online when a stale socket calls markOffline after reconnect", async () => {
      await store.markOnline("p1", "socket-old");
      await store.markOnline("p1", "socket-new");
      await store.markOffline("p1", "socket-old");
      expect(await store.isOnline("p1")).toBe(true);
    });

    it("expires presence once heartbeats stop", async () => {
      await store.markOnline("p1", "socket-1");
      await new Promise((resolve) => setTimeout(resolve, 1300));
      expect(await store.isOnline("p1")).toBe(false);
    });

    it("stays online while heartbeats keep arriving", async () => {
      await store.markOnline("p1", "socket-1");
      await new Promise((resolve) => setTimeout(resolve, 700));
      await store.heartbeat("p1", "socket-1");
      await new Promise((resolve) => setTimeout(resolve, 700));
      expect(await store.isOnline("p1")).toBe(true);
    });
  });
}

presenceContract("MemoryPresenceStore", () => new MemoryPresenceStore(1));

if (redisTestsEnabled) {
  presenceContract("RedisPresenceStore", () => new RedisPresenceStore(1));
  afterAll(closeRedis);
}
