import PDFDocument from "pdfkit";
import type { HydratedDocument } from "mongoose";
import type { AuditDocument as AuditSchema } from "../models/Audit.js";

type AuditReportDocument = HydratedDocument<AuditSchema>;
type PdfDocument = InstanceType<typeof PDFDocument>;

interface ReportFinding {
  title: string;
  description: string;
  displayValue: string | null;
  category: string | null;
  score: number;
  severity: string | null;
  opportunitySavings: {
    milliseconds: number | null;
    bytes: number | null;
  };
}

interface FindingImpact {
  label: string;
  order: number;
  basedOnScore: boolean;
}

interface ReportRecommendation {
  priority: "High" | "Medium" | "Low";
  title: string;
  action: string;
  businessReason: string;
}

const pageMargin = 48;
const pageFooterSpace = 68;
const coreMetrics = [
  ["firstContentfulPaint", "First Contentful Paint"],
  ["largestContentfulPaint", "Largest Contentful Paint"],
  ["speedIndex", "Speed Index"],
  ["totalBlockingTime", "Total Blocking Time"],
  ["cumulativeLayoutShift", "Cumulative Layout Shift"],
] as const;
const categoryScores = [
  ["performance", "Performance"],
  ["accessibility", "Accessibility"],
  ["best-practices", "Best Practices"],
  ["seo", "SEO"],
] as const;
const findingCategoryOrder = ["Performance", "Accessibility", "Best Practices", "SEO", "Other"];
const metricFindingTitles = new Set(
  [
    "First Contentful Paint",
    "Largest Contentful Paint",
    "Speed Index",
    "Total Blocking Time",
    "Cumulative Layout Shift",
    "Time to Interactive",
    "Max Potential First Input Delay",
  ].map((title) => title.toLowerCase().replace(/[^a-z]/g, ""))
);
const priorityOrder = ["High", "Medium", "Low"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value instanceof Map) return Object.fromEntries(value.entries());
  return isRecord(value) ? value : {};
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function sanitizePdfText(value: unknown): string {
  if (typeof value !== "string") return "";

  const normalized = value
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[•·]/g, "-")
    .replace(/×/g, "x")
    .replace(/€/g, "EUR")
    .replace(/™/g, "TM")
    .replace(/®/g, "(R)")
    .replace(/©/g, "(c)")
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/\u00ad/g, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");

  let safeText = "";
  for (const character of normalized) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (
      character === "\n" ||
      character === "\r" ||
      character === "\t" ||
      (codePoint >= 32 && codePoint <= 126) ||
      (codePoint >= 160 && codePoint <= 255)
    ) {
      safeText += character;
    } else {
      safeText += "?";
    }
  }
  return safeText;
}

