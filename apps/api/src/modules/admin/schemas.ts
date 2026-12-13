import { z } from "zod";
import { AccountStatus, ReportStatus } from "@nepchat/types";

export const cursorQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
});

export const sendAdminInviteSchema = z.object({
  email: z.string().trim().email(),
});

export const acceptAdminInviteSchema = z.object({
  token: z.string().min(1),
});

export const inviteIdParamSchema = z.object({
  inviteId: z.string().min(1),
});

export const userIdParamSchema = z.object({
  userId: z.string().min(1),
});

export const setUserStatusSchema = z.object({
  status: z.enum([AccountStatus.Active, AccountStatus.Suspended, AccountStatus.Banned]),
});

export const userSearchQuerySchema = z.object({
  nickname: z.string().trim().min(1).optional(),
  phone: z.string().trim().min(1).optional(),
  email: z.string().trim().min(1).optional(),
  cursor: z.string().min(1).optional(),
});

export const reportIdParamSchema = z.object({
  reportId: z.string().min(1),
});

export const reviewReportSchema = z.object({
  status: z.enum([ReportStatus.UnderReview, ReportStatus.ActionTaken, ReportStatus.Dismissed]),
  resolutionNotes: z.string().trim().max(2000).optional(),
});

export const listReportsQuerySchema = z.object({
  status: z
    .enum([
      ReportStatus.Open,
      ReportStatus.UnderReview,
      ReportStatus.ActionTaken,
      ReportStatus.Dismissed,
    ])
    .optional(),
  cursor: z.string().min(1).optional(),
});

export const paymentLookupQuerySchema = z.object({
  userId: z.string().min(1).optional(),
  transactionUuid: z.string().min(1).optional(),
  cursor: z.string().min(1).optional(),
});

export type SendAdminInviteInput = z.infer<typeof sendAdminInviteSchema>;
export type AcceptAdminInviteInput = z.infer<typeof acceptAdminInviteSchema>;
export type SetUserStatusInput = z.infer<typeof setUserStatusSchema>;
export type UserSearchQueryInput = z.infer<typeof userSearchQuerySchema>;
export type ReviewReportInput = z.infer<typeof reviewReportSchema>;
export type ListReportsQueryInput = z.infer<typeof listReportsQuerySchema>;
export type PaymentLookupQueryInput = z.infer<typeof paymentLookupQuerySchema>;
