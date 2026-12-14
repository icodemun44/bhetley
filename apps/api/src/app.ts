import express, { type Express, type Response } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { env, isR2Storage } from "./shared/config/env.js";
import { logger } from "./shared/logger.js";
import { errorHandler, notFoundHandler } from "./shared/middleware/error-handler.js";
import { attachActor } from "./shared/middleware/attach-actor.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { authRouter } from "./modules/auth/routes.js";
import { chatRouter } from "./modules/chat/routes.js";
import { usageRouter } from "./modules/usage/routes.js";
import { socialRouter } from "./modules/social/routes.js";
import { paymentsRouter } from "./modules/payments/routes.js";
import { coinsRouter } from "./modules/coins/routes.js";
import { adminRouter } from "./modules/admin/routes.js";
import { adminGrantsRouter } from "./modules/admin-grants/routes.js";
import { adminAnalyticsRouter } from "./modules/admin-analytics/routes.js";
import { questsRouter } from "./modules/quests/routes.js";
import { questsAdminRouter } from "./modules/quests/admin-routes.js";
import { referralsRouter } from "./modules/referrals/routes.js";

const JSON_BODY_LIMIT = "1mb";

export function createApp(): Express {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req: IncomingMessage, res: ServerResponse): string => {
        const existing = req.headers["x-request-id"];
        const id = typeof existing === "string" ? existing : randomUUID();
        res.setHeader("x-request-id", id);
        return id;
      },
    }),
  );

  app.use(helmet());
  app.use(cors({ origin: env.ALLOWED_ORIGINS, credentials: true }));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());

  app.use(healthRouter);

  if (!isR2Storage) {
    app.use(
      "/uploads",
      express.static(path.resolve(process.cwd(), env.LOCAL_STORAGE_DIR), {
        setHeaders: (res: Response) => {
          res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        },
      }),
    );
  }

  app.use(attachActor);
  app.use(authRouter);
  app.use(chatRouter);
  app.use(usageRouter);
  app.use(socialRouter);
  app.use(paymentsRouter);
  app.use(coinsRouter);
  app.use(adminRouter);
  app.use(adminGrantsRouter);
  app.use(adminAnalyticsRouter);
  app.use(questsRouter);
  app.use(questsAdminRouter);
  app.use(referralsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
