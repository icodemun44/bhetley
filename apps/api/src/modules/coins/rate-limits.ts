import { FixedWindowLimiter } from "../../shared/rate-limit/fixed-window-limiter.js";

const COIN_PURCHASE_INITIATE_WINDOW_MS = 60_000;
const COIN_PURCHASE_INITIATE_MAX_PER_WINDOW = 5;
const COIN_PURCHASE_CALLBACK_WINDOW_MS = 60_000;
const COIN_PURCHASE_CALLBACK_MAX_PER_WINDOW = 20;
const COIN_GIFT_SEND_WINDOW_MS = 60_000;
const COIN_GIFT_SEND_MAX_PER_WINDOW = 10;
const COIN_GIFT_CLAIM_WINDOW_MS = 60_000;
const COIN_GIFT_CLAIM_MAX_PER_WINDOW = 20;

export const coinPurchaseInitiateLimiter = new FixedWindowLimiter(
  COIN_PURCHASE_INITIATE_MAX_PER_WINDOW,
  COIN_PURCHASE_INITIATE_WINDOW_MS,
);

export const coinPurchaseCallbackLimiter = new FixedWindowLimiter(
  COIN_PURCHASE_CALLBACK_MAX_PER_WINDOW,
  COIN_PURCHASE_CALLBACK_WINDOW_MS,
);

export const coinGiftSendLimiter = new FixedWindowLimiter(
  COIN_GIFT_SEND_MAX_PER_WINDOW,
  COIN_GIFT_SEND_WINDOW_MS,
);

export const coinGiftClaimLimiter = new FixedWindowLimiter(
  COIN_GIFT_CLAIM_MAX_PER_WINDOW,
  COIN_GIFT_CLAIM_WINDOW_MS,
);
