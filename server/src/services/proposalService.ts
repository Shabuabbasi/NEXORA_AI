import { Types } from "mongoose";
import { Audit } from "../models/Audit.js";
import { Lead } from "../models/Lead.js";
import { Proposal } from "../models/Proposal.js";
import { AppError } from "../utils/AppError.js";
import type { SessionUser } from "./authService.js";
import {
  asRecord,
  canonicalFindingCategory,
  findingImpact,
  finiteNumber,
  readFindings,
} from "./pdfReportService.js";

export interface DraftFinding {
  title: string;
  category: string;
  impact: string;
  summary: string;
}

export interface DraftService {
  name: string;
  description: string;
  estimatedCost: number;
}

export interface ProposalDraft {
  title: string;
  clientName: string;
  businessName: string;
  websiteUrl: string;
  selectedFindings: DraftFinding[];
  objectives: string[];
  services: DraftService[];
  deliverables: string[];
  timeline: string;
  currency: "USD";
  assumptions: string;
}

interface CategoryPlan {
  service: string;
  scoreKey: string | null;
  scoreLabel: string;
  description: string;
  deliverable: string;
  baseCost: number;
  perFindingCost: number;
}

// Planning heuristics only. Every number produced from these is shown as an editable
// estimate and labelled as such in the UI and the PDF.
const categoryPlans: Record<string, CategoryPlan> = {
  Performance: {
    service: "Website performance optimization",
    scoreKey: "performance",
    scoreLabel: "Performance",
    description:
      "Address the selected performance findings, such as asset delivery, render-blocking resources and main-thread work.",
    deliverable: "Performance fixes for the selected findings, verified against a Lighthouse re-test",
    baseCost: 400,
    perFindingCost: 150,
  },
  Accessibility: {
    service: "Accessibility remediation",
    scoreKey: "accessibility",
    scoreLabel: "Accessibility",
    description:
      "Fix the selected accessibility issues so the site is easier to use with assistive technology and keyboards.",
    deliverable: "Accessibility fixes for the selected findings and a short remediation summary",
    baseCost: 300,
    perFindingCost: 100,
  },
  "Best Practices": {
    service: "Best-practices and security hardening",
    scoreKey: "best-practices",
    scoreLabel: "Best Practices",
    description:
      "Resolve the selected best-practice findings, such as insecure resources, deprecated APIs and console errors.",
    deliverable: "Best-practice fixes for the selected findings",
    baseCost: 250,
    perFindingCost: 100,
  },
  SEO: {
    service: "Technical SEO improvements",
    scoreKey: "seo",
    scoreLabel: "SEO",
    description:
      "Fix the selected technical SEO findings, such as metadata, crawlability and structured content.",
    deliverable: "Technical SEO fixes for the selected findings",
    baseCost: 300,
    perFindingCost: 100,
  },
  Other: {
    service: "Technical review and fixes",
    scoreKey: null,
    scoreLabel: "Other",
    description: "Review and resolve the remaining selected findings.",
    deliverable: "Fixes for the remaining selected findings",
    baseCost: 200,
    perFindingCost: 100,
  },
};

