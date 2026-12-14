import path from "node:path";
import { readFile, rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { env } from "../config/env.js";
import { LocalDiskStorageDriver } from "./storage-driver.js";

const uploadDir = path.resolve(process.cwd(), env.LOCAL_STORAGE_DIR);

afterEach(async () => {
  await rm(uploadDir, { recursive: true, force: true });
});

describe("LocalDiskStorageDriver", () => {
  it("writes the buffer under LOCAL_STORAGE_DIR and returns a matching public URL", async () => {
    const driver = new LocalDiskStorageDriver();
    const buffer = Buffer.from("fake-png-bytes");

    const url = await driver.upload(buffer, "image/png", "png");

    expect(url).toMatch(/\/uploads\/[0-9a-f-]{36}\.png$/);
    const fileName = url.split("/").at(-1) as string;
    const written = await readFile(path.join(uploadDir, fileName));
    expect(written.equals(buffer)).toBe(true);
  });

  it("gives each upload a distinct file name", async () => {
    const driver = new LocalDiskStorageDriver();
    const buffer = Buffer.from("fake-jpeg-bytes");

    const [first, second] = await Promise.all([
      driver.upload(buffer, "image/jpeg", "jpg"),
      driver.upload(buffer, "image/jpeg", "jpg"),
    ]);

    expect(first).not.toBe(second);
  });
});
