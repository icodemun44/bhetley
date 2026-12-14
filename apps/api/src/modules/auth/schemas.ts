import { z } from "zod";
import { OAuthReturnApp } from "@bhetly/types";
import { REFERRAL_CODE_PATTERN } from "../referrals/constants.js";

const queryBooleanSchema = z.enum(["true", "false"]).transform((value) => value === "true");

const safeReturnPathSchema = z
  .string()
  .min(1)
  .refine(
    (value) => value.startsWith("/") && !value.startsWith("//") && !/[\\\s]/.test(value),
    "Must be a local path",
  );

export const googleStartQuerySchema = z.object({
  tosAccepted: queryBooleanSchema,
  mockEmail: z.string().email().optional(),
  returnTo: safeReturnPathSchema.optional(),
  returnApp: z.enum([OAuthReturnApp.Web, OAuthReturnApp.Admin]).optional(),
  ref: z.string().regex(REFERRAL_CODE_PATTERN).optional(),
});

export const googleCallbackQuerySchema = z.object({
  code: z.string().min(1),
  state: z.string().min(1),
});

export const sessionExchangeSchema = z.object({
  code: z.string().min(1),
});

const nicknameSchema = z
  .string()
  .trim()
  .min(2)
  .max(24)
  .regex(/^[\p{L}\p{N} _.'-]+$/u, "Nickname contains characters that aren't allowed");

export const updateProfileSchema = z
  .object({
    nickname: nicknameSchema.optional(),
    allowFollow: z.boolean().optional(),
  })
  .refine((data) => data.nickname !== undefined || data.allowFollow !== undefined, {
    message: "No changes provided",
  });

export type GoogleStartQuery = z.infer<typeof googleStartQuerySchema>;
export type GoogleCallbackQuery = z.infer<typeof googleCallbackQuerySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
