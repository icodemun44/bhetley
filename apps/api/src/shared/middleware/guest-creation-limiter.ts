import { FixedWindowLimiter } from "../rate-limit/fixed-window-limiter.js";

const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_NEW_GUESTS_PER_IP_PER_HOUR = 20;

export const guestCreationPerIpLimiter = new FixedWindowLimiter(
  MAX_NEW_GUESTS_PER_IP_PER_HOUR,
  ONE_HOUR_MS,
);
