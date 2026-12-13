import { Router } from "express";
import { UserRole } from "@nepchat/types";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { requireAuth, requireRole } from "../../shared/middleware/require-auth.js";
import { grantAdReward, verifyAdRewardSignature } from "./ad-reward.service.js";
import { getFreeDailySeconds, updateFreeDailySeconds } from "./platform-config.service.js";
import { adRewardCallbackLimiter } from "./rate-limits.js";
import { adRewardCallbackSchema, updatePlatformConfigSchema } from "./schemas.js";

export const usageRouter: Router = Router();

usageRouter.get(
  "/admin/platform-config",
  requireAuth,
  requireRole(UserRole.Admin),
  async (_req, res, next) => {
    try {
      const freeDailySeconds = await getFreeDailySeconds();
      sendData(res, { freeDailySeconds });
    } catch (error) {
      next(error);
    }
  },
);

usageRouter.patch(
  "/admin/platform-config",
  requireAuth,
  requireRole(UserRole.Admin),
  async (req, res, next) => {
    try {
      const input = updatePlatformConfigSchema.parse(req.body);
      const freeDailySeconds = await updateFreeDailySeconds(input.freeDailySeconds);
      sendData(res, { freeDailySeconds });
    } catch (error) {
      next(error);
    }
  },
);

usageRouter.post("/usage/ad-reward/callback", async (req, res, next) => {
  try {
    const ip = req.ip ?? "unknown";
    if (!adRewardCallbackLimiter.consume(ip).allowed) {
      throw AppError.rateLimited();
    }

    const input = adRewardCallbackSchema.parse(req.body);
    if (!verifyAdRewardSignature(input)) {
      throw AppError.forbidden("Invalid ad reward signature");
    }

    await grantAdReward(input);
    sendData(res, { granted: true });
  } catch (error) {
    next(error);
  }
});
