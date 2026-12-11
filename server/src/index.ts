
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { environment } from "./config/environment.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { auditRouter } from "./routes/auditRoutes.js";
import { leadRouter } from "./routes/leadRoutes.js";
import { healthRouter } from "./routes/healthRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: environment.clientUrl,
  })
);

app.use(express.json({ limit: "1mb" }));

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
  })
);

app.use("/api/health", healthRouter);
app.use("/api/audits", auditRouter);
app.use("/api/leads", leadRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export async function startServer(): Promise<void> {
  await connectDatabase();

  app.listen(environment.port, () => {
    console.log(`NEXORA AI server running on port ${environment.port}`);
  });
}

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}`);
  await disconnectDatabase();
  process.exit(0);
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

void startServer();
