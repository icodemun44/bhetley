import { createSocketLimiter } from "../../shared/rate-limit/socket-limiter.js";

const QUEUE_ACTION_WINDOW_MS = 10_000;
const QUEUE_ACTION_MAX_PER_WINDOW = 20;
const REPORT_WINDOW_MS = 60 * 60 * 1000;
const REPORT_MAX_PER_WINDOW = 5;

export const queueActionLimiter = createSocketLimiter(
  "queue-action",
  QUEUE_ACTION_MAX_PER_WINDOW,
  QUEUE_ACTION_WINDOW_MS,
);

export const reportLimiter = createSocketLimiter("report", REPORT_MAX_PER_WINDOW, REPORT_WINDOW_MS);
