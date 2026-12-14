import { z } from "zod";
import { MAX_MESSAGE_LENGTH } from "../chat/schemas.js";

export const cursorQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
});

export const userIdParamSchema = z.object({
  userId: z.string().min(1),
});

export const sessionIdParamSchema = z.object({
  sessionId: z.string().min(1),
});

export const sendDirectMessageSchema = z.object({
  body: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

export const sendFollowRequestSchema = z.object({
  chatSessionId: z.string().min(1).optional(),
});

export type CursorQuery = z.infer<typeof cursorQuerySchema>;
export type SendDirectMessageInput = z.infer<typeof sendDirectMessageSchema>;
export type SendFollowRequestInput = z.infer<typeof sendFollowRequestSchema>;
