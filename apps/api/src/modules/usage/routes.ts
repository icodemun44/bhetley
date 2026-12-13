import { Router } from "express";
import { AuditAction, AuditTargetType } from "@nepchat/types";
import { env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import {
  requireAdmin,
  requireAuth,
  type RequestActor,
} from "../../shared/middleware/require-auth.js";
import { writeAuditLog } from "../admin/audit-log.service.js";
import { adminMutationLimiter } from "../admin/rate-limits.js";
import { grantAdReward, verifyAdRewardSignature, watchTestAd } from "./ad-reward.service.js";
import {
  getFreeDailySeconds,
  getSponsorBanner,
  updateFreeDailySeconds,
  updateSponsorBanner,
} from "./platform-config.service.js";
import { adRewardCallbackLimiter, adRewardWatchLimiter } from "./rate-limits.js";
import {
  adRewardCallbackSchema,
  updatePlatformConfigSchema,
  updateSponsorBannerSchema,
} from "./schemas.js";
import { getSecondsUsedToday } from "./usage-ledger.service.js";
import { checkUsage } from "./usage-check.js";

export const usageRouter: Router = Router();

usageRouter.get("/admin/platform-config", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const freeDailySeconds = await getFreeDailySeconds();
    sendData(res, { freeDailySeconds });
  } catch (error) {
    next(error);
  }
});

usageRouter.patch("/admin/platform-config", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const actor = req.actor as RequestActor & { userId: string };
    if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();
    const input = updatePlatformConfigSchema.parse(req.body);
    const freeDailySeconds = await updateFreeDailySeconds(input.freeDailySeconds);
    await writeAuditLog({
      actorUserId: actor.userId,
      action: AuditAction.PlatformConfigUpdated,
      targetType: AuditTargetType.PlatformConfig,
      targetId: "singleton",
      metadata: { freeDailySeconds },
    });
    sendData(res, { freeDailySeconds });
  } catch (error) {
    next(error);
  }
});

usageRouter.get("/platform-config/public", async (_req, res, next) => {
  try {
    const sponsorBanner = await getSponsorBanner();
    sendData(res, { sponsorBanner });
  } catch (error) {
    next(error);
  }
});

usageRouter.get("/admin/sponsor-banner", requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const sponsorBanner = await getSponsorBanner();
    sendData(res, sponsorBanner);
  } catch (error) {
    next(error);
  }
});

usageRouter.patch("/admin/sponsor-banner", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const actor = req.actor as RequestActor & { userId: string };
    if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();
    const input = updateSponsorBannerSchema.parse(req.body);
    const sponsorBanner = await updateSponsorBanner(input);

    await writeAuditLog({
      actorUserId: actor.userId,
      action: AuditAction.PlatformConfigUpdated,
      targetType: AuditTargetType.PlatformConfig,
      targetId: "singleton",
      metadata: { sponsorBanner },
    });

    sendData(res, sponsorBanner);
  } catch (error) {
    next(error);
  }
});

usageRouter.post("/usage/ad-reward/watch", async (req, res, next) => {
  try {
    if (!env.FEATURE_ADS) throw AppError.notFound();
    if (!req.actor) throw AppError.unauthorized();

    const { participantId, userId } = req.actor;
    if (!adRewardWatchLimiter.consume(participantId).allowed) {
      throw AppError.rateLimited();
    }

    const result = await watchTestAd(participantId);
    if (!result.granted) {
      sendData(res, { granted: false, rewardSeconds: 0 });
      return;
    }

    const secondsUsedToday = await getSecondsUsedToday(participantId);
    const usage = await checkUsage(participantId, userId, secondsUsedToday);

    sendData(res, {
      granted: true,
      rewardSeconds: result.rewardSeconds,
      secondsUsedToday: usage.secondsUsedToday,
      effectiveDailySeconds: usage.effectiveDailySeconds,
      remainingSeconds: usage.remainingSeconds,
    });
  } catch (error) {
    next(error);
  }
});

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
