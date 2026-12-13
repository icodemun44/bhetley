import { z } from "zod";
import { ChatMode } from "@nepchat/types";

export const joinQueueSchema = z.object({
  mode: z.enum([ChatMode.Video, ChatMode.Text]),
});

export const skipSchema = z.object({
  sessionId: z.string().min(1),
});

export type JoinQueueInput = z.infer<typeof joinQueueSchema>;
export type SkipInput = z.infer<typeof skipSchema>;
