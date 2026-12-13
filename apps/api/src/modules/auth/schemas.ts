import { z } from "zod";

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
  ageAttested: queryBooleanSchema,
  mockEmail: z.string().email().optional(),
  returnTo: safeReturnPathSchema.optional(),
});

export const googleCallbackQuerySchema = z.object({
  code: z.string().min(1),
  state: z.string().min(1),
});

export type GoogleStartQuery = z.infer<typeof googleStartQuerySchema>;
export type GoogleCallbackQuery = z.infer<typeof googleCallbackQuerySchema>;
