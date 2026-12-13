import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const SIGNALING_WINDOW_MS = 10_000;
const SIGNALING_MAX_PER_WINDOW = 100;

export const signalingLimiter = new FixedWindowLimiter(
  SIGNALING_MAX_PER_WINDOW,
  SIGNALING_WINDOW_MS,
);
