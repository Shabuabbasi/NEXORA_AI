import type { Request, Response } from "express";
import { z } from "zod";
import {
  createTeamMember,
  getDashboardStats,
  listAudits,
  listTeam,
} from "../services/adminService.js";
import { getAuditById } from "../services/auditService.js";
import {
  addLeadNote,
  deleteLead,
  getLeadDetail,
  listLeads,
  updateLead,
} from "../services/leadService.js";
import { leadStatuses } from "../models/Lead.js";
import { userRoles } from "../models/User.js";
import { successResponse } from "../utils/responses.js";

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Id must be a 24-character hexadecimal value");

export const idParamsSchema = z.object({ id: objectIdSchema });

const pagingSchema = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const auditListQuerySchema = z.object({
  ...pagingSchema,
  search: z.string().trim().max(200).optional(),
  status: z.enum(["pending", "in_progress", "completed", "failed"]).optional(),
});

const leadListQuerySchema = z.object({
  ...pagingSchema,
  search: z.string().trim().max(200).optional(),
  status: z.enum(leadStatuses).optional(),
  assignedTo: z.union([objectIdSchema, z.literal("unassigned")]).optional(),
});

export const updateLeadSchema = z
  .object({
    status: z.enum(leadStatuses).optional(),
    assignedTo: objectIdSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => value.status !== undefined || value.assignedTo !== undefined, {
    message: "Provide a status or an assignee",
  });

export const addNoteSchema = z.object({ body: z.string().trim().min(1).max(4000) }).strict();

export const createTeamMemberSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    password: z.string().min(12).max(128),
    role: z.enum(userRoles).default("staff"),
  })
  .strict();

export async function stats(_req: Request, res: Response): Promise<void> {
  successResponse(res, 200, "Dashboard statistics", await getDashboardStats());
}

export async function auditList(req: Request, res: Response): Promise<void> {
  const query = auditListQuerySchema.parse(req.query);
  successResponse(res, 200, "Audits retrieved", await listAudits(query));
}

export async function auditDetail(req: Request, res: Response): Promise<void> {
  const audit = await getAuditById(String(req.params.id));
  successResponse(res, 200, "Audit retrieved", audit);
}

export async function leadList(req: Request, res: Response): Promise<void> {
  const query = leadListQuerySchema.parse(req.query);
  successResponse(res, 200, "Leads retrieved", await listLeads(query));
}

export async function leadDetail(req: Request, res: Response): Promise<void> {
  successResponse(res, 200, "Lead retrieved", await getLeadDetail(String(req.params.id)));
}

export async function leadUpdate(req: Request, res: Response): Promise<void> {
  successResponse(res, 200, "Lead updated", await updateLead(String(req.params.id), req.body));
}

export async function leadAddNote(req: Request, res: Response): Promise<void> {
  const detail = await addLeadNote(String(req.params.id), req.body.body, req.user!);
  successResponse(res, 201, "Note added", detail);
}

export async function leadDelete(req: Request, res: Response): Promise<void> {
  await deleteLead(String(req.params.id));
  successResponse(res, 200, "Lead deleted");
}

export async function teamList(_req: Request, res: Response): Promise<void> {
  successResponse(res, 200, "Team retrieved", await listTeam());
}

export async function teamCreate(req: Request, res: Response): Promise<void> {
  successResponse(res, 201, "Team member created", await createTeamMember(req.body));
}
