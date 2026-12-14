import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const FOLLOW_ACTION_WINDOW_MS = 60_000;
const FOLLOW_ACTION_MAX_PER_WINDOW = 30;
const DM_SEND_WINDOW_MS = 60_000;
const DM_SEND_MAX_PER_WINDOW = 30;

export const followActionLimiter = new FixedWindowLimiter(
  FOLLOW_ACTION_MAX_PER_WINDOW,
  FOLLOW_ACTION_WINDOW_MS,
);

export const dmSendLimiter = new FixedWindowLimiter(DM_SEND_MAX_PER_WINDOW, DM_SEND_WINDOW_MS);
