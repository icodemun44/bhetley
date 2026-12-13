import { z } from "zod";
import { ReportReason } from "@nepchat/types";

export const reportSchema = z.object({
  sessionId: z.string().min(1),
  reason: z.enum([
    ReportReason.Nudity,
    ReportReason.SexualContent,
    ReportReason.Harassment,
    ReportReason.Violence,
    ReportReason.SuspectedMinor,
    ReportReason.Spam,
    ReportReason.Other,
  ]),
  details: z.string().max(500).optional(),
});

export type ReportInput = z.infer<typeof reportSchema>;
