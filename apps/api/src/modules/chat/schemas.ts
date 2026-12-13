import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 2000;

export const sendMessageSchema = z.object({
  sessionId: z.string().min(1),
  body: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