function stripMarkdownLinks(value: string): string {
  return value
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/(`{1,3})(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/(^|\n)\s{0,3}#{1,6}\s+/g, "$1")
    .replace(/(^|\n)\s*>\s?/g, "$1")
    .replace(/(^|\n)\s*[-+*]\s+/g, "$1");
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z]/g, "");
}

function impactOrder(value: string): number {
  switch (value.trim().toLowerCase().replace(/[\s_-]/g, "")) {
    case "high":
    case "critical":
    case "poor":
      return 0;
    case "medium":
    case "moderate":
    case "needsimprovement":
      return 1;
    case "low":
      return 2;
    default:
      return 3;
  }
}

function findingImpact(finding: ReportFinding): FindingImpact {
  const severity = finding.severity?.trim();
  if (severity && severity.toLowerCase() !== "not rated") {
    return { label: severity, order: impactOrder(severity), basedOnScore: false };
  }
  if (finding.score < 0.5) return { label: "High", order: 0, basedOnScore: true };
  if (finding.score < 0.75) return { label: "Medium", order: 1, basedOnScore: true };
  return { label: "Low", order: 2, basedOnScore: true };
}

function readFindings(value: unknown): ReportFinding[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item): ReportFinding[] => {
    if (!isRecord(item) || typeof item.title !== "string") return [];
    const score = finiteNumber(item.score);
    if (score === null || score >= 0.9 || metricFindingTitles.has(normalizeTitle(item.title))) {
      return [];
    }
    const savings = asRecord(item.opportunitySavings);
    return [{
      title: item.title,
      description: typeof item.description === "string" ? item.description : "",
      displayValue: nullableString(item.displayValue),
      category: nullableString(item.category),
      score,
      severity: nullableString(item.severity),
      opportunitySavings: {
        milliseconds: finiteNumber(savings.milliseconds),
        bytes: finiteNumber(savings.bytes),
      },
    }];
  });
}

function compareSavings(left: ReportFinding, right: ReportFinding): number {
  const leftMs = left.opportunitySavings.milliseconds;
  const rightMs = right.opportunitySavings.milliseconds;
  if (leftMs !== null && rightMs !== null && leftMs !== rightMs) return rightMs - leftMs;
  if (leftMs !== null && rightMs === null) return -1;
  if (leftMs === null && rightMs !== null) return 1;

  const leftBytes = left.opportunitySavings.bytes;
  const rightBytes = right.opportunitySavings.bytes;
  if (leftBytes !== null && rightBytes !== null && leftBytes !== rightBytes) return rightBytes - leftBytes;
  if (leftBytes !== null && rightBytes === null) return -1;
  if (leftBytes === null && rightBytes !== null) return 1;
  return 0;
}

function prepareFindings(value: unknown): ReportFinding[] {
  const visible = readFindings(value).sort((left, right) => {
    const leftImpact = findingImpact(left);
    const rightImpact = findingImpact(right);
    if (leftImpact.order !== rightImpact.order) return leftImpact.order - rightImpact.order;
    return compareSavings(left, right);
  });
  const grouped = new Map<string, ReportFinding[]>();
  for (const finding of visible) {
    const category = canonicalFindingCategory(finding.category);
    const group = grouped.get(category) ?? [];
    group.push(finding);
    grouped.set(category, group);
  }
  return findingCategoryOrder.flatMap((category) => grouped.get(category) ?? []);
}

function canonicalFindingCategory(category: string | null): string {
  const normalized = (category ?? "").toLowerCase().replace(/[^a-z]/g, "");
  switch (normalized) {
    case "performance":
      return "Performance";
    case "accessibility":
      return "Accessibility";
    case "bestpractices":
      return "Best Practices";
    case "seo":
      return "SEO";
    default:
      return "Other";
  }
}

function scoreBand(score: number): { label: string; fill: string; text: string } {
  if (score < 50) return { label: "Poor", fill: "#FCE4E4", text: "#8C2424" };
  if (score < 90) {
    return { label: "Needs improvement", fill: "#FFF1D6", text: "#80510C" };
  }
  return { label: "Good", fill: "#DDF3E4", text: "#1C6836" };
}

function formatAuditDate(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value ?? ""));
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function ensureSpace(document: PdfDocument, requiredHeight: number): void {
  const bottom = document.page.height - document.page.margins.bottom;
  if (document.y + requiredHeight > bottom) document.addPage();
}

function addSectionTitle(document: PdfDocument, title: string): void {
  ensureSpace(document, 34);
  document.moveDown(0.7);
  document.font("Helvetica-Bold").fontSize(13).fillColor("#14213A");
  document.text(sanitizePdfText(title), { width: document.page.width - pageMargin * 2 });
  document.moveDown(0.4);
}

function addHeader(document: PdfDocument): void {
  const pageWidth = document.page.width;
  document.rect(0, 0, pageWidth, 14).fill("#6C55D9");
  document.y = 43;
  document.font("Helvetica-Bold").fontSize(20).fillColor("#172039");
  document.text("Rabeeb Codes Technologies", pageMargin, document.y);
  document.moveDown(0.25);
  document.font("Helvetica-Bold").fontSize(15).fillColor("#4A3FA1");
  document.text("Website Audit Report", pageMargin, document.y);
  document.moveDown(0.2);
  document.font("Helvetica").fontSize(9).fillColor("#65708A");
  document.text("Powered by NEXORA AI", pageMargin, document.y);
  document.moveDown(1.1);
}

function addAuditDetails(
  document: PdfDocument,
  websiteUrl: string,
  date: string,
  device: string
): void {
  addSectionTitle(document, "Audit details");
  const details = [
    ["Website URL", websiteUrl],
    ["Audit date", date],
    ["Device", device],
  ] as const;
  for (const [label, value] of details) {
    ensureSpace(document, 24);
    document.font("Helvetica-Bold").fontSize(9).fillColor("#3D4961");
    document.text(`${label}:`, pageMargin, document.y, { continued: true });
    document.font("Helvetica").fontSize(9).fillColor("#222B3D");
    document.text(` ${sanitizePdfText(value)}`, {
      width: document.page.width - pageMargin * 2,
    });
  }
  document.moveDown(0.5);
}

function addScoreBlock(document: PdfDocument, scores: Record<string, unknown>): void {
  addSectionTitle(document, "Category scores");
  ensureSpace(document, 78);

  const gap = 8;
  const cardWidth = (document.page.width - pageMargin * 2 - gap * 3) / 4;
  const cardHeight = 68;
  const rowY = document.y;

  categoryScores.forEach(([key, label], index) => {
    const score = finiteNumber(scores[key]);
    const band = score === null ? { label: "Unavailable", fill: "#EEF0F4", text: "#626B7C" } : scoreBand(score);
    const x = pageMargin + index * (cardWidth + gap);
    document.roundedRect(x, rowY, cardWidth, cardHeight, 5).fill(band.fill);
    document.font("Helvetica-Bold").fontSize(8).fillColor("#303B50");
    document.text(sanitizePdfText(label), x + 8, rowY + 9, { width: cardWidth - 16 });
    document.font("Helvetica-Bold").fontSize(16).fillColor(band.text);
    document.text(score === null ? "Unavailable" : `${score}`, x + 8, rowY + 25, {
      width: cardWidth - 16,
    });
    if (score !== null) {
      document.font("Helvetica").fontSize(7).fillColor(band.text);
      document.text(band.label, x + 8, rowY + 49, { width: cardWidth - 16 });
    }
  });
  document.y = rowY + cardHeight + 8;
}

function addMetricsTable(document: PdfDocument, metrics: Record<string, unknown>): void {
  addSectionTitle(document, "Core metrics");
  const x = pageMargin;
  const width = document.page.width - pageMargin * 2;
  const labelWidth = width * 0.62;
  const rowHeight = 25;

  for (const [key, label] of coreMetrics) {
    ensureSpace(document, rowHeight + 2);
    const metric = asRecord(metrics[key]);
    const displayValue =
      metric.available === true &&
      typeof metric.displayValue === "string" &&
      metric.displayValue.trim()
        ? metric.displayValue
        : "Unavailable";
    const y = document.y;
    document.rect(x, y, width, rowHeight).fill(key === coreMetrics[0][0] ? "#F3F4F8" : "#FAFAFC");
    document.font("Helvetica").fontSize(9).fillColor("#354158");
    document.text(label, x + 8, y + 7, { width: labelWidth - 12 });
    document.font("Helvetica-Bold").fontSize(9).fillColor("#202A3D");
    document.text(sanitizePdfText(displayValue), x + labelWidth, y + 7, {
      width: width - labelWidth - 8,
      align: "right",
    });
    document.y = y + rowHeight;
  }
  document.moveDown(0.2);
}

function addMeasuredSummary(
  document: PdfDocument,
  scores: Record<string, unknown>,
  findings: ReportFinding[]
): void {
  addSectionTitle(document, "Measured summary");
  const availableScores = categoryScores.flatMap(([key, label]) => {
    const score = finiteNumber(scores[key]);
    return score === null ? [] : [{ label, score }];
  });
  availableScores.sort((left, right) => left.score - right.score);

  const highCount = findings.filter((finding) => findingImpact(finding).order === 0).length;
  const weakest = availableScores[0];
  const summaryLines = [
    weakest
      ? `Weakest measured category: ${weakest.label} (${weakest.score}).`
      : "Category scores are unavailable.",
    `${highCount} High impact ${highCount === 1 ? "finding" : "findings"} based on the audit results.`,
  ];
  document.font("Helvetica").fontSize(9).fillColor("#333E54");
  document.text(summaryLines.map(sanitizePdfText).join("\n"), {
    width: document.page.width - pageMargin * 2,
    lineGap: 3,
  });
}

function addFindings(document: PdfDocument, findings: ReportFinding[]): void {
  addSectionTitle(document, "Key findings");
  const reportFindings = findings.slice(0, 15);
  if (reportFindings.length === 0) {
    document.font("Helvetica").fontSize(9).fillColor("#59657A");
    document.text("No findings met the report display criteria.", {
      width: document.page.width - pageMargin * 2,
    });
  }

  reportFindings.forEach((finding, index) => {
    ensureSpace(document, 50);
    const impact = findingImpact(finding);
    const impactText = impact.basedOnScore
      ? `Impact (based on Lighthouse score): ${impact.label}`
      : `Impact: ${impact.label}`;
    const heading = `${index + 1}. ${finding.title} - ${impactText}`;
    document.font("Helvetica-Bold").fontSize(10).fillColor("#202A3D");
    document.text(sanitizePdfText(heading), {
      width: document.page.width - pageMargin * 2,
    });

    const details = [
      finding.category,
      finding.displayValue,
    ].filter((value): value is string => value !== null && value.trim().length > 0);
    if (details.length > 0) {
      document.font("Helvetica").fontSize(8).fillColor("#667189");
      document.text(sanitizePdfText(details.join(" | ")), {
        width: document.page.width - pageMargin * 2,
      });
    }

    const description = sanitizePdfText(stripMarkdownLinks(finding.description));
    if (description.trim()) {
      document.moveDown(0.15);
      document.font("Helvetica").fontSize(9).fillColor("#3D4961");
      document.text(description, {
        width: document.page.width - pageMargin * 2,
        lineGap: 2,
      });
    }
    document.moveDown(0.5);
  });

  if (findings.length > 15) {
    document.font("Helvetica-Oblique").fontSize(8).fillColor("#68738A");
    document.text(`${findings.length - 15} more findings are not shown.`, {
      width: document.page.width - pageMargin * 2,
    });
  }
}

function readRecommendations(value: unknown): ReportRecommendation[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): ReportRecommendation[] => {
    if (
      !isRecord(item) ||
      (item.priority !== "High" && item.priority !== "Medium" && item.priority !== "Low")
    ) {
      return [];
    }
    return [{
      priority: item.priority,
      title: typeof item.title === "string" ? item.title : "",
      action: typeof item.action === "string" ? item.action : "",
      businessReason: typeof item.businessReason === "string" ? item.businessReason : "",
    }];
  });
}

function addRecommendations(
  document: PdfDocument,
  recommendationsStatus: unknown,
  summaryValue: unknown,
  recommendationsValue: unknown
): void {
  if (recommendationsStatus !== "completed") {
    ensureSpace(document, 25);
    document.font("Helvetica-Oblique").fontSize(9).fillColor("#69748A");
    document.text("AI suggestions were not generated for this report.", {
      width: document.page.width - pageMargin * 2,
    });
    return;
  }

  addSectionTitle(document, "AI-generated suggestions");
  ensureSpace(document, 24);
  document.font("Helvetica-Bold").fontSize(8).fillColor("#6752B4");
  document.text("AI-generated - generated by a language model; separate from measured results.", {
    width: document.page.width - pageMargin * 2,
  });

  if (typeof summaryValue === "string" && summaryValue.trim()) {
    ensureSpace(document, 32);
    document.moveDown(0.35);
    document.font("Helvetica-Bold").fontSize(9).fillColor("#28334A");
    document.text("Summary", { width: document.page.width - pageMargin * 2 });
    document.font("Helvetica").fontSize(9).fillColor("#3D4961");
    document.text(sanitizePdfText(summaryValue), {
      width: document.page.width - pageMargin * 2,
      lineGap: 2,
    });
  }

  const recommendations = readRecommendations(recommendationsValue);
  for (const priority of priorityOrder) {
    const priorityRecommendations = recommendations.filter(
      (recommendation) => recommendation.priority === priority
    );
    if (priorityRecommendations.length === 0) continue;

    addSectionTitle(document, `${priority} priority`);
    for (const recommendation of priorityRecommendations) {
      ensureSpace(document, 42);
      document.font("Helvetica-Bold").fontSize(9).fillColor("#28334A");
      document.text(sanitizePdfText(recommendation.title), {
        width: document.page.width - pageMargin * 2,
      });
      document.font("Helvetica").fontSize(9).fillColor("#3D4961");
      document.text(sanitizePdfText(recommendation.action), {
        width: document.page.width - pageMargin * 2,
        lineGap: 2,
      });
      if (recommendation.businessReason.trim()) {
        document.font("Helvetica-Oblique").fontSize(8).fillColor("#68738A");
        document.text(`Business reason: ${sanitizePdfText(recommendation.businessReason)}`, {
          width: document.page.width - pageMargin * 2,
          lineGap: 2,
        });
      }
      document.moveDown(0.45);
    }
  }
}

function addFooters(document: PdfDocument): void {
  const pageRange = document.bufferedPageRange();
  const source =
    "Source: Google PageSpeed Insights API. Results may change over time and reflect a single test run.";
  for (let index = 0; index < pageRange.count; index += 1) {
    document.switchToPage(pageRange.start + index);
    const y = document.page.height - 42;
    const contentWidth = document.page.width - pageMargin * 2;
    const bottomMargin = document.page.margins.bottom;
    document.page.margins.bottom = 20;
    document.save();
    document.font("Helvetica").fontSize(7).fillColor("#748096");
    document.text(source, pageMargin, y, {
      width: contentWidth - 72,
      lineBreak: false,
    });
    document.text(`Page ${index + 1} of ${pageRange.count}`, pageMargin + contentWidth - 68, y, {
      width: 68,
      align: "right",
      lineBreak: false,
    });
    document.restore();
    document.page.margins.bottom = bottomMargin;
  }
}

export async function generateAuditPdf(audit: AuditReportDocument): Promise<Buffer> {
  const document = new PDFDocument({
    size: "A4",
    margins: { top: 44, right: pageMargin, bottom: pageFooterSpace, left: pageMargin },
    bufferPages: true,
    info: {
      Title: "Website Audit Report",
      Author: "Rabeeb Codes Technologies",
      Subject: "NEXORA AI measured website audit",
    },
  });
  const chunks: Buffer[] = [];
  const completed = new Promise<Buffer>((resolve, reject) => {
    document.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);
  });

  try {
    const websiteUrl = nullableString(audit.get("websiteUrl")) ?? "Unavailable";
    const scores = asRecord(audit.get("scores"));
    const metrics = asRecord(audit.get("metrics"));
    const findings = prepareFindings(audit.get("findings"));
    const storedDevice = audit.get("device");
    const device = storedDevice === "mobile"
      ? "Mobile"
      : storedDevice === "desktop"
        ? "Desktop"
        : "Unavailable";

    addHeader(document);
    addAuditDetails(
      document,
      websiteUrl,
      formatAuditDate(audit.get("createdAt")),
      device
    );
    addScoreBlock(document, scores);
    addMetricsTable(document, metrics);
    addMeasuredSummary(document, scores, findings);
    addFindings(document, findings);
    addRecommendations(
      document,
      audit.get("recommendationsStatus"),
      audit.get("aiSummary"),
      audit.get("recommendations")
    );
    addFooters(document);
    document.end();
  } catch (error) {
    document.destroy(error instanceof Error ? error : new Error("PDF generation failed"));
  }

  return completed;
}
