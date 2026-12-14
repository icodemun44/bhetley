import { z } from "zod";

const NEPAL_DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const analyticsRangeQuerySchema = z.object({
  range: z.enum(["today", "yesterday", "7d", "30d", "custom"]).default("7d"),
  from: z.string().regex(NEPAL_DATE_KEY_PATTERN).optional(),
  to: z.string().regex(NEPAL_DATE_KEY_PATTERN).optional(),
});

export type AnalyticsRangeQuery = z.infer<typeof analyticsRangeQuerySchema>;
