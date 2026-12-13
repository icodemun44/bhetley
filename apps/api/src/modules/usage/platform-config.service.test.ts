import { afterEach, describe, expect, it } from "vitest";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import {
  getFreeDailySeconds,
  invalidatePlatformConfigCache,
  updateFreeDailySeconds,
} from "./platform-config.service.js";

afterEach(async () => {
  await updateFreeDailySeconds(env.FREE_DAILY_SECONDS);
});

describe("platform config", () => {
  it("reads back the seeded FREE_DAILY_SECONDS value once no admin override exists yet", async () => {
    await prisma.platformConfig.deleteMany({});
    invalidatePlatformConfigCache();
    expect(await getFreeDailySeconds()).toBe(env.FREE_DAILY_SECONDS);
  });

  it("persists an admin update without requiring a redeploy", async () => {
    await updateFreeDailySeconds(42);
    invalidatePlatformConfigCache();
    expect(await getFreeDailySeconds()).toBe(42);
  });

  it("serves reads from the in-memory cache instead of hitting the database every time", async () => {
    await updateFreeDailySeconds(99);
    expect(await getFreeDailySeconds()).toBe(99);

    await prisma.platformConfig.update({
      where: { singleton: true },
      data: { freeDailySeconds: 5 },
    });
    expect(await getFreeDailySeconds()).toBe(99);

    invalidatePlatformConfigCache();
    expect(await getFreeDailySeconds()).toBe(5);
  });
});
