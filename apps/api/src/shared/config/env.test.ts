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
});
