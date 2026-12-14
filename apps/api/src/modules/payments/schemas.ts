import { z } from "zod";
import { citySchema } from "../matching/schemas.js";
import { PURCHASABLE_SUBSCRIPTION_PLANS } from "./plan-config.js";

export const initiatePaymentSchema = z.object({
  plan: z.enum(PURCHASABLE_SUBSCRIPTION_PLANS),
});

export const setTargetCitySchema = z.object({
  city: citySchema.nullable(),
});

export const paymentCallbackSchema = z.object({
  data: z.string().min(1),
});

export const transactionUuidParamSchema = z.object({
  transactionUuid: z.string().min(1),
});

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type PaymentCallbackInput = z.infer<typeof paymentCallbackSchema>;
