import { z } from "zod";
import { AdNetwork, SponsorBannerSlot } from "@nepchat/types";

export const heartbeatSchema = z.object({
  sessionId: z.string().min(1),
});

export const updatePlatformConfigSchema = z.object({
  freeDailySeconds: z
    .number()
    .int()
    .positive()
    .max(24 * 60 * 60),
});

const SPONSOR_BANNER_TEXT_MAX_LENGTH = 200;

const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => {
    try {
      return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "Link must be an http or https URL");

export const updateSponsorBannerSchema = z.object({
  enabled: z.boolean(),
  text: z.string().trim().min(1).max(SPONSOR_BANNER_TEXT_MAX_LENGTH).nullable(),
  linkUrl: httpUrlSchema.nullable(),
});

export const sponsorBannerSlotParamSchema = z.object({
  slot: z.enum([SponsorBannerSlot.Lobby, SponsorBannerSlot.Chat]),
});

export const adRewardCallbackSchema = z.object({
  participantId: z.string().min(1),
  network: z.enum([AdNetwork.Test]),
  externalTransactionId: z.string().min(1),
  rewardSeconds: z
    .number()
    .int()
    .positive()
    .max(60 * 60),
  signature: z.string().min(1),
});

export type HeartbeatInput = z.infer<typeof heartbeatSchema>;
export type UpdatePlatformConfigInput = z.infer<typeof updatePlatformConfigSchema>;
export type UpdateSponsorBannerInput = z.infer<typeof updateSponsorBannerSchema>;
export type AdRewardCallbackInput = z.infer<typeof adRewardCallbackSchema>;
