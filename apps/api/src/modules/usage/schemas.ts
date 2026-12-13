import { z } from "zod";
import { AdNetwork } from "@nepchat/types";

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
export type AdRewardCallbackInput = z.infer<typeof adRewardCallbackSchema>;
