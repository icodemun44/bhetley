import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const GOOGLE_OAUTH_WINDOW_MS = 60 * 60 * 1000;
const GOOGLE_OAUTH_MAX_PER_IP_PER_HOUR = 20;

export const googleOAuthPerIpLimiter = new FixedWindowLimiter(
  GOOGLE_OAUTH_MAX_PER_IP_PER_HOUR,
  GOOGLE_OAUTH_WINDOW_MS,
);
