import { env } from "../../shared/config/env.js";
import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const ONE_HOUR_MS = 60 * 60 * 1000;

export const otpSendPerPhoneLimiter = new FixedWindowLimiter(
  env.OTP_SEND_MAX_PER_PHONE_PER_HOUR,
  ONE_HOUR_MS,
);

export const otpSendPerIpLimiter = new FixedWindowLimiter(
  env.OTP_SEND_MAX_PER_IP_PER_HOUR,
  ONE_HOUR_MS,
);
