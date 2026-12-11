import { Router } from "express";
import mongoose from "mongoose";
import { successResponse } from "../utils/responses.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  successResponse(res, databaseConnected ? 200 : 503, "NEXORA AI backend health", {
    status: databaseConnected ? "ok" : "degraded",
    database: databaseConnected ? "connected" : "disconnected",
  });
});
