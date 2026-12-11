import test from "node:test";
import assert from "node:assert/strict";
import PDFDocument from "pdfkit";
import { Audit } from "../models/Audit.js";
import { generateAuditPdf } from "./pdfReportService.js";

interface CapturedPdfTextCall {
  text: string;
  x: number;
  y: number;
  width: number | undefined;
  pageWidth: number;
}

interface CapturedPdfTextOptions {
  width?: number;
  align?: "left" | "center" | "right" | "justify";
  lineBreak?: boolean;
  lineGap?: number;
}

function makeAudit(overrides: Record<string, unknown> = {}) {
  return Audit.hydrate({
    _id: "64b000000000000000000001",
    websiteUrl: "https://example.com/path",
    status: "completed",
    device: "desktop",
    createdAt: new Date("2026-12-12T12:00:00.000Z"),
    scores: {
      performance: 55,
      accessibility: 80,
      "best-practices": 90,
      seo: 75,
    },
    metrics: {
      firstContentfulPaint: { value: 1500, displayValue: "1.5 s", available: true },
      largestContentfulPaint: { value: 3000, displayValue: "3.0 s", available: true },
      speedIndex: { value: 2000, displayValue: "2.0 s", available: true },
      totalBlockingTime: { value: 350, displayValue: "350 ms", available: true },
      cumulativeLayoutShift: { value: 0.1, displayValue: "0.1", available: true },
    },
    findings: [{
      title: "Compress large images",
      description: "Review [the image guide](https://docs.example.com/images).",
      displayValue: "Potential savings 300 ms",
      category: "Performance",
      score: 0.4,
      severity: null,
      opportunitySavings: { milliseconds: 300, bytes: 1000 },
    }],
    recommendationsStatus: "not_requested",
    aiSummary: null,
    recommendations: [],
    ...overrides,
  });
}

async function generateAuditPdfWithTextCalls(
  audit: ReturnType<typeof makeAudit>
): Promise<{ pdf: Buffer; calls: CapturedPdfTextCall[] }> {
  const calls: CapturedPdfTextCall[] = [];
  const descriptor = Object.getOwnPropertyDescriptor(PDFDocument.prototype, "text");
  if (!descriptor || typeof descriptor.value !== "function") {
    throw new Error("Could not inspect PDF text layout");
  }
  const originalText = PDFDocument.prototype.text;

  Object.defineProperty(PDFDocument.prototype, "text", {
    ...descriptor,
    value: function (
      this: InstanceType<typeof PDFDocument>,
      text: string,
      x: number,
      y: number,
      options: CapturedPdfTextOptions
    ) {
      calls.push({
        text,
        x,
        y,
        width: options.width,
        pageWidth: this.page.width,
      });
      return originalText.call(this, text, x, y, options);
    },
  });

  try {
    return { pdf: await generateAuditPdf(audit), calls };
  } finally {
    Object.defineProperty(PDFDocument.prototype, "text", descriptor);
  }
}

function pageCount(pdf: Buffer): number {
  return [...pdf.toString("latin1").matchAll(/\/Type\s*\/Page\b/g)].length;
}

function assertTextStaysWithinMargins(calls: CapturedPdfTextCall[]): void {
  const margin = 48;
  for (const call of calls) {
    assert.ok(Number.isFinite(call.x), `missing explicit x for "${call.text}"`);
    assert.ok(Number.isFinite(call.width), `missing explicit width for "${call.text}"`);
    assert.ok(call.x >= margin, `text starts left of the margin: "${call.text}"`);
    assert.ok(
      call.x + (call.width ?? 0) <= call.pageWidth - margin + 0.1,
      `text exceeds the right margin: "${call.text}"`
    );
  }
}

test("generates a PDF report with available category scores", async () => {
  const pdf = await generateAuditPdf(makeAudit());
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  assert.ok(pdf.length > 1000);
  assert.equal(pageCount(pdf), 1);
});

test("generates a PDF report when scores and metrics are null", async () => {
  const pdf = await generateAuditPdf(makeAudit({ scores: null, metrics: null }));
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
});

test("generates reports with and without AI suggestions", async () => {
  const withoutAi = await generateAuditPdf(makeAudit());
  const withAi = await generateAuditPdfWithTextCalls(makeAudit({
    recommendationsStatus: "completed",
    aiSummary: "Review these measured findings before making changes.",
    recommendations: [{
      priority: "High",
      title: "Optimize image delivery",
      action: "Serve appropriately sized image files.",
      businessReason: "Visitors can see page content sooner.",
      relatedFindings: ["Compress large images"],
    }],
  }));
  assert.equal(withoutAi.subarray(0, 4).toString("ascii"), "%PDF");
  assert.equal(withAi.pdf.subarray(0, 4).toString("ascii"), "%PDF");
  assert.ok(withAi.calls.some((call) => call.text === "Related findings: Compress large images"));
});

