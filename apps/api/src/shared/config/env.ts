import { config as loadDotenv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const API_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

loadDotenv({ path: resolve(API_ROOT, ".env"), quiet: true });

export const OtpProvider = {
  Mock: "mock",
  Sparrow: "sparrow",
} as const;

export const TURNSTILE_ALWAYS_PASS_TEST_SECRET = "1x0000000000000000000000000000000AA";

const base64EncryptionKey = z
  .string()
  .refine((value) => Buffer.from(value, "base64").byteLength === 32, {
    message: "must be a base64-encoded 32-byte key (e.g. `openssl rand -base64 32`)",
  });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

  DATABASE_URL: z.string().url(),

  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL: z.string().default("30d"),

  ALLOWED_ORIGINS: z
    .string()
    .default("http://localhost:3000,http://localhost:5173")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),

  OTP_PROVIDER: z.enum([OtpProvider.Mock, OtpProvider.Sparrow]).default(OtpProvider.Mock),
  OTP_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_SEND_MAX_PER_PHONE_PER_HOUR: z.coerce.number().int().positive().default(3),
  OTP_SEND_MAX_PER_IP_PER_HOUR: z.coerce.number().int().positive().default(10),
  SPARROW_API_TOKEN: z.string().optional(),

  HASH_SECRET: z.string().min(32, "HASH_SECRET must be at least 32 characters"),
  PHONE_ENCRYPTION_KEY: base64EncryptionKey,
  GUEST_COOKIE_SECRET: z.string().min(32, "GUEST_COOKIE_SECRET must be at least 32 characters"),
  TURNSTILE_SECRET_KEY: z.string().default(TURNSTILE_ALWAYS_PASS_TEST_SECRET),

  ADMIN_BOOTSTRAP_PHONE: z.string().optional(),

  FREE_DAILY_SECONDS: z.coerce.number().int().positive().default(7200),
  HEARTBEAT_INTERVAL_SECONDS: z.coerce.number().int().positive().default(20),
  PLATFORM_CONFIG_CACHE_TTL_MS: z.coerce.number().int().positive().default(30_000),
  AD_REWARD_SIGNING_SECRET: z
    .string()
    .min(32, "AD_REWARD_SIGNING_SECRET must be at least 32 characters"),

  FEATURE_TEXT_CHAT: z.stringbool().default(false),
  FEATURE_ADS: z.stringbool().default(false),
  FEATURE_FORCE_TURN_RELAY: z.stringbool().default(true),

  RECENTLY_MATCHED_EXCLUSION_COUNT: z.coerce.number().int().positive().default(10),
  RECENTLY_MATCHED_EXCLUSION_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 1000),
  MATCHING_PAIRING_INTERVAL_MS: z.coerce.number().int().positive().default(1000),
  GRACEFUL_SHUTDOWN_DRAIN_MS: z.coerce.number().int().positive().default(5000),

  TURN_HOST: z.string().default("127.0.0.1"),
  TURN_PORT: z.coerce.number().int().positive().default(3478),
  TURN_TLS_PORT: z.coerce.number().int().positive().optional(),
  TURN_STATIC_AUTH_SECRET: z
    .string()
    .min(32, "TURN_STATIC_AUTH_SECRET must be at least 32 characters"),
  TURN_CREDENTIAL_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  STUN_URLS: z
    .string()
    .default("stun:stun.l.google.com:19302")
    .transform((value) =>
      value
        .split(",")
        .map((url) => url.trim())
        .filter(Boolean),
    ),

  SENTRY_DSN: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function withoutBlankValues(source: NodeJS.ProcessEnv): Record<string, string> {
  const cleaned: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined && value !== "") cleaned[key] = value;
  }
  return cleaned;
}

function loadEnv(): Env {
  const parsed = envSchema.safeParse(withoutBlankValues(process.env));

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  if (parsed.data.OTP_PROVIDER === OtpProvider.Sparrow && !parsed.data.SPARROW_API_TOKEN) {
    throw new Error("SPARROW_API_TOKEN is required when OTP_PROVIDER=sparrow");
  }

  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.TURNSTILE_SECRET_KEY === TURNSTILE_ALWAYS_PASS_TEST_SECRET
  ) {
    throw new Error("TURNSTILE_SECRET_KEY must be a real secret in production");
  }

  if (parsed.data.NODE_ENV === "production" && parsed.data.OTP_PROVIDER === OtpProvider.Mock) {
    throw new Error("OTP_PROVIDER must not be mock in production");
  }

  return parsed.data;
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
