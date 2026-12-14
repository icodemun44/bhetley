import type { AccountStatus, CursorPage, PaymentStatus, SubscriptionPlan } from "@bhetly/types";
import type { ApiClientCore } from "./create-api-client.js";

export interface AdminInviteResult {
  inviteId: string;
  inviteUrl: string;
  expiresAt: string;
}

export interface AdminInviteSummary {
  id: string;
  email: string;
  invitedByUserId: string;
  invitedByNickname: string | null;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface AdminReportSummary {
  id: string;
  chatSessionId: string;
  reporterParticipantId: string;
  reportedParticipantId: string;
  reason: string;
  details: string | null;
  status: string;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  resolutionNotes: string | null;
  createdAt: string;
}

export interface AdminUserSummary {
  id: string;
  nickname: string | null;
  phone: string | null;
  email: string | null;
  role: string;
  status: string;
  createdAt: string;
}

export interface AdminPaymentAttempt {
  id: string;
  userId: string;
  plan: SubscriptionPlan;
  amountNpr: number;
  productCode: string;
  transactionUuid: string;
  status: PaymentStatus;
  refId: string | null;
  initiatedAt: string;
  expiresAt: string;
  resolvedAt: string | null;
}

export interface AdminAuditLogEntry {
  id: string;
  actorUserId: string;
  actorNickname: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata: unknown;
  createdAt: string;
}

export interface AdminModerationEvent {
  id: string;
  participantId: string;
  chatSessionId: string | null;
  type: string;
  detail: string | null;
  createdAt: string;
}

export interface AdminSubscriptionGrantResult {
  subscription: {
    id: string;
    userId: string;
    plan: SubscriptionPlan;
    currentPeriodEnd: string | null;
  };
  event: { id: string; type: string; newPeriodEnd: string };
}

export interface AdminCoinGrantResult {
  balance: number;
}

export interface AdminBonusTimeGrantResult {
  dateKeys: string[];
}

export interface AdminBadgeGrantResult {
  badgeDefinitionId: string;
  alreadyAwarded: boolean;
}

function cursorParams(cursor?: string | null): Record<string, string> {
  return cursor ? { cursor } : {};
}

export function createAdminApi(client: ApiClientCore) {
  return {
    sendInvite(email: string) {
      return client.post<AdminInviteResult>("/admin/invites", { email });
    },
    listInvites(cursor?: string | null) {
      return client.get<CursorPage<AdminInviteSummary>>("/admin/invites", cursorParams(cursor));
    },
    revokeInvite(inviteId: string) {
      return client.delete<{ revoked: boolean }>(`/admin/invites/${inviteId}`);
    },
    acceptInvite(token: string) {
      return client.post<{ accepted: boolean }>("/admin/invites/accept", { token });
    },
    listReports(status?: string, cursor?: string | null) {
      return client.get<CursorPage<AdminReportSummary>>("/admin/reports", {
        ...(status ? { status } : {}),
        ...cursorParams(cursor),
      });
    },
    reviewReport(reportId: string, status: string, resolutionNotes?: string) {
      return client.patch<AdminReportSummary>(`/admin/reports/${reportId}`, {
        status,
        ...(resolutionNotes ? { resolutionNotes } : {}),
      });
    },
    searchUsers(
      query: { nickname?: string; phone?: string; email?: string },
      cursor?: string | null,
    ) {
      return client.get<CursorPage<AdminUserSummary>>("/admin/users", {
        ...(query.nickname ? { nickname: query.nickname } : {}),
        ...(query.phone ? { phone: query.phone } : {}),
        ...(query.email ? { email: query.email } : {}),
        ...cursorParams(cursor),
      });
    },
    setUserStatus(userId: string, status: AccountStatus) {
      return client.patch<AdminUserSummary>(`/admin/users/${userId}/status`, { status });
    },
    listPayments(query: { userId?: string; transactionUuid?: string }, cursor?: string | null) {
      return client.get<CursorPage<AdminPaymentAttempt>>("/admin/payments", {
        ...(query.userId ? { userId: query.userId } : {}),
        ...(query.transactionUuid ? { transactionUuid: query.transactionUuid } : {}),
        ...cursorParams(cursor),
      });
    },
    listAuditLog(cursor?: string | null) {
      return client.get<CursorPage<AdminAuditLogEntry>>("/admin/audit-log", cursorParams(cursor));
    },
    listModerationEvents(cursor?: string | null) {
      return client.get<CursorPage<AdminModerationEvent>>(
        "/admin/moderation-events",
        cursorParams(cursor),
      );
    },
    grantSubscription(email: string, plan: SubscriptionPlan, durationDays: number) {
      return client.post<AdminSubscriptionGrantResult>("/admin/grants/subscription", {
        email,
        plan,
        durationDays,
      });
    },
    grantCoins(email: string, amount: number) {
      return client.post<AdminCoinGrantResult>("/admin/grants/coins", { email, amount });
    },
    grantBonusTime(email: string, secondsPerDay: number, days: number) {
      return client.post<AdminBonusTimeGrantResult>("/admin/grants/bonus-time", {
        email,
        secondsPerDay,
        days,
      });
    },
    grantBadge(email: string, badgeDefinitionId: string) {
      return client.post<AdminBadgeGrantResult>("/admin/grants/badge", {
        email,
        badgeDefinitionId,
      });
    },
  };
}

export type AdminApi = ReturnType<typeof createAdminApi>;
