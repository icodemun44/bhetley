import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const FRAME_SAMPLE_WINDOW_MS = 60_000;
const FRAME_SAMPLE_MAX_PER_WINDOW = 12;

export const frameSampleLimiter = new FixedWindowLimiter(
  FRAME_SAMPLE_MAX_PER_WINDOW,
  FRAME_SAMPLE_WINDOW_MS,
);
