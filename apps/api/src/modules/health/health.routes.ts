import { Router } from "express";
import { sendData } from "../../shared/http/respond.js";

export const healthRouter: Router = Router();

healthRouter.get("/healthz", (_req, res) => {
  sendData(res, { status: "ok", uptimeSeconds: Math.floor(process.uptime()) });
});
