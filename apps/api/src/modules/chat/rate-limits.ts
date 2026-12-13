import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const SESSION_MESSAGE_WINDOW_MS = 10_000;
const SESSION_MESSAGE_MAX_PER_WINDOW = 20;
const DIRECT_MESSAGE_WINDOW_MS = 10_000;
const DIRECT_MESSAGE_MAX_PER_WINDOW = 20;

export const sessionMessageLimiter = new FixedWindowLimiter(
  SESSION_MESSAGE_MAX_PER_WINDOW,
  SESSION_MESSAGE_WINDOW_MS,
);

export const directMessageLimiter = new FixedWindowLimiter(
  DIRECT_MESSAGE_MAX_PER_WINDOW,
  DIRECT_MESSAGE_WINDOW_MS,
);
