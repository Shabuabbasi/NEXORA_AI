import { Audit } from "../models/Audit.js";
import { Lead, leadStatuses, type LeadStatus } from "../models/Lead.js";
import { User, type UserRole } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { hashPassword } from "./authService.js";

export async function getDashboardStats() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [totalAudits, completedAudits, failedAudits, auditsLast7Days, totalLeads, statusRows, leadsLast7Days] =
    await Promise.all([
      Audit.countDocuments(),
      Audit.countDocuments({ status: "completed" }),
      Audit.countDocuments({ status: "failed" }),
      Audit.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      Lead.countDocuments(),
      Lead.aggregate<{ _id: LeadStatus; count: number }>([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Lead.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
    ]);

  const leadsByStatus = Object.fromEntries(leadStatuses.map((status) => [status, 0])) as Record<
    LeadStatus,
    number
  >;
  for (const row of statusRows) {
    if (row._id in leadsByStatus) leadsByStatus[row._id] = row.count;
  }

  return {
    totalAudits,
    completedAudits,
    failedAudits,
    auditsLast7Days,
    totalLeads,
    newLeads: leadsByStatus.new,
    leadsLast7Days,
    leadsByStatus,
  };
}

export interface AuditListQuery {
  search?: string;
  status?: "pending" | "in_progress" | "completed" | "failed";
  page: number;
  limit: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listAudits(query: AuditListQuery) {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.search) filter.websiteUrl = new RegExp(escapeRegex(query.search), "i");

  const [audits, total] = await Promise.all([
    Audit.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .select("websiteUrl device status scores recommendationsStatus failureReason createdAt")
      .lean(),
    Audit.countDocuments(filter),
  ]);

  const leads = await Lead.find({ audit: { $in: audits.map((audit) => audit._id) } })
    .select("audit email name status")
    .lean();
  const leadsByAudit = new Map(leads.map((lead) => [String(lead.audit), lead]));

  const items = audits.map((audit) => {
    const lead = leadsByAudit.get(String(audit._id));
    return {
      ...audit,
      lead: lead
        ? { _id: lead._id, email: lead.email, name: lead.name, status: lead.status }
        : null,
    };
  });

  return { items, total, page: query.page, limit: query.limit };
}

export async function listTeam() {
  return User.find({ active: true }).sort({ name: 1 }).select("name email role createdAt").lean();
}

export interface CreateTeamMemberInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export async function createTeamMember(input: CreateTeamMemberInput) {
  const exists = await User.exists({ email: input.email });
  if (exists) {
    throw new AppError(409, "A team member with this email already exists.", "CONFLICT");
  }

  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: input.role,
  });

  return { _id: user._id, name: user.name, email: user.email, role: user.role };
}
