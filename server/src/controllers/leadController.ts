import type { Request, Response, NextFunction } from "express";
import { createLead } from "../services/leadService.js";
import { successResponse } from "../utils/responses.js";

export async function createLeadHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const lead = await createLead(req.body);
    successResponse(res, 201, "Lead created", lead);
  } catch (error) {
    next(error);
  }
}
