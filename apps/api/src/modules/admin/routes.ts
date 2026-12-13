import { Router } from "express";
import { AuditAction, AuditTargetType } from "@nepchat/types";
import { env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import {
  requireAdmin,
  requireAuth,
  requireSuperAdmin,
  type RequestActor,
} from "../../shared/middleware/require-auth.js";
import { deviceContextFrom } from "../auth/routes.js";
import { issueSession } from "../auth/session.service.js";
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
  accessTokenCookieOptions,
  refreshTokenCookieOptions,
} from "../auth/session-cookies.js";
import { listModerationEvents } from "../moderation/moderation-event.service.js";
import { findPaymentAttemptsForAdmin } from "../payments/payment-attempt.service.js";
import { listReports, reviewReport } from "../safety/report.service.js";
import {
  acceptAdminInvite,
  listAdminInvites,
  revokeAdminInvite,
  sendAdminInvite,
} from "./admin-invite.service.js";
import { listAuditLog, writeAuditLog } from "./audit-log.service.js";
import {
  adminInviteAcceptLimiter,
  adminInviteSendLimiter,
  adminMutationLimiter,
} from "./rate-limits.js";
import {
  acceptAdminInviteSchema,
  cursorQuerySchema,
  inviteIdParamSchema,
  listReportsQuerySchema,
  paymentLookupQuerySchema,
  reportIdParamSchema,
  reviewReportSchema,
  sendAdminInviteSchema,
  setUserStatusSchema,
  userIdParamSchema,
  userSearchQuerySchema,
} from "./schemas.js";
import { searchUsers, setUserStatus } from "./user-management.service.js";

export const adminRouter: Router = Router();

type AuthenticatedActor = RequestActor & { userId: string };

function actorOf(req: { actor?: RequestActor }): AuthenticatedActor {
  if (!req.actor?.userId) throw AppError.unauthorized();
  return req.actor as AuthenticatedActor;
}

adminRouter.post("/admin/invites", requireAuth, requireSuperAdmin, async (req, res, next) => {
  try {
    const actor = actorOf(req);
    if (!adminInviteSendLimiter.consume(actor.userId).allowed) {
      throw AppError.rateLimited();
    }

    const input = sendAdminInviteSchema.parse(req.body);
    const { invite, token } = await sendAdminInvite(actor.userId, input.email);

    await writeAuditLog({
      actorUserId: actor.userId,
      action: AuditAction.AdminInviteSent,
      targetType: AuditTargetType.AdminInvite,
      targetId: invite.id,
    });

    const inviteUrl = `${env.WEB_APP_URL}/admin-invite?token=${encodeURIComponent(token)}`;
    sendData(res, { inviteId: invite.id, inviteUrl, expiresAt: invite.expiresAt }, 201);
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/invites", requireAuth, requireSuperAdmin, async (req, res, next) => {
  try {
    const query = cursorQuerySchema.parse(req.query);
    const page = await listAdminInvites(query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

adminRouter.delete(
  "/admin/invites/:inviteId",
  requireAuth,
  requireSuperAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();
      const params = inviteIdParamSchema.parse(req.params);
      await revokeAdminInvite(params.inviteId);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.AdminInviteRevoked,
        targetType: AuditTargetType.AdminInvite,
        targetId: params.inviteId,
      });

      sendData(res, { revoked: true });
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.post("/admin/invites/accept", requireAuth, async (req, res, next) => {
  try {
    const actor = actorOf(req);
    if (!adminInviteAcceptLimiter.consume(actor.userId).allowed) {
      throw AppError.rateLimited();
    }

    const input = acceptAdminInviteSchema.parse(req.body);
    const { invite, user } = await acceptAdminInvite(actor.userId, input.token);

    const session = await issueSession(user, deviceContextFrom(req));
    res.cookie(ACCESS_TOKEN_COOKIE_NAME, session.accessToken, accessTokenCookieOptions);
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, session.refreshToken, refreshTokenCookieOptions);

    await writeAuditLog({
      actorUserId: actor.userId,
      action: AuditAction.AdminInviteAccepted,
      targetType: AuditTargetType.AdminInvite,
      targetId: invite.id,
    });

    sendData(res, { accepted: true });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/reports", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const query = listReportsQuerySchema.parse(req.query);
    const page = await listReports(query.status ?? null, query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/admin/reports/:reportId", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const actor = actorOf(req);
    if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();
    const params = reportIdParamSchema.parse(req.params);
    const input = reviewReportSchema.parse(req.body);

    const report = await reviewReport(
      params.reportId,
      actor.userId,
      input.status,
      input.resolutionNotes,
    );

    await writeAuditLog({
      actorUserId: actor.userId,
      action: AuditAction.ReportStatusChanged,
      targetType: AuditTargetType.Report,
      targetId: report.id,
      metadata: { status: report.status },
    });

    sendData(res, report);
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/users", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const query = userSearchQuerySchema.parse(req.query);
    const page = await searchUsers({
      ...(query.nickname !== undefined ? { nickname: query.nickname } : {}),
      ...(query.phone !== undefined ? { phone: query.phone } : {}),
      ...(query.email !== undefined ? { email: query.email } : {}),
      cursor: query.cursor ?? null,
    });
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

adminRouter.patch(
  "/admin/users/:userId/status",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();
      const params = userIdParamSchema.parse(req.params);
      const input = setUserStatusSchema.parse(req.body);

      if (!actor.role) throw AppError.forbidden();
      const user = await setUserStatus(actor.userId, actor.role, params.userId, input.status);

      const actionByStatus: Record<string, AuditAction> = {
        SUSPENDED: AuditAction.UserSuspended,
        BANNED: AuditAction.UserBanned,
        ACTIVE: AuditAction.UserReinstated,
      };

      await writeAuditLog({
        actorUserId: actor.userId,
        action: actionByStatus[input.status] ?? AuditAction.UserReinstated,
        targetType: AuditTargetType.User,
        targetId: params.userId,
        metadata: { status: input.status },
      });

      sendData(res, user);
    } catch (error) {
      next(error);
    }
  },
);

adminRouter.get("/admin/payments", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const query = paymentLookupQuerySchema.parse(req.query);
    const page = await findPaymentAttemptsForAdmin({
      ...(query.userId !== undefined ? { userId: query.userId } : {}),
      ...(query.transactionUuid !== undefined ? { transactionUuid: query.transactionUuid } : {}),
      cursor: query.cursor ?? null,
    });
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/audit-log", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const query = cursorQuerySchema.parse(req.query);
    const page = await listAuditLog(query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/admin/moderation-events", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const query = cursorQuerySchema.parse(req.query);
    const page = await listModerationEvents(query.cursor ?? null);
    sendData(res, page);
  } catch (error) {
    next(error);
  }
});
