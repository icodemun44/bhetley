import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const ENV_MODULE_URL = pathToFileURL(
  resolve(dirname(fileURLToPath(import.meta.url)), "env.ts"),
).href;

function bootWithEnv(overrides: Record<string, string>): { failed: boolean; stderr: string } {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "-e", `import(${JSON.stringify(ENV_MODULE_URL)})`],
    {
      env: { ...process.env, ...overrides },
      encoding: "utf8",
    },
  );

  return { failed: result.status !== 0, stderr: result.stderr };
}

describe("production environment guards", () => {
  it("boots in development with defaults", () => {
    const result = bootWithEnv({ NODE_ENV: "development" });
    expect(result.failed).toBe(false);
  });

  it("refuses to boot with ESEWA_MODE=sandbox in production", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      ESEWA_MODE: "sandbox",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain("ESEWA_MODE must not be sandbox in production");
  });

  it("refuses to boot with ESEWA_MODE=production but no product code or secret key", () => {
    const result = bootWithEnv({
      NODE_ENV: "development",
      ESEWA_MODE: "production",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain(
      "ESEWA_PRODUCT_CODE and ESEWA_SECRET_KEY are required when ESEWA_MODE=production",
    );
  });

  it("boots with ESEWA_MODE=production once both credentials are set", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      ESEWA_MODE: "production",
      ESEWA_PRODUCT_CODE: "REAL_MERCHANT_CODE",
      ESEWA_SECRET_KEY: "a-real-esewa-secret-key",
      GOOGLE_OAUTH_MODE: "live",
      GOOGLE_OAUTH_CLIENT_ID: "real-client-id",
      GOOGLE_OAUTH_CLIENT_SECRET: "real-client-secret",
      MODERATION_FRAME_PROVIDER: "onnx",
      NSFW_MODEL_PATH: "/etc/bhetly/nsfw-model.onnx",
      REDIS_URL: "redis://redis.internal:6379",
      REALTIME_DRIVER: "",
    });
    expect(result.failed).toBe(false);
  });

  it("refuses to boot in production without REDIS_URL", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      ESEWA_MODE: "production",
      ESEWA_PRODUCT_CODE: "REAL_MERCHANT_CODE",
      ESEWA_SECRET_KEY: "a-real-esewa-secret-key",
      GOOGLE_OAUTH_MODE: "live",
      GOOGLE_OAUTH_CLIENT_ID: "real-client-id",
      GOOGLE_OAUTH_CLIENT_SECRET: "real-client-secret",
      MODERATION_FRAME_PROVIDER: "onnx",
      NSFW_MODEL_PATH: "/etc/bhetly/nsfw-model.onnx",
      REDIS_URL: "",
      REALTIME_DRIVER: "",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain("REDIS_URL is required in production");
  });

  it("refuses to boot with REALTIME_DRIVER=redis but no REDIS_URL", () => {
    const result = bootWithEnv({
      NODE_ENV: "development",
      REALTIME_DRIVER: "redis",
      REDIS_URL: "",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain("REDIS_URL is required when REALTIME_DRIVER=redis");
  });

  it("refuses to boot with GOOGLE_OAUTH_MODE=mock in production", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      ESEWA_MODE: "production",
      ESEWA_PRODUCT_CODE: "REAL_MERCHANT_CODE",
      ESEWA_SECRET_KEY: "a-real-esewa-secret-key",
      GOOGLE_OAUTH_MODE: "mock",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain("GOOGLE_OAUTH_MODE must not be mock in production");
  });

  it("refuses to boot with GOOGLE_OAUTH_MODE=live but no client id or secret", () => {
    const result = bootWithEnv({
      NODE_ENV: "development",
      GOOGLE_OAUTH_MODE: "live",
      GOOGLE_OAUTH_CLIENT_ID: "",
      GOOGLE_OAUTH_CLIENT_SECRET: "",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain(
      "GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are required when GOOGLE_OAUTH_MODE=live",
    );
  });

  it("refuses to boot with MODERATION_FRAME_PROVIDER=mock in production", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      ESEWA_MODE: "production",
      ESEWA_PRODUCT_CODE: "REAL_MERCHANT_CODE",
      ESEWA_SECRET_KEY: "a-real-esewa-secret-key",
      GOOGLE_OAUTH_MODE: "live",
      GOOGLE_OAUTH_CLIENT_ID: "real-client-id",
      GOOGLE_OAUTH_CLIENT_SECRET: "real-client-secret",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain("MODERATION_FRAME_PROVIDER must not be mock in production");
  });

  it("refuses to boot with MODERATION_FRAME_PROVIDER=onnx but no NSFW_MODEL_PATH", () => {
    const result = bootWithEnv({
      NODE_ENV: "development",
      MODERATION_FRAME_PROVIDER: "onnx",
      NSFW_MODEL_PATH: "",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain(
      "NSFW_MODEL_PATH is required when MODERATION_FRAME_PROVIDER=onnx",
    );
  });

  it("refuses to boot with STORAGE_DRIVER=r2 but incomplete R2 config", () => {
    const result = bootWithEnv({
      NODE_ENV: "development",
      STORAGE_DRIVER: "r2",
      R2_ACCOUNT_ID: "an-account-id",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain(
      "R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL_BASE are all required when STORAGE_DRIVER=r2",
    );
  });

  it("boots with STORAGE_DRIVER=r2 once every R2 credential is set", () => {
    const result = bootWithEnv({
      NODE_ENV: "development",
      STORAGE_DRIVER: "r2",
      R2_ACCOUNT_ID: "an-account-id",
      R2_ACCESS_KEY_ID: "an-access-key-id",
      R2_SECRET_ACCESS_KEY: "a-secret-access-key",
      R2_BUCKET_NAME: "bhetly-badges",
      R2_PUBLIC_URL_BASE: "https://badges.example.com",
    });
    expect(result.failed).toBe(false);
  });
});
