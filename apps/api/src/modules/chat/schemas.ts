import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 2000;

export const sendMessageSchema = z.object({
  sessionId: z.string().min(1),
  body: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

export const cursorQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
});

export const sessionIdParamSchema = z.object({
  sessionId: z.string().min(1),
});

export const setHistoryVisibilitySchema = z.object({
  hidden: z.boolean(),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type CursorQuery = z.infer<typeof cursorQuerySchema>;
export type SetHistoryVisibilityInput = z.infer<typeof setHistoryVisibilitySchema>;
