import { createSocketLimiter } from "../../shared/rate-limit/socket-limiter.js";

const SIGNALING_WINDOW_MS = 10_000;
const SIGNALING_MAX_PER_WINDOW = 100;

export const signalingLimiter = createSocketLimiter(
  "signaling",
  SIGNALING_MAX_PER_WINDOW,
  SIGNALING_WINDOW_MS,
);
