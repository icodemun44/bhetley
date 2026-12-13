import { z } from "zod";
import {
  MAX_COINS_PER_GIFT,
  MAX_COINS_PER_PURCHASE,
  MIN_COINS_PER_GIFT,
  MIN_COINS_PER_PURCHASE,
} from "./coin-config.js";

export const initiateCoinPurchaseSchema = z.object({
  coins: z.number().int().min(MIN_COINS_PER_PURCHASE).max(MAX_COINS_PER_PURCHASE),
});

export const coinPurchaseCallbackSchema = z.object({
  data: z.string().min(1),
});

export const coinTransactionUuidParamSchema = z.object({
  transactionUuid: z.string().min(1),
});

export const sendGiftSchema = z
  .object({
    amount: z.number().int().min(MIN_COINS_PER_GIFT).max(MAX_COINS_PER_GIFT),
    chatSessionId: z.string().min(1).optional(),
    recipientUserId: z.string().min(1).optional(),
  })
  .refine(
    (value) => (value.chatSessionId !== undefined) !== (value.recipientUserId !== undefined),
    {
      message: "Provide exactly one of chatSessionId or recipientUserId",
    },
  );

export const giftIdParamSchema = z.object({
  giftId: z.string().min(1),
});

export const coinsCursorQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
});

export type InitiateCoinPurchaseInput = z.infer<typeof initiateCoinPurchaseSchema>;
export type SendGiftRequestInput = z.infer<typeof sendGiftSchema>;
