import { z } from "zod";
import { env } from "../../shared/config/env.js";

const MAX_FRAME_BASE64_LENGTH = Math.ceil((env.MODERATION_FRAME_SAMPLE_MAX_BYTES * 4) / 3) + 100;

export const frameSampleSchema = z.object({
  sessionId: z.string().min(1),
  imageBase64: z.string().min(1).max(MAX_FRAME_BASE64_LENGTH),
});

export type FrameSampleInput = z.infer<typeof frameSampleSchema>;
