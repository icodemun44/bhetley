import { createSocketLimiter } from "../../shared/rate-limit/socket-limiter.js";

const FRAME_SAMPLE_WINDOW_MS = 60_000;
const FRAME_SAMPLE_MAX_PER_WINDOW = 12;

export const frameSampleLimiter = createSocketLimiter(
  "frame-sample",
  FRAME_SAMPLE_MAX_PER_WINDOW,
  FRAME_SAMPLE_WINDOW_MS,
);