function stripMarkdown(value: string): string {
  return value
    .replace(/\[(?:Learn|See|Read)[^\]]*\]\([^)]+\)\.?/gi, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .replace(/(?:^|(?<=[.!?]))\s*(?:Learn|See|Read) (?:more|how)\b[^.!?]*[.!?]?/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function shorten(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;
}

function estimateTimeline(findingCount: number): string {
  if (findingCount === 0) return "To be confirmed after a scoping call";
  if (findingCount <= 4) return "Approximately 1-2 weeks (estimate)";
  if (findingCount <= 10) return "Approximately 2-4 weeks (estimate)";
  return "Approximately 4-6 weeks (estimate)";
}

export const defaultProposalAssumptions =
  "All prices and timelines in this proposal are estimates based on an automated Google PageSpeed Insights audit. " +
  "They are not a quotation or commitment and will be confirmed after a scoping discussion. " +
  "Audit results can change over time.";

interface DraftSource {
  lead: { name?: string | null; businessName?: string | null; websiteUrl?: string | null };
  audit: { websiteUrl?: string | null; device?: unknown; scores?: unknown; findings?: unknown } | null;
  findingTitles: string[];
}

/** Pure function: builds an editable draft only from findings the admin selected. */
export function buildProposalDraft(source: DraftSource): ProposalDraft {
  const scores = asRecord(source.audit?.scores);
  const available = readFindings(source.audit?.findings);
  const wanted = new Set(source.findingTitles);
  const selected = available.filter((finding) => wanted.has(finding.title));

  const selectedFindings: DraftFinding[] = selected.map((finding) => ({
    title: finding.title,
    category: canonicalFindingCategory(finding.category),
    impact: findingImpact(finding, scores).label,
    summary: shorten(stripMarkdown(finding.description), 280),
  }));

  const byCategory = new Map<string, DraftFinding[]>();
  for (const finding of selectedFindings) {
    byCategory.set(finding.category, [...(byCategory.get(finding.category) ?? []), finding]);
  }

  const device = source.audit?.device === "mobile" ? "mobile" : "desktop";
  const objectives: string[] = [];
  const services: DraftService[] = [];
  const deliverables: string[] = [];

  for (const [category, findings] of byCategory) {
    const plan = categoryPlans[category] ?? categoryPlans.Other;
    const score = plan.scoreKey ? finiteNumber(scores[plan.scoreKey]) : null;
    const count = `${findings.length} selected ${findings.length === 1 ? "finding" : "findings"}`;
    objectives.push(
      score === null
        ? `Resolve ${count} in the ${plan.scoreLabel} category identified by the audit.`
        : score >= 90
          ? `Resolve ${count} in the ${plan.scoreLabel} category. The measured score is already ${score}/100 on Google PageSpeed Insights (${device}); the aim is to keep it high while addressing the remaining items.`
          : `Improve the ${plan.scoreLabel} score, measured at ${score}/100 on Google PageSpeed Insights (${device}), by resolving ${count}.`
    );
    services.push({
      name: plan.service,
      description: `${plan.description} Covers: ${findings.map((finding) => finding.title).join("; ")}.`,
      estimatedCost: plan.baseCost + plan.perFindingCost * findings.length,
    });
    deliverables.push(plan.deliverable);
  }

  if (selectedFindings.length > 0) {
    deliverables.push("Post-implementation Lighthouse re-test and before/after comparison");
  }

  const businessName = source.lead.businessName?.trim() ?? "";
  const websiteUrl = source.lead.websiteUrl?.trim() || source.audit?.websiteUrl?.trim() || "";

  return {
    title: businessName ? `Website improvement proposal for ${businessName}` : "Website improvement proposal",
    clientName: source.lead.name?.trim() ?? "",
    businessName,
    websiteUrl,
    selectedFindings,
    objectives,
    services,
    deliverables,
    timeline: estimateTimeline(selectedFindings.length),
    currency: "USD",
    assumptions: defaultProposalAssumptions,
  };
}

export async function createProposalDraft(leadId: string, findingTitles: string[], user: SessionUser) {
  const lead = await Lead.findById(leadId).lean();
  if (!lead) throw new AppError(404, "Lead not found", "LEAD_NOT_FOUND");

  const audit = lead.audit ? await Audit.findById(lead.audit).lean() : null;
  if (findingTitles.length > 0 && !audit) {
    throw new AppError(400, "This lead has no audit to select findings from.", "VALIDATION_ERROR");
  }

  const draft = buildProposalDraft({ lead, audit, findingTitles });
  if (findingTitles.length > 0 && draft.selectedFindings.length === 0) {
    throw new AppError(400, "None of the selected findings exist in this audit.", "VALIDATION_ERROR");
  }

  return Proposal.create({
    ...draft,
    lead: lead._id,
    audit: lead.audit ?? null,
    createdBy: new Types.ObjectId(user.id),
  });
}

export async function getProposal(id: string) {
  const proposal = await Proposal.findById(id);
  if (!proposal) throw new AppError(404, "Proposal not found", "PROPOSAL_NOT_FOUND");
  return proposal;
}

export interface ProposalUpdateInput {
  title: string;
  clientName: string;
  businessName: string;
  websiteUrl: string;
  objectives: string[];
  services: DraftService[];
  deliverables: string[];
  timeline: string;
  currency: "USD" | "EUR" | "GBP" | "PKR";
  assumptions: string;
}

export async function updateProposal(id: string, input: ProposalUpdateInput) {
  const proposal = await getProposal(id);
  proposal.set(input);
  await proposal.save();
  return proposal;
}

export async function deleteProposal(id: string): Promise<void> {
  const proposal = await getProposal(id);
  await proposal.deleteOne();
}

export function proposalTotal(services: Array<{ estimatedCost?: number | null }>): number {
  return services.reduce((sum, service) => sum + (service.estimatedCost ?? 0), 0);
}
