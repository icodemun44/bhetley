import { z } from "zod";
import { isNepalMobileNumber } from "@nepchat/utils";

const nepalPhoneSchema = z
  .string()
  .min(1, "Phone number is required")
  .refine(isNepalMobileNumber, "Enter a valid Nepali mobile number");

export const sendOtpSchema = z.object({
  phone: nepalPhoneSchema,
  turnstileToken: z.string().min(1, "Verification challenge is required"),
});

export const verifyOtpSchema = z.object({
  phone: nepalPhoneSchema,
  code: z.string().length(6, "Enter the 6-digit code").regex(/^\d+$/, "Enter the 6-digit code"),
  tosAccepted: z.boolean().optional(),
  ageAttested: z.boolean().optional(),
});

export type SendOtpInput = z.infer<typeof sendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
