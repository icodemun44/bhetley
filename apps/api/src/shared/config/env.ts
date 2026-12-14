import { config as loadDotenv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const API_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

loadDotenv({ path: resolve(API_ROOT, ".env"), quiet: true });

export const EsewaMode = {
  Sandbox: "sandbox",
  Production: "production",
} as const;

export const ESEWA_SANDBOX_PRODUCT_CODE = "EPAYTEST";
export const ESEWA_SANDBOX_SECRET_KEY = "8gBm/:&EnhH.1/q";

export const GoogleOAuthMode = {
  Mock: "mock",
  Live: "live",
} as const;

export const ModerationFrameProvider = {
  Mock: "mock",
  Onnx: "onnx",
} as const;

export const TurnProvider = {
  SelfHosted: "self-hosted",
  Metered: "metered",
} as const;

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

  REDIS_URL: z.string().url().optional(),
  REDIS_KEY_PREFIX: z.string().default("bhetly:"),
  REALTIME_DRIVER: z.enum(["redis", "memory"]).optional(),
  API_INSTANCE_COUNT: z.coerce.number().int().positive().default(1),
  PRESENCE_TTL_SECONDS: z.coerce.number().int().positive().default(90),
  MATCH_STATE_TTL_SECONDS: z.coerce.number().int().positive().default(7200),
  MATCHING_TICK_LOCK_TTL_MS: z.coerce.number().int().positive().default(5000),
  QUEUE_ENTRY_TTL_SECONDS: z.coerce.number().int().positive().default(120),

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

  WEB_APP_URL: z.string().url().default("http://localhost:3000"),
  ADMIN_APP_URL: z.string().url().default("http://localhost:5173"),
  API_BASE_URL: z.string().url().default("http://localhost:4000"),

  HASH_SECRET: z.string().min(32, "HASH_SECRET must be at least 32 characters"),
  PII_ENCRYPTION_KEY: base64EncryptionKey,
  GUEST_COOKIE_SECRET: z.string().min(32, "GUEST_COOKIE_SECRET must be at least 32 characters"),

  ADMIN_BOOTSTRAP_EMAIL: z.string().email().optional(),
  ADMIN_INVITE_TTL_DAYS: z.coerce.number().int().positive().default(7),

  FREE_DAILY_SECONDS: z.coerce.number().int().positive().default(7200),
  HEARTBEAT_INTERVAL_SECONDS: z.coerce.number().int().positive().default(20),
  PLATFORM_CONFIG_CACHE_TTL_MS: z.coerce.number().int().positive().default(30_000),
  QUEST_CONTENT_CACHE_TTL_MS: z.coerce.number().int().positive().default(30_000),

  STORAGE_DRIVER: z.enum(["local", "r2"]).optional(),
  LOCAL_STORAGE_DIR: z.string().default("uploads"),
  LOCAL_STORAGE_PUBLIC_URL_BASE: z.string().url().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_PUBLIC_URL_BASE: z.string().url().optional(),
  AD_REWARD_SIGNING_SECRET: z
    .string()
    .min(32, "AD_REWARD_SIGNING_SECRET must be at least 32 characters"),
  AD_REWARD_SECONDS: z.coerce.number().int().positive().default(300),
  AD_REWARD_MAX_PER_DAY: z.coerce.number().int().positive().default(5),

  FEATURE_TEXT_CHAT: z.stringbool().default(false),
  FEATURE_ADS: z.stringbool().default(false),
  FEATURE_FORCE_TURN_RELAY: z.stringbool().default(false),

  RECENTLY_MATCHED_EXCLUSION_COUNT: z.coerce.number().int().positive().default(10),
  RECENTLY_MATCHED_EXCLUSION_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 1000),
  MATCHING_PAIRING_INTERVAL_MS: z.coerce.number().int().positive().default(1000),
  MATCHING_PREFERENCE_RELAX_WINDOW_MS: z.coerce.number().int().positive().default(8000),
  GRACEFUL_SHUTDOWN_DRAIN_MS: z.coerce.number().int().positive().default(5000),

  TURN_PROVIDER: z
    .enum([TurnProvider.SelfHosted, TurnProvider.Metered])
    .default(TurnProvider.SelfHosted),
  TURN_HOST: z.string().default("127.0.0.1"),
  TURN_PORT: z.coerce.number().int().positive().default(3478),
  TURN_TLS_PORT: z.coerce.number().int().positive().optional(),
  TURN_STATIC_AUTH_SECRET: z
    .string()
    .min(32, "TURN_STATIC_AUTH_SECRET must be at least 32 characters")
    .optional(),
  TURN_CREDENTIAL_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  METERED_APP_NAME: z.string().optional(),
  METERED_API_KEY: z.string().optional(),
  STUN_URLS: z
    .string()
    .default("stun:stun.l.google.com:19302")
    .transform((value) =>
      value
        .split(",")
        .map((url) => url.trim())
        .filter(Boolean),
    ),

  ESEWA_MODE: z.enum([EsewaMode.Sandbox, EsewaMode.Production]).default(EsewaMode.Sandbox),
  ESEWA_PRODUCT_CODE: z.string().optional(),
  ESEWA_SECRET_KEY: z.string().optional(),
  SUBSCRIPTION_PREMIUM_MONTHLY_PRICE_NPR: z.coerce.number().int().positive().default(350),
  PAYMENT_ATTEMPT_EXPIRY_MINUTES: z.coerce.number().int().positive().default(30),
  COIN_TO_NPR_RATE: z.coerce.number().int().positive().default(1),

  GOOGLE_OAUTH_MODE: z
    .enum([GoogleOAuthMode.Mock, GoogleOAuthMode.Live])
    .default(GoogleOAuthMode.Mock),
  GOOGLE_OAUTH_CLIENT_ID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().optional(),
  OAUTH_STATE_SIGNING_SECRET: z
    .string()
    .min(32, "OAUTH_STATE_SIGNING_SECRET must be at least 32 characters"),
  DEV_ASSUMED_COUNTRY_CODE: z.string().length(2).default("NP"),

  MODERATION_FRAME_PROVIDER: z
    .enum([ModerationFrameProvider.Mock, ModerationFrameProvider.Onnx])
    .default(ModerationFrameProvider.Mock),
  NSFW_MODEL_PATH: z.string().optional(),
  MODERATION_FRAME_FLAG_THRESHOLD: z.coerce.number().min(0).max(1).default(0.85),
  MODERATION_NEW_PARTICIPANT_SESSION_THRESHOLD: z.coerce.number().int().positive().default(3),
  MODERATION_NEW_PARTICIPANT_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0.5),
  MODERATION_REPORTED_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(1),
  MODERATION_BASELINE_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0.05),
  MODERATION_SAMPLE_EXPECTED_WITHIN_MS: z.coerce.number().int().positive().default(45_000),
  MODERATION_FRAME_SAMPLE_MAX_BYTES: z.coerce.number().int().positive().default(300_000),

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

  if (parsed.data.NODE_ENV === "production" && parsed.data.ESEWA_MODE === EsewaMode.Sandbox) {
    throw new Error("ESEWA_MODE must not be sandbox in production");
  }

  if (
    parsed.data.ESEWA_MODE === EsewaMode.Production &&
    (!parsed.data.ESEWA_PRODUCT_CODE || !parsed.data.ESEWA_SECRET_KEY)
  ) {
    throw new Error(
      "ESEWA_PRODUCT_CODE and ESEWA_SECRET_KEY are required when ESEWA_MODE=production",
    );
  }

  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.GOOGLE_OAUTH_MODE === GoogleOAuthMode.Mock
  ) {
    throw new Error("GOOGLE_OAUTH_MODE must not be mock in production");
  }

  if (
    parsed.data.GOOGLE_OAUTH_MODE === GoogleOAuthMode.Live &&
    (!parsed.data.GOOGLE_OAUTH_CLIENT_ID || !parsed.data.GOOGLE_OAUTH_CLIENT_SECRET)
  ) {
    throw new Error(
      "GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are required when GOOGLE_OAUTH_MODE=live",
    );
  }

  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.MODERATION_FRAME_PROVIDER === ModerationFrameProvider.Mock
  ) {
    throw new Error("MODERATION_FRAME_PROVIDER must not be mock in production");
  }

  if (
    parsed.data.MODERATION_FRAME_PROVIDER === ModerationFrameProvider.Onnx &&
    !parsed.data.NSFW_MODEL_PATH
  ) {
    throw new Error("NSFW_MODEL_PATH is required when MODERATION_FRAME_PROVIDER=onnx");
  }

  if (
    parsed.data.TURN_PROVIDER === TurnProvider.SelfHosted &&
    !parsed.data.TURN_STATIC_AUTH_SECRET
  ) {
    throw new Error("TURN_STATIC_AUTH_SECRET is required when TURN_PROVIDER=self-hosted");
  }

  if (parsed.data.REALTIME_DRIVER === "redis" && !parsed.data.REDIS_URL) {
    throw new Error("REDIS_URL is required when REALTIME_DRIVER=redis");
  }

  const effectiveRealtimeDriver =
    parsed.data.REALTIME_DRIVER ?? (parsed.data.REDIS_URL ? "redis" : "memory");

  if (parsed.data.NODE_ENV === "production" && effectiveRealtimeDriver === "memory") {
    throw new Error(
      "REDIS_URL is required in production - the in-memory realtime driver is single-instance only and loses all queue, match, and presence state on restart",
    );
  }

  if (
    parsed.data.TURN_PROVIDER === TurnProvider.Metered &&
    (!parsed.data.METERED_APP_NAME || !parsed.data.METERED_API_KEY)
  ) {
    throw new Error("METERED_APP_NAME and METERED_API_KEY are required when TURN_PROVIDER=metered");
  }

  if (
    parsed.data.STORAGE_DRIVER === "r2" &&
    (!parsed.data.R2_ACCOUNT_ID ||
      !parsed.data.R2_ACCESS_KEY_ID ||
      !parsed.data.R2_SECRET_ACCESS_KEY ||
      !parsed.data.R2_BUCKET_NAME ||
      !parsed.data.R2_PUBLIC_URL_BASE)
  ) {
    throw new Error(
      "R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL_BASE are all required when STORAGE_DRIVER=r2",
    );
  }

  return parsed.data;
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";

export const realtimeDriver: "redis" | "memory" =
  env.REALTIME_DRIVER ?? (env.REDIS_URL ? "redis" : "memory");
export const isRedisRealtime = realtimeDriver === "redis";

export const isCrossSiteDeployment =
  new URL(env.WEB_APP_URL).hostname !== new URL(env.API_BASE_URL).hostname;

export const storageDriver: "local" | "r2" = env.STORAGE_DRIVER ?? "local";
export const isR2Storage = storageDriver === "r2";
