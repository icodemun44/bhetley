import { Router } from "express";
import { sendData } from "../../shared/http/respond.js";
import { requireAdmin, requireAuth } from "../../shared/middleware/require-auth.js";
import { resolveAnalyticsRange } from "./date-range.js";
import { getAnalyticsFunnel } from "./funnel.service.js";
import { getAnalyticsOverview } from "./overview.service.js";
import { getAnalyticsRetention } from "./retention.service.js";
import { analyticsRangeQuerySchema } from "./schemas.js";
import { getAnalyticsTrends } from "./trends.service.js";

export const adminAnalyticsRouter: Router = Router();

adminAnalyticsRouter.get(
  "/admin/analytics/overview",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const query = analyticsRangeQuerySchema.parse(req.query);
      const range = resolveAnalyticsRange(query);
      const overview = await getAnalyticsOverview(range);
      sendData(res, overview);
    } catch (error) {
      next(error);
    }
  },
);

adminAnalyticsRouter.get(
  "/admin/analytics/trends",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const query = analyticsRangeQuerySchema.parse(req.query);
      const range = resolveAnalyticsRange(query);
      const trends = await getAnalyticsTrends(range);
      sendData(res, trends);
    } catch (error) {
      next(error);
    }
  },
);

adminAnalyticsRouter.get(
  "/admin/analytics/funnel",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const query = analyticsRangeQuerySchema.parse(req.query);
      const range = resolveAnalyticsRange(query);
      const funnel = await getAnalyticsFunnel(range);
      sendData(res, funnel);
    } catch (error) {
      next(error);
    }
  },
);

adminAnalyticsRouter.get(
  "/admin/analytics/retention",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const query = analyticsRangeQuerySchema.parse(req.query);
      const range = resolveAnalyticsRange(query);
      const retention = await getAnalyticsRetention(range);
      sendData(res, retention);
    } catch (error) {
      next(error);
    }
  },
);
