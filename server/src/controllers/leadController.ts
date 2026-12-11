import type { Request, Response } from "express";
import { createLead, type CreateLeadInput } from "../services/leadService.js";
import { successResponse } from "../utils/responses.js";

/** Returns a minimal receipt so internal fields (status, notes, assignee) never leak. */
export async function createLeadHandler(req: Request, res: Response): Promise<void> {
  const { consent: _consent, ...input } = req.body as CreateLeadInput & { consent: true };
  const lead = await createLead(input);
  successResponse(res, 201, "Follow-up request received", { _id: lead._id });
}
