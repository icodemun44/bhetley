import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";
import { createSocketLimiter } from "../../shared/rate-limit/socket-limiter.js";

const HEARTBEAT_WINDOW_MS = 60_000;
const HEARTBEAT_MAX_PER_WINDOW = 10;
const AD_REWARD_CALLBACK_WINDOW_MS = 60_000;
const AD_REWARD_CALLBACK_MAX_PER_WINDOW = 20;

export const heartbeatLimiter = createSocketLimiter(
  "heartbeat",
  HEARTBEAT_MAX_PER_WINDOW,
  HEARTBEAT_WINDOW_MS,
);

export const adRewardCallbackLimiter = new FixedWindowLimiter(
  AD_REWARD_CALLBACK_MAX_PER_WINDOW,
  AD_REWARD_CALLBACK_WINDOW_MS,
);

const AD_REWARD_WATCH_WINDOW_MS = 60_000;
const AD_REWARD_WATCH_MAX_PER_WINDOW = 10;

export const adRewardWatchLimiter = new FixedWindowLimiter(
  AD_REWARD_WATCH_MAX_PER_WINDOW,
  AD_REWARD_WATCH_WINDOW_MS,
);
