import type { Request, Response, NextFunction } from "express";
import { createAudit as createAuditRecord, getAuditById } from "../services/auditService.js";
import { generateAuditPdf } from "../services/pdfReportService.js";
import {
  RecommendationServiceError,
  requestAuditRecommendations,
} from "../services/recommendationService.js";
import { successResponse } from "../utils/responses.js";
import { AppError } from "../utils/AppError.js";

export async function createAudit(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const audit = await createAuditRecord(req.body);
    successResponse(
      res,
      201,
      audit.status === "completed" ? "Audit completed" : "Audit failed",
      audit
    );
  } catch (error) {
    next(error);
  }
}

export async function getAudit(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (typeof req.params.id !== "string") {
      throw new AppError(400, "Audit id is invalid", "INVALID_ID");
    }

    const audit = await getAuditById(req.params.id);
    successResponse(res, 200, "Audit retrieved", audit);
  } catch (error) {
    next(error);
  }
}

export async function getAuditReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (typeof req.params.id !== "string") {
      throw new AppError(400, "Audit id is invalid", "INVALID_ID");
    }

    const audit = await getAuditById(req.params.id);
    if (audit.status !== "completed") {
      throw new AppError(409, "A PDF report is available only for completed audits", "AUDIT_NOT_COMPLETED");
    }

    const hostname = new URL(audit.websiteUrl).hostname
      .toLowerCase()
      .replace(/[^a-z0-9.-]/g, "")
      .replace(/^[.-]+|[.-]+$/g, "")
      .replace(/\.+/g, ".") || "website";
    const createdAt = audit.get("createdAt");
    const date = createdAt instanceof Date && !Number.isNaN(createdAt.getTime())
      ? createdAt.toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    const filename = `nexora-audit-${hostname}-${date}.pdf`;
    const pdf = await generateAuditPdf(audit);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.status(200).send(pdf);
  } catch (error) {
    next(error);
  }
}

export async function createAuditRecommendations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (typeof req.params.id !== "string") {
      throw new AppError(400, "Audit id is invalid", "INVALID_ID");
    }

    const audit = await requestAuditRecommendations(req.params.id);
    successResponse(res, 200, "AI recommendations ready", audit);
  } catch (error) {
    if (error instanceof RecommendationServiceError) {
      const statusCode =
        error.code === "AI_NOT_CONFIGURED"
          ? 503
          : error.code === "AI_TIMEOUT"
            ? 504
            : error.code === "AI_RATE_LIMITED"
              ? 429
              : 502;
      res.status(statusCode).json({
        success: false,
        message: error.message,
        code: error.code,
        retryAllowed: true,
      });
      return;
    }
    next(error);
  }
}
