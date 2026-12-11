import { Types } from "mongoose";
import { Audit } from "../models/Audit.js";
import { Lead, leadStatuses, type LeadStatus } from "../models/Lead.js";
import { Proposal } from "../models/Proposal.js";
import { User } from "../models/User.js";
import type { SessionUser } from "./authService.js";
import { AppError } from "../utils/AppError.js";

export interface CreateLeadInput {
  email: string;
  name?: string;
  businessName?: string;
  message?: string;
  audit?: string;
}

/** Visitor follow-up request. Status and notes can never be set from the public form. */
export async function createLead(input: CreateLeadInput) {
  let websiteUrl = "";
  let auditId: Types.ObjectId | null = null;

  if (input.audit) {
    const audit = await Audit.findById(input.audit).select("websiteUrl");
    if (!audit) throw new AppError(404, "Audit not found", "AUDIT_NOT_FOUND");
    websiteUrl = audit.websiteUrl;
    auditId = audit._id;

    // Repeated clicks on the same audit should not create duplicate leads.
    const existing = await Lead.findOne({ audit: auditId, email: input.email });
    if (existing) return existing;
  }

  return Lead.create({
    email: input.email,
    name: input.name ?? "",
    businessName: input.businessName ?? "",
    message: input.message ?? "",
    websiteUrl,
    audit: auditId,
    consentAt: new Date(),
  });
}

export interface LeadListQuery {
  status?: LeadStatus;
  search?: string;
  assignedTo?: string;
  page: number;
  limit: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listLeads(query: LeadListQuery) {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.assignedTo === "unassigned") filter.assignedTo = null;
  else if (query.assignedTo) filter.assignedTo = query.assignedTo;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [
      { email: pattern },
      { name: pattern },
      { businessName: pattern },
      { websiteUrl: pattern },
    ];
  }

  const [items, total] = await Promise.all([
    Lead.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate("assignedTo", "name email")
      .select("-notes")
      .lean(),
    Lead.countDocuments(filter),
  ]);

  return { items, total, page: query.page, limit: query.limit };
}

export async function getLeadDetail(id: string) {
  const lead = await Lead.findById(id).populate("assignedTo", "name email").lean();
  if (!lead) throw new AppError(404, "Lead not found", "LEAD_NOT_FOUND");

  const [audit, proposals] = await Promise.all([
    lead.audit ? Audit.findById(lead.audit).lean() : null,
    Proposal.find({ lead: lead._id })
      .sort({ updatedAt: -1 })
      .select("title updatedAt createdAt")
      .lean(),
  ]);

  return { lead, audit, proposals };
}

export interface LeadUpdateInput {
  status?: LeadStatus;
  assignedTo?: string | null;
}

export async function updateLead(id: string, input: LeadUpdateInput) {
  const lead = await Lead.findById(id);
  if (!lead) throw new AppError(404, "Lead not found", "LEAD_NOT_FOUND");

  if (input.status !== undefined) {
    if (!leadStatuses.includes(input.status)) {
      throw new AppError(400, "Invalid lead status", "VALIDATION_ERROR");
    }
    lead.status = input.status;
  }

  if (input.assignedTo !== undefined) {
    if (input.assignedTo === null) {
      lead.assignedTo = null;
    } else {
      const assignee = await User.findOne({ _id: input.assignedTo, active: true });
      if (!assignee) throw new AppError(400, "Assignee not found", "ASSIGNEE_NOT_FOUND");
      lead.assignedTo = assignee._id;
    }
  }

  await lead.save();
  return getLeadDetail(id);
}

export async function addLeadNote(id: string, body: string, author: SessionUser) {
  const lead = await Lead.findById(id);
  if (!lead) throw new AppError(404, "Lead not found", "LEAD_NOT_FOUND");

  lead.notes.push({ body, authorName: author.name, author: new Types.ObjectId(author.id) });
  await lead.save();
  return getLeadDetail(id);
}

export async function deleteLead(id: string): Promise<void> {
  const lead = await Lead.findById(id);
  if (!lead) throw new AppError(404, "Lead not found", "LEAD_NOT_FOUND");
  await Proposal.deleteMany({ lead: lead._id });
  await lead.deleteOne();
}