test("resets PDF text to the left margin after metrics and keeps it within the page", async () => {
  const { calls } = await generateAuditPdfWithTextCalls(makeAudit());
  const lastMetric = calls.find((call) => call.text === "Cumulative Layout Shift");
  const summaryHeading = calls.find((call) => call.text === "Measured summary");
  const findingsHeading = calls.find((call) => call.text === "Key findings");
  const firstFinding = calls.find((call) => call.text.includes("1. Compress large images"));

  assert.ok(lastMetric);
  assert.ok(summaryHeading);
  assert.ok(findingsHeading);
  assert.ok(firstFinding);
  assert.equal(summaryHeading.x, 48);
  assert.equal(findingsHeading.x, 48);
  assert.equal(firstFinding.x, 48);
  assert.ok(summaryHeading.width && summaryHeading.width <= summaryHeading.pageWidth - 96);
  assert.ok(findingsHeading.width && findingsHeading.width <= findingsHeading.pageWidth - 96);
  assert.ok(firstFinding.width && firstFinding.width <= firstFinding.pageWidth - 96);
  assert.ok(summaryHeading.y - lastMetric.y < 60);
  assertTextStaysWithinMargins(calls);
});

test("labels PDF findings using severity, savings, and category scores", async () => {
  const findings = [
    {
      title: "Severity takes precedence",
      category: "Performance",
      score: 0.1,
      severity: "Medium",
      opportunitySavings: { milliseconds: 1500, bytes: 600_000 },
    },
    {
      title: "High milliseconds",
      category: "Performance",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: 1000, bytes: null },
    },
    {
      title: "High bytes",
      category: "Performance",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: null, bytes: 512_000 },
    },
    {
      title: "Medium milliseconds",
      category: "Performance",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: 300, bytes: null },
    },
    {
      title: "Medium bytes",
      category: "Performance",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: null, bytes: 102_400 },
    },
    {
      title: "Low savings",
      category: "Performance",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: 299, bytes: 102_399 },
    },
    {
      title: "Performance without savings",
      category: "Performance",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: null, bytes: null },
    },
    {
      title: "Accessibility category score",
      category: "Accessibility",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: null, bytes: null },
    },
    {
      title: "SEO category score",
      category: "SEO",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: null, bytes: null },
    },
    {
      title: "Best practices category score",
      category: "Best Practices",
      score: 0.1,
      severity: null,
      opportunitySavings: { milliseconds: null, bytes: null },
    },
    {
      title: "Not rated falls through",
      category: "Performance",
      score: 0.1,
      severity: "not rated",
      opportunitySavings: { milliseconds: null, bytes: null },
    },
  ];
  const { calls } = await generateAuditPdfWithTextCalls(makeAudit({
    scores: {
      performance: 40,
      accessibility: 49,
      "best-practices": 49,
      seo: 50,
    },
    findings,
  }));
  const text = calls.map((call) => call.text);
  const expectedPriorities = [
    ["Severity takes precedence", "Medium"],
    ["High milliseconds", "High"],
    ["High bytes", "High"],
    ["Medium milliseconds", "Medium"],
    ["Medium bytes", "Medium"],
    ["Low savings", "Low"],
    ["Performance without savings", "Low"],
    ["Accessibility category score", "High"],
    ["SEO category score", "Medium"],
    ["Best practices category score", "High"],
    ["Not rated falls through", "Low"],
  ] as const;

  for (const [title, priority] of expectedPriorities) {
    assert.ok(
      text.some((line) =>
        line.includes(`${title} - Estimated priority (from Lighthouse data): ${priority}`)
      ),
      `expected ${title} to be estimated as ${priority}`
    );
  }
  assert.ok(text.some((line) => line.includes("4 findings estimated as High priority.")));
});

test("paginates a long findings report without clipping", async () => {
  const findings = Array.from({ length: 40 }, (_, index) => ({
    title: `Finding ${index + 1}`,
    description: "A detailed finding description. ".repeat(20),
    displayValue: "Potential savings",
    category: "Performance",
    score: 0.2 + (index % 7) / 10,
    severity: null,
    opportunitySavings: { milliseconds: 500 - index, bytes: 1000 - index },
  }));
  const { pdf, calls } = await generateAuditPdfWithTextCalls(makeAudit({ findings }));
  assert.ok(pageCount(pdf) > 1);
  assert.ok(calls.some((call) => call.text.includes("1. Finding 1")));
  assertTextStaysWithinMargins(calls);
});

test("sanitizes Unicode text for the built-in PDF font", async () => {
  const pdf = await generateAuditPdf(makeAudit({
    findings: [{
      title: "Curly “quotes” and 日本語",
      description: "Unicode — and café text.",
      displayValue: null,
      category: "Performance",
      score: 0.3,
      severity: null,
      opportunitySavings: { milliseconds: null, bytes: null },
    }],
  }));
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
});

test("does not include a configured fake API key in generated bytes", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const fakeKey = "sk-test-pdf-must-not-leak-123456";
  process.env.GEMINI_API_KEY = fakeKey;
  try {
    const pdf = await generateAuditPdf(makeAudit());
    assert.equal(pdf.includes(Buffer.from(fakeKey)), false);
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});
