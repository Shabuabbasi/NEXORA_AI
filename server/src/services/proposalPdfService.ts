import PDFDocument from "pdfkit";
import { sanitizePdfText } from "./pdfReportService.js";

type PdfDocument = InstanceType<typeof PDFDocument>;

export interface ProposalPdfInput {
  title: string;
  clientName: string;
  businessName: string;
  websiteUrl: string;
  selectedFindings: Array<{ title: string; category: string; impact: string; summary: string }>;
  objectives: string[];
  services: Array<{ name: string; description: string; estimatedCost: number }>;
  deliverables: string[];
  timeline: string;
  currency: string;
  assumptions: string;
  updatedAt: Date;
}

const margin = 48;
const footerSpace = 64;
const currencySymbols: Record<string, string> = { USD: "$", EUR: "EUR ", GBP: "GBP ", PKR: "PKR " };

export function formatMoney(amount: number, currency: string): string {
  const symbol = currencySymbols[currency] ?? `${currency} `;
  return `${symbol}${amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function width(document: PdfDocument): number {
  return document.page.width - margin * 2;
}

function ensureSpace(document: PdfDocument, height: number): void {
  if (document.y + height > document.page.height - document.page.margins.bottom) {
    document.addPage();
  }
}

function text(
  document: PdfDocument,
  value: string,
  options: { font?: string; size?: number; color?: string; gap?: number; align?: "left" | "right" } = {}
): void {
  document
    .font(options.font ?? "Helvetica")
    .fontSize(options.size ?? 10)
    .fillColor(options.color ?? "#333E54")
    .text(sanitizePdfText(value), margin, document.y, {
      width: width(document),
      lineGap: options.gap ?? 2,
      align: options.align ?? "left",
    });
}

function section(document: PdfDocument, title: string): void {
  ensureSpace(document, 44);
  document.moveDown(0.8);
  text(document, title, { font: "Helvetica-Bold", size: 13, color: "#14213A" });
  document.moveDown(0.3);
}

function bulletList(document: PdfDocument, items: string[]): void {
  for (const item of items) {
    ensureSpace(document, 24);
    text(document, `- ${item}`, { size: 10 });
  }
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export async function generateProposalPdf(input: ProposalPdfInput): Promise<Buffer> {
  const document = new PDFDocument({
    size: "A4",
    margins: { top: 44, right: margin, bottom: footerSpace, left: margin },
    bufferPages: true,
    info: {
      Title: input.title,
      Author: "Rabeeb Codes Technologies",
      Subject: "Draft service proposal (estimates only)",
    },
  });

  const chunks: Buffer[] = [];
  const completed = new Promise<Buffer>((resolve, reject) => {
    document.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);
  });

  try {
    document.rect(0, 0, document.page.width, 14).fill("#6C55D9");
    document.y = 43;
    text(document, "Rabeeb Codes Technologies", { font: "Helvetica-Bold", size: 20, color: "#172039" });
    text(document, "Service Proposal - Draft", { font: "Helvetica-Bold", size: 15, color: "#4A3FA1" });
    text(document, "Prepared with NEXORA AI", { size: 9, color: "#65708A" });
    document.moveDown(0.8);
    text(document, input.title, { font: "Helvetica-Bold", size: 14, color: "#172039" });
    document.moveDown(0.4);

    const details: Array<[string, string]> = [
      ["Prepared for", [input.clientName, input.businessName].filter(Boolean).join(", ") || "Not specified"],
      ["Website", input.websiteUrl || "Not specified"],
      ["Date", formatDate(input.updatedAt)],
    ];
    for (const [label, value] of details) {
      text(document, `${label}: ${value}`, { size: 10 });
    }

    document.moveDown(0.6);
    ensureSpace(document, 52);
    const noticeY = document.y;
    document.roundedRect(margin, noticeY, width(document), 38, 4).fill("#FFF1D6");
    document
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor("#80510C")
      .text(
        "Estimates only. Prices and timelines in this document are estimates, not a quotation or a commitment, and are subject to confirmation.",
        margin + 10,
        noticeY + 7,
        { width: width(document) - 20, lineGap: 2 }
      );
    document.y = noticeY + 46;

    if (input.objectives.length > 0) {
      section(document, "Objectives");
      bulletList(document, input.objectives);
    }

    if (input.selectedFindings.length > 0) {
      section(document, "Audit findings addressed");
      text(
        document,
        "Source: Google PageSpeed Insights (Lighthouse). Priority is estimated from Lighthouse data.",
        { size: 8, color: "#68738A" }
      );
      document.moveDown(0.3);
      for (const finding of input.selectedFindings) {
        ensureSpace(document, 40);
        text(document, `${finding.title} (${finding.category}, estimated priority: ${finding.impact})`, {
          font: "Helvetica-Bold",
          size: 10,
          color: "#202A3D",
        });
        if (finding.summary) text(document, finding.summary, { size: 9, color: "#3D4961" });
        document.moveDown(0.3);
      }
    }

    section(document, "Proposed services and estimated budget");
    if (input.services.length === 0) {
      text(document, "No services have been added yet.", { size: 10, color: "#59657A" });
    }
    let total = 0;
    for (const service of input.services) {
      ensureSpace(document, 52);
      total += service.estimatedCost;
      const rowY = document.y;
      document
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor("#202A3D")
        .text(sanitizePdfText(service.name), margin, rowY, { width: width(document) - 110 });
      document
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor("#202A3D")
        .text(`${formatMoney(service.estimatedCost, input.currency)} (est.)`, margin, rowY, {
          width: width(document),
          align: "right",
        });
      document.x = margin;
      if (service.description) text(document, service.description, { size: 9, color: "#3D4961" });
      document.moveDown(0.4);
    }
    if (input.services.length > 0) {
      ensureSpace(document, 30);
      document.moveDown(0.2);
      text(document, `Total estimated budget: ${formatMoney(total, input.currency)}`, {
        font: "Helvetica-Bold",
        size: 12,
        color: "#4A3FA1",
        align: "right",
      });
    }

    if (input.deliverables.length > 0) {
      section(document, "Deliverables");
      bulletList(document, input.deliverables);
    }

    section(document, "Estimated timeline");
    text(document, input.timeline || "To be confirmed", { size: 10 });

    if (input.assumptions) {
      section(document, "Assumptions and notes");
      text(document, input.assumptions, { size: 9, color: "#3D4961" });
    }

    const range = document.bufferedPageRange();
    for (let index = 0; index < range.count; index += 1) {
      document.switchToPage(range.start + index);
      const bottom = document.page.margins.bottom;
      document.page.margins.bottom = 20;
      document
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#748096")
        .text(
          "Rabeeb Codes Technologies - draft proposal. Prices and timelines are estimates, not commitments.",
          margin,
          document.page.height - 40,
          { width: width(document) - 70, lineBreak: false }
        );
      document.text(`Page ${index + 1} of ${range.count}`, document.page.width - margin - 68, document.page.height - 40, {
        width: 68,
        align: "right",
        lineBreak: false,
      });
      document.page.margins.bottom = bottom;
    }

    document.end();
  } catch (error) {
    document.destroy(error instanceof Error ? error : new Error("PDF generation failed"));
  }

  return completed;
}
