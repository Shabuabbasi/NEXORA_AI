import { Types } from "mongoose";
import { Audit } from "../models/Audit.js";
import { AppError } from "../utils/AppError.js";
import { validatePublicWebsiteUrl } from "../utils/publicWebsiteUrl.js";
import {
  PageSpeedError,
  runPageSpeedAudit,
  type PageSpeedDevice,
} from "./pageSpeedService.js";

export interface CreateAuditInput {
  websiteUrl: string;
  device: PageSpeedDevice;
}

export async function createAudit(input: CreateAuditInput) {
  const websiteUrl = await validatePublicWebsiteUrl(input.websiteUrl);
  const audit = await Audit.create({
    websiteUrl: websiteUrl.toString(),
    device: input.device,
    status: "pending",
  });

  try {
    const results = await runPageSpeedAudit(audit.websiteUrl, input.device);
    audit.status = "completed";
    audit.set("scores", results.scores);
    audit.set("metrics", results.metrics);
    audit.findings = results.findings;
  } catch (error) {
    audit.status = "failed";
    if (error instanceof PageSpeedError) {
      audit.failureCode = error.code;
      audit.failureReason = error.message;
    } else {
      audit.failureCode = "PAGESPEED_UNAVAILABLE";
      audit.failureReason = "Google PageSpeed could not complete this audit.";
    }
  }

  await audit.save();
  return audit;
}

export async function getAuditById(id: string) {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, "Audit id is invalid", "INVALID_ID");
  }

  const audit = await Audit.findById(id);
  if (!audit) {
    throw new AppError(404, "Audit not found", "AUDIT_NOT_FOUND");
  }

  return audit;
}
