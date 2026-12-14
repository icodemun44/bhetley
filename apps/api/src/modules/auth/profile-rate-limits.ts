import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const UPDATE_PROFILE_WINDOW_MS = 60_000;
const UPDATE_PROFILE_MAX_PER_WINDOW = 5;

export const updateProfileLimiter = new FixedWindowLimiter(
  UPDATE_PROFILE_MAX_PER_WINDOW,
  UPDATE_PROFILE_WINDOW_MS,
);
