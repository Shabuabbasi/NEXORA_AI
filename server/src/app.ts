import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { environment } from "./config/environment.js";
import { adminRouter } from "./routes/adminRoutes.js";
import { auditRouter } from "./routes/auditRoutes.js";
import { authRouter } from "./routes/authRoutes.js";
import { healthRouter } from "./routes/healthRoutes.js";
import { leadRouter } from "./routes/leadRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";

export function createApp(): Express {
  const app = express();

  // Render, Railway and similar hosts sit behind a proxy; without this every visitor
  // shares one IP and rate limiting would block everyone together.
  if (environment.trustProxy) app.set("trust proxy", 1);

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: environment.clientUrl }));
  app.use(express.json({ limit: "1mb" }));

  const publicLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100 });
  const adminLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 1000 });
  const noStore = (_req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  };

  app.use("/api/health", healthRouter);
  app.use("/api/audits", publicLimiter, auditRouter);
  app.use("/api/leads", publicLimiter, leadRouter);
  app.use("/api/auth", noStore, authRouter);
  app.use("/api/admin", noStore, adminLimiter, adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
