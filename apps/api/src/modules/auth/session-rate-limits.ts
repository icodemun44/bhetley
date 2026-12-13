import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const SESSION_ACTION_WINDOW_MS = 60_000;
const SESSION_ACTION_MAX_PER_WINDOW = 20;

export const sessionActionLimiter = new FixedWindowLimiter(
  SESSION_ACTION_MAX_PER_WINDOW,
  SESSION_ACTION_WINDOW_MS,
);
