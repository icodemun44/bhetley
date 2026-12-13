import { env } from "../../shared/config/env.js";

export const MIN_COINS_PER_PURCHASE = 10;
export const MAX_COINS_PER_PURCHASE = 100_000;
export const MIN_COINS_PER_GIFT = 1;
export const MAX_COINS_PER_GIFT = 100_000;

export function getCoinPriceNpr(coins: number): number {
  return coins * env.COIN_TO_NPR_RATE;
}
