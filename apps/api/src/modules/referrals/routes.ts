import { Router } from "express";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { requireAuth } from "../../shared/middleware/require-auth.js";
import { getReferralSummary } from "./referral.service.js";

export const referralsRouter: Router = Router();

referralsRouter.get("/referrals/me", requireAuth, async (req, res, next) => {
  try {
    const userId = req.actor?.userId;
    if (!userId) throw AppError.unauthorized();

    const summary = await getReferralSummary(userId);
    sendData(res, summary);
  } catch (error) {
    next(error);
  }
});
