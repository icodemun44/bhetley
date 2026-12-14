import { Router } from "express";
import { sendData } from "../../shared/http/respond.js";
import { redisHealth } from "../../shared/redis/redis.health.js";

export const healthRouter: Router = Router();

healthRouter.get("/healthz", (_req, res) => {
  void redisHealth().then((redis) => {
    sendData(res, {
      status: "ok",
      uptimeSeconds: Math.floor(process.uptime()),
      redis,
    });
  });
});
