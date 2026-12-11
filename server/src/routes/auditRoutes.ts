import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import {
  createAudit,
  createAuditRecommendations,
  getAudit,
  getAuditReport,
} from "../controllers/auditController.js";
import { validateBody, validateParams } from "../middleware/validate.js";

function isHttpUrl(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

export const createAuditSchema = z.object({
  websiteUrl: z
    .string()
    .trim()
    .max(2048)
    .url()
    .refine(isHttpUrl, {
      message: "Only HTTP and HTTPS website URLs are supported",
    }),
  device: z.enum(["desktop", "mobile"]).default("desktop"),
}).strict();

const auditParamsSchema = z.object({
  id: z.string().regex(/^[a-fA-F0-9]{24}$/, "Audit id must be a 24-character hexadecimal value"),
});

const recommendationRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many recommendation requests. Please try again later.",
      code: "AI_RATE_LIMITED",
      retryAllowed: true,
    });
  },
});

const reportRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many PDF report requests. Please try again later.",
      code: "REPORT_RATE_LIMITED",
    });
  },
});

export const auditRouter = Router();

auditRouter.post("/", validateBody(createAuditSchema), createAudit);
auditRouter.get(
  "/:id/report.pdf",
  reportRateLimit,
  validateParams(auditParamsSchema),
  getAuditReport
);
auditRouter.get("/:id", validateParams(auditParamsSchema), getAudit);
auditRouter.post(
  "/:id/recommendations",
  recommendationRateLimit,
  validateParams(auditParamsSchema),
  createAuditRecommendations
);
