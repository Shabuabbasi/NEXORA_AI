import type { Request, Response } from "express";
import { z } from "zod";
import {
  createProposalDraft,
  deleteProposal,
  getProposal,
  proposalTotal,
  updateProposal,
} from "../services/proposalService.js";
import { generateProposalPdf } from "../services/proposalPdfService.js";
import { successResponse } from "../utils/responses.js";

const shortText = (max: number) => z.string().trim().max(max);

export const createProposalSchema = z
  .object({
    findingTitles: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
  })
  .strict();

export const updateProposalSchema = z
  .object({
    title: shortText(200).min(1),
    clientName: shortText(150),
    businessName: shortText(150),
    websiteUrl: shortText(2048),
    objectives: z.array(shortText(500).min(1)).max(20),
    services: z
      .array(
        z
          .object({
            name: shortText(150).min(1),
            description: shortText(800),
            estimatedCost: z.number().finite().min(0).max(100_000_000),
          })
          .strict()
      )
      .max(20),
    deliverables: z.array(shortText(500).min(1)).max(30),
    timeline: shortText(500),
    currency: z.enum(["USD", "EUR", "GBP", "PKR"]),
    assumptions: shortText(2000),
  })
  .strict();

interface StoredProposal {
  title: string;
  clientName?: string | null;
  businessName?: string | null;
  websiteUrl?: string | null;
  selectedFindings: Array<{
    title: string;
    category?: string | null;
    impact?: string | null;
    summary?: string | null;
  }>;
  objectives: string[];
  services: Array<{ name: string; description?: string | null; estimatedCost?: number | null }>;
  deliverables: string[];
  timeline?: string | null;
  currency?: string | null;
  assumptions?: string | null;
  updatedAt?: unknown;
}

function present(proposal: Awaited<ReturnType<typeof getProposal>>) {
  const plain = proposal.toObject() as StoredProposal;
  return { ...plain, totalEstimate: proposalTotal(plain.services) };
}

export async function proposalCreate(req: Request, res: Response): Promise<void> {
  const proposal = await createProposalDraft(
    String(req.params.id),
    req.body.findingTitles,
    req.user!
  );
  successResponse(res, 201, "Proposal draft created", present(proposal));
}

export async function proposalGet(req: Request, res: Response): Promise<void> {
  successResponse(res, 200, "Proposal retrieved", present(await getProposal(String(req.params.id))));
}

export async function proposalUpdate(req: Request, res: Response): Promise<void> {
  const proposal = await updateProposal(String(req.params.id), req.body);
  successResponse(res, 200, "Proposal saved", present(proposal));
}

export async function proposalDelete(req: Request, res: Response): Promise<void> {
  await deleteProposal(String(req.params.id));
  successResponse(res, 200, "Proposal deleted");
}

export async function proposalPdf(req: Request, res: Response): Promise<void> {
  const proposal = await getProposal(String(req.params.id));
  const plain = proposal.toObject() as StoredProposal;
  const updatedAt = plain.updatedAt instanceof Date ? plain.updatedAt : new Date();
  const pdf = await generateProposalPdf({
    title: plain.title,
    clientName: plain.clientName ?? "",
    businessName: plain.businessName ?? "",
    websiteUrl: plain.websiteUrl ?? "",
    selectedFindings: plain.selectedFindings.map((finding) => ({
      title: finding.title,
      category: finding.category ?? "",
      impact: finding.impact ?? "",
      summary: finding.summary ?? "",
    })),
    objectives: plain.objectives,
    services: plain.services.map((service) => ({
      name: service.name,
      description: service.description ?? "",
      estimatedCost: service.estimatedCost ?? 0,
    })),
    deliverables: plain.deliverables,
    timeline: plain.timeline ?? "",
    currency: plain.currency ?? "USD",
    assumptions: plain.assumptions ?? "",
    updatedAt,
  });

  const filename = `nexora-proposal-${updatedAt.toISOString().slice(0, 10)}-${String(proposal._id).slice(-6)}.pdf`;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.status(200).send(pdf);
}
