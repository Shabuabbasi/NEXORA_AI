import { Lead } from "../models/Lead.js";

export interface CreateLeadInput {
  name: string;
  email: string;
  businessName: string;
  websiteUrl?: string;
  status?: "new" | "contacted" | "qualified" | "converted" | "closed";
  notes?: string;
  audit?: string;
}

export async function createLead(input: CreateLeadInput) {
  return Lead.create({
    name: input.name,
    email: input.email,
    businessName: input.businessName,
    websiteUrl: input.websiteUrl ?? "",
    status: input.status ?? "new",
    notes: input.notes ?? "",
    audit: input.audit ?? null,
  });
}
