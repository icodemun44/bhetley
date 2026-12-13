import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const PAYMENT_INITIATE_WINDOW_MS = 60_000;
const PAYMENT_INITIATE_MAX_PER_WINDOW = 5;
const PAYMENT_CALLBACK_WINDOW_MS = 60_000;
const PAYMENT_CALLBACK_MAX_PER_WINDOW = 20;

export const paymentInitiateLimiter = new FixedWindowLimiter(
  PAYMENT_INITIATE_MAX_PER_WINDOW,
  PAYMENT_INITIATE_WINDOW_MS,
);

export const paymentCallbackLimiter = new FixedWindowLimiter(
  PAYMENT_CALLBACK_MAX_PER_WINDOW,
  PAYMENT_CALLBACK_WINDOW_MS,
);
