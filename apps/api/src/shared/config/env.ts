import { config as loadDotenv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const API_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

loadDotenv({ path: resolve(API_ROOT, ".env"), quiet: true });

const OtpProvider = {
  Mock: "mock",
  Sparrow: "sparrow",
} as const;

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
  SPARROW_API_TOKEN: z.string().optional(),

  ADMIN_BOOTSTRAP_PHONE: z.string().optional(),

  FREE_DAILY_SECONDS: z.coerce.number().int().positive().default(1800),
  HEARTBEAT_INTERVAL_SECONDS: z.coerce.number().int().positive().default(20),

  FEATURE_TEXT_CHAT: z.stringbool().default(false),
  FEATURE_ADS: z.stringbool().default(false),
  FEATURE_FORCE_TURN_RELAY: z.stringbool().default(true),

  SENTRY_DSN: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  if (parsed.data.OTP_PROVIDER === OtpProvider.Sparrow && !parsed.data.SPARROW_API_TOKEN) {
    throw new Error("SPARROW_API_TOKEN is required when OTP_PROVIDER=sparrow");
  }

  return parsed.data;
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
