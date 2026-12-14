import pino from "pino";
import { env, isProduction, isTest } from "./config/env.js";

const REDACTED_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "res.headers['set-cookie']",
  "*.phone",
  "*.code",
  "*.otp",
  "*.token",
  "*.secret",
  "*.signature",
];

const usePrettyTransport = !isProduction && !isTest && Boolean(process.stdout.isTTY);

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: { paths: REDACTED_PATHS, censor: "[redacted]" },
  ...(usePrettyTransport ? { transport: { target: "pino-pretty" } } : {}),
});
