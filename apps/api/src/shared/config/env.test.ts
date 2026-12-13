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
  it("refuses to boot with OTP_PROVIDER=mock in production", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      OTP_PROVIDER: "mock",
      TURNSTILE_SECRET_KEY: "a-real-production-secret",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain("OTP_PROVIDER must not be mock in production");
  });

  it("refuses to boot with the always-pass Turnstile secret in production", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      OTP_PROVIDER: "sparrow",
      SPARROW_API_TOKEN: "token",
      TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
    });
    expect(result.failed).toBe(true);
    expect(result.stderr).toContain("TURNSTILE_SECRET_KEY must be a real secret in production");
  });

  it("boots in development with the mock provider and default Turnstile secret", () => {
    const result = bootWithEnv({ NODE_ENV: "development" });
    expect(result.failed).toBe(false);
  });

  it("refuses to boot with ESEWA_MODE=sandbox in production", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      OTP_PROVIDER: "sparrow",
      SPARROW_API_TOKEN: "token",
      TURNSTILE_SECRET_KEY: "a-real-production-secret",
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
      OTP_PROVIDER: "sparrow",
      SPARROW_API_TOKEN: "token",
      TURNSTILE_SECRET_KEY: "a-real-production-secret",
      ESEWA_MODE: "production",
      ESEWA_PRODUCT_CODE: "REAL_MERCHANT_CODE",
      ESEWA_SECRET_KEY: "a-real-esewa-secret-key",
      GOOGLE_OAUTH_MODE: "live",
      GOOGLE_OAUTH_CLIENT_ID: "real-client-id",
      GOOGLE_OAUTH_CLIENT_SECRET: "real-client-secret",
    });
    expect(result.failed).toBe(false);
  });

  it("refuses to boot with GOOGLE_OAUTH_MODE=mock in production", () => {
    const result = bootWithEnv({
      NODE_ENV: "production",
      OTP_PROVIDER: "sparrow",
      SPARROW_API_TOKEN: "token",
      TURNSTILE_SECRET_KEY: "a-real-production-secret",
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
});
