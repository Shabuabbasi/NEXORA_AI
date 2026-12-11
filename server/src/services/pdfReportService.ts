import PDFDocument from "pdfkit";
import type { HydratedDocument } from "mongoose";
import type { AuditDocument as AuditSchema } from "../models/Audit.js";

type AuditReportDocument = HydratedDocument<AuditSchema>;
type PdfDocument = InstanceType<typeof PDFDocument>;

export interface ReportFinding {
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
}

interface ReportRecommendation {
  priority: "High" | "Medium" | "Low";
  title: string;
  action: string;
  businessReason: string;
  relatedFindings: string[];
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

export function asRecord(value: unknown): Record<string, unknown> {
  if (value instanceof Map) return Object.fromEntries(value.entries());
  return isRecord(value) ? value : {};
}

export function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function sanitizePdfText(value: unknown): string {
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

export function findingImpact(
  finding: ReportFinding,
  scores: Record<string, unknown>
): FindingImpact {
  // Twin implementation: client/src/lib/auditPresentation.ts
  const severity = finding.severity?.trim();
  if (severity && severity.toLowerCase() !== "not rated") {
    return { label: severity, order: impactOrder(severity) };
  }

  const { milliseconds, bytes } = finding.opportunitySavings;
  if (milliseconds !== null || bytes !== null) {
    if ((milliseconds ?? 0) >= 1000 || (bytes ?? 0) >= 512_000) {
      return { label: "High", order: 0 };
    }
    if ((milliseconds ?? 0) >= 300 || (bytes ?? 0) >= 102_400) {
      return { label: "Medium", order: 1 };
    }
    return { label: "Low", order: 2 };
  }

  const category = canonicalFindingCategory(finding.category);
  if (category === "Performance") {
    return { label: "Low", order: 2 };
  }
  const scoreKey =
    category === "Accessibility"
      ? "accessibility"
      : category === "Best Practices"
        ? "best-practices"
        : category === "SEO"
          ? "seo"
          : null;
  const categoryScore = scoreKey === null ? null : finiteNumber(scores[scoreKey]);
  return categoryScore !== null && categoryScore < 50
    ? { label: "High", order: 0 }
    : { label: "Medium", order: 1 };
}

export function readFindings(value: unknown): ReportFinding[] {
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

export function compareSavings(left: ReportFinding, right: ReportFinding): number {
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

function prepareFindings(
  value: unknown,
  scores: Record<string, unknown>
): ReportFinding[] {
  const visible = readFindings(value).sort((left, right) => {
    const leftImpact = findingImpact(left, scores);
    const rightImpact = findingImpact(right, scores);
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

export function canonicalFindingCategory(category: string | null): string {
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

interface PdfTextOptions {
  align?: "left" | "center" | "right" | "justify";
  lineBreak?: boolean;
  lineGap?: number;
}

function contentWidth(document: PdfDocument): number {
  return document.page.width - pageMargin * 2;
}

function finishLayout(document: PdfDocument, y = document.y): void {
  document.x = pageMargin;
  document.y = y;
}

function drawText(
  document: PdfDocument,
  text: string,
  x: number,
  y: number,
  width: number,
  options: PdfTextOptions = {}
): void {
  document.text(text, x, y, { ...options, width });
  document.x = pageMargin;
}

function ensureSpace(document: PdfDocument, requiredHeight: number): void {
  const bottom = document.page.height - document.page.margins.bottom;
  if (document.y + requiredHeight > bottom) document.addPage();
}

function addSectionTitle(document: PdfDocument, title: string): void {
  ensureSpace(document, 34);
  finishLayout(document);
  document.moveDown(0.7);
  document.font("Helvetica-Bold").fontSize(13).fillColor("#14213A");
  drawText(document, sanitizePdfText(title), pageMargin, document.y, contentWidth(document));
  document.moveDown(0.4);
  finishLayout(document);
}

function addHeader(document: PdfDocument): void {
  const pageWidth = document.page.width;
  document.rect(0, 0, pageWidth, 14).fill("#6C55D9");
  document.y = 43;
  finishLayout(document);
  document.font("Helvetica-Bold").fontSize(20).fillColor("#172039");
  drawText(document, "Rabeeb Codes Technologies", pageMargin, document.y, contentWidth(document));
  document.moveDown(0.25);
  document.font("Helvetica-Bold").fontSize(15).fillColor("#4A3FA1");
  drawText(document, "Website Audit Report", pageMargin, document.y, contentWidth(document));
  document.moveDown(0.2);
  document.font("Helvetica").fontSize(9).fillColor("#65708A");
  drawText(document, "Powered by NEXORA AI", pageMargin, document.y, contentWidth(document));
  document.moveDown(1.1);
  finishLayout(document);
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
    const safeValue = sanitizePdfText(value);
    document.font("Helvetica").fontSize(9);
    const labelWidth = 78;
    const valueWidth = contentWidth(document) - labelWidth;
    const valueHeight = document.heightOfString(safeValue, { width: valueWidth });
    ensureSpace(document, Math.max(14, valueHeight) + 2);
    const y = document.y;
    document.font("Helvetica-Bold").fontSize(9).fillColor("#3D4961");
    drawText(document, `${label}:`, pageMargin, y, labelWidth - 4);
    document.font("Helvetica").fontSize(9).fillColor("#222B3D");
    drawText(document, safeValue, pageMargin + labelWidth, y, valueWidth);
    finishLayout(document, y + Math.max(14, valueHeight) + 2);
  }
  document.moveDown(0.5);
  finishLayout(document);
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
    drawText(document, sanitizePdfText(label), x + 8, rowY + 9, cardWidth - 16);
    document.font("Helvetica-Bold").fontSize(16).fillColor(band.text);
    drawText(
      document,
      score === null ? "Unavailable" : `${score}`,
      x + 8,
      rowY + 25,
      cardWidth - 16
    );
    if (score !== null) {
      document.font("Helvetica").fontSize(7).fillColor(band.text);
      drawText(document, band.label, x + 8, rowY + 49, cardWidth - 16);
    }
  });
  finishLayout(document, rowY + cardHeight + 8);
}

function addMetricsTable(document: PdfDocument, metrics: Record<string, unknown>): void {
  addSectionTitle(document, "Core metrics");
  const x = pageMargin;
  const width = contentWidth(document);
  const labelWidth = width * 0.62;

  for (const [key, label] of coreMetrics) {
    const metric = asRecord(metrics[key]);
    const displayValue =
      metric.available === true &&
      typeof metric.displayValue === "string" &&
      metric.displayValue.trim()
        ? metric.displayValue
        : "Unavailable";
    const safeValue = sanitizePdfText(displayValue);
    document.font("Helvetica").fontSize(9);
    const labelHeight = document.heightOfString(label, { width: labelWidth - 12 });
    document.font("Helvetica-Bold").fontSize(9);
    const valueHeight = document.heightOfString(safeValue, {
      width: width - labelWidth - 8,
      align: "right",
    });
    const rowHeight = Math.max(25, labelHeight + 14, valueHeight + 14);
    ensureSpace(document, rowHeight + 2);
    const y = document.y;
    document.rect(x, y, width, rowHeight).fill(key === coreMetrics[0][0] ? "#F3F4F8" : "#FAFAFC");
    document.font("Helvetica").fontSize(9).fillColor("#354158");
    drawText(document, label, x + 8, y + 7, labelWidth - 12);
    document.font("Helvetica-Bold").fontSize(9).fillColor("#202A3D");
    drawText(document, safeValue, x + labelWidth, y + 7, width - labelWidth - 8, {
      align: "right",
    });
    finishLayout(document, y + rowHeight);
  }
  document.y += 5;
  finishLayout(document);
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

  const highCount = findings.filter((finding) => findingImpact(finding, scores).order === 0).length;
  const weakest = availableScores[0];
  const summaryLines = [
    weakest
      ? `Weakest measured category: ${weakest.label} (${weakest.score}).`
      : "Category scores are unavailable.",
    `${highCount} ${highCount === 1 ? "finding" : "findings"} estimated as High priority.`,
  ];
  document.font("Helvetica").fontSize(9).fillColor("#333E54");
  drawText(
    document,
    summaryLines.map(sanitizePdfText).join("\n"),
    pageMargin,
    document.y,
    contentWidth(document),
    { lineGap: 3 }
  );
  finishLayout(document);
}

function addFindings(
  document: PdfDocument,
  findings: ReportFinding[],
  scores: Record<string, unknown>
): void {
  addSectionTitle(document, "Key findings");
  const reportFindings = findings.slice(0, 15);
  if (reportFindings.length === 0) {
    document.font("Helvetica").fontSize(9).fillColor("#59657A");
    drawText(
      document,
      "No findings met the report display criteria.",
      pageMargin,
      document.y,
      contentWidth(document)
    );
  }

  reportFindings.forEach((finding, index) => {
    ensureSpace(document, 50);
    const impact = findingImpact(finding, scores);
    const impactText = `Estimated priority (from Lighthouse data): ${impact.label}`;
    const heading = `${index + 1}. ${finding.title} - ${impactText}`;
    document.font("Helvetica-Bold").fontSize(10).fillColor("#202A3D");
    drawText(document, sanitizePdfText(heading), pageMargin, document.y, contentWidth(document));

    const details = [
      finding.category,
      finding.displayValue,
    ].filter((value): value is string => value !== null && value.trim().length > 0);
    if (details.length > 0) {
      document.font("Helvetica").fontSize(8).fillColor("#667189");
      drawText(
        document,
        sanitizePdfText(details.join(" | ")),
        pageMargin,
        document.y,
        contentWidth(document)
      );
    }

    const description = sanitizePdfText(stripMarkdownLinks(finding.description));
    if (description.trim()) {
      document.moveDown(0.15);
      finishLayout(document);
      document.font("Helvetica").fontSize(9).fillColor("#3D4961");
      drawText(
        document,
        description,
        pageMargin,
        document.y,
        contentWidth(document),
        { lineGap: 2 }
      );
    }
    document.moveDown(0.5);
    finishLayout(document);
  });

  if (findings.length > 15) {
    ensureSpace(document, 18);
    document.font("Helvetica-Oblique").fontSize(8).fillColor("#68738A");
    drawText(
      document,
      `${findings.length - 15} more findings are not shown.`,
      pageMargin,
      document.y,
      contentWidth(document)
    );
  }
  finishLayout(document);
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
      relatedFindings: Array.isArray(item.relatedFindings)
        ? item.relatedFindings.filter((finding): finding is string => typeof finding === "string")
        : [],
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
    drawText(
      document,
      "AI suggestions were not generated for this report.",
      pageMargin,
      document.y,
      contentWidth(document)
    );
    finishLayout(document);
    return;
  }

  addSectionTitle(document, "AI-generated suggestions");
  ensureSpace(document, 24);
  document.font("Helvetica-Bold").fontSize(8).fillColor("#6752B4");
  drawText(
    document,
    "AI-generated - generated by a language model; separate from measured results.",
    pageMargin,
    document.y,
    contentWidth(document)
  );

  if (typeof summaryValue === "string" && summaryValue.trim()) {
    ensureSpace(document, 32);
    document.moveDown(0.35);
    finishLayout(document);
    document.font("Helvetica-Bold").fontSize(9).fillColor("#28334A");
    drawText(document, "Summary", pageMargin, document.y, contentWidth(document));
    document.font("Helvetica").fontSize(9).fillColor("#3D4961");
    drawText(
      document,
      sanitizePdfText(summaryValue),
      pageMargin,
      document.y,
      contentWidth(document),
      { lineGap: 2 }
    );
  }

  const recommendations = readRecommendations(recommendationsValue);
  for (const priority of priorityOrder) {
    const priorityRecommendations = recommendations.filter(
      (recommendation) => recommendation.priority === priority
    );
    if (priorityRecommendations.length === 0) continue;

    addSectionTitle(document, `${priority} priority`);
    for (const recommendation of priorityRecommendations) {
      ensureSpace(document, 58);
      document.font("Helvetica-Bold").fontSize(9).fillColor("#28334A");
      drawText(
        document,
        sanitizePdfText(recommendation.title),
        pageMargin,
        document.y,
        contentWidth(document)
      );
      document.font("Helvetica").fontSize(9).fillColor("#3D4961");
      drawText(
        document,
        sanitizePdfText(recommendation.action),
        pageMargin,
        document.y,
        contentWidth(document),
        { lineGap: 2 }
      );
      if (recommendation.businessReason.trim()) {
        document.font("Helvetica-Oblique").fontSize(8).fillColor("#68738A");
        drawText(
          document,
          `Business reason: ${sanitizePdfText(recommendation.businessReason)}`,
          pageMargin,
          document.y,
          contentWidth(document),
          { lineGap: 2 }
        );
      }
      if (recommendation.relatedFindings.length > 0) {
        document.font("Helvetica").fontSize(8).fillColor("#748096");
        drawText(
          document,
          `Related findings: ${recommendation.relatedFindings.map(sanitizePdfText).join(", ")}`,
          pageMargin,
          document.y,
          contentWidth(document),
          { lineGap: 2 }
        );
      }
      document.moveDown(0.45);
      finishLayout(document);
    }
  }
  finishLayout(document);
}

function addFooters(document: PdfDocument): void {
  const pageRange = document.bufferedPageRange();
  const source =
    "Source: Google PageSpeed Insights API. Results may change over time and reflect a single test run.";
  const contentY = document.y;
  for (let index = 0; index < pageRange.count; index += 1) {
    document.switchToPage(pageRange.start + index);
    const y = document.page.height - 42;
    const contentWidth = document.page.width - pageMargin * 2;
    const bottomMargin = document.page.margins.bottom;
    document.page.margins.bottom = 20;
    document.save();
    document.font("Helvetica").fontSize(7).fillColor("#748096");
    drawText(document, source, pageMargin, y, contentWidth - 72);
    drawText(
      document,
      `Page ${index + 1} of ${pageRange.count}`,
      pageMargin + contentWidth - 68,
      y,
      68,
      { align: "right" }
    );
    document.restore();
    document.page.margins.bottom = bottomMargin;
  }
  finishLayout(document, contentY);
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
    const findings = prepareFindings(audit.get("findings"), scores);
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
    addFindings(document, findings, scores);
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
