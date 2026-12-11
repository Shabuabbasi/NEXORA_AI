import test from "node:test";
import assert from "node:assert/strict";
import { buildProposalDraft, proposalTotal } from "./proposalService.js";
import { formatMoney, generateProposalPdf } from "./proposalPdfService.js";

const audit = {
  websiteUrl: "https://example.com/",
  device: "mobile",
  scores: { performance: 41, accessibility: 88, "best-practices": 100, seo: 70 },
  findings: [
    {
      title: "Eliminate render-blocking resources",
      description: "Resources are blocking the first paint. [Learn more](https://web.dev/x).",
      category: "performance",
      score: 0.2,
      severity: null,
      displayValue: "Potential savings of 1,200 ms",
      opportunitySavings: { milliseconds: 1200, bytes: null },
    },
    {
      title: "Serve images in next-gen formats",
      description: "Image formats like WebP provide better compression.",
      category: "performance",
      score: 0.5,
      severity: null,
      displayValue: null,
      opportunitySavings: { milliseconds: 400, bytes: null },
    },
    {
      title: "Links do not have descriptive text",
      description: "Descriptive link text helps search engines.",
      category: "seo",
      score: 0,
      severity: null,
      displayValue: null,
      opportunitySavings: { milliseconds: null, bytes: null },
    },
    {
      title: "Already passing audit",
      description: "This one passed.",
      category: "seo",
      score: 1,
      severity: null,
      displayValue: null,
      opportunitySavings: { milliseconds: null, bytes: null },
    },
  ],
};

const lead = { name: "Alex", businessName: "Example Studio", websiteUrl: "https://example.com/" };

test("proposal draft only contains the findings the admin selected", () => {
  const draft = buildProposalDraft({
    lead,
    audit,
    findingTitles: ["Eliminate render-blocking resources", "Links do not have descriptive text"],
  });

  assert.deepEqual(
    draft.selectedFindings.map((finding) => finding.title),
    ["Eliminate render-blocking resources", "Links do not have descriptive text"]
  );
  assert.equal(draft.services.length, 2);
  assert.equal(draft.title, "Website improvement proposal for Example Studio");
});

test("proposal draft never selects findings that are not in the audit or already pass", () => {
  const draft = buildProposalDraft({
    lead,
    audit,
    findingTitles: ["Already passing audit", "Invented finding"],
  });

  assert.equal(draft.selectedFindings.length, 0);
  assert.equal(draft.services.length, 0);
});

test("proposal draft cites only measured scores and labels money and time as estimates", () => {
  const draft = buildProposalDraft({
    lead,
    audit,
    findingTitles: ["Eliminate render-blocking resources", "Serve images in next-gen formats"],
  });

  assert.match(draft.objectives[0], /41\/100/);
  assert.match(draft.objectives[0], /mobile/);
  assert.match(draft.timeline, /estimate/i);
  assert.match(draft.assumptions, /not a quotation or commitment/i);
  assert.equal(draft.services[0].estimatedCost, 400 + 150 * 2);
  assert.ok(draft.deliverables.some((item) => /re-test/i.test(item)));
  assert.ok(!draft.selectedFindings[0].summary.includes("]("), "markdown links are stripped");
});

test("proposal draft does not ask to 'improve' a score that is already high", () => {
  const draft = buildProposalDraft({
    lead,
    audit: { ...audit, scores: { ...audit.scores, performance: 100 } },
    findingTitles: ["Eliminate render-blocking resources"],
  });

  assert.doesNotMatch(draft.objectives[0], /^Improve/);
  assert.match(draft.objectives[0], /already 100\/100/);
});

test("proposal finding summaries drop leftover 'Learn more' link text", () => {
  const draft = buildProposalDraft({
    lead,
    audit: {
      ...audit,
      findings: [
        {
          ...audit.findings[0],
          description:
            "Resources are blocking paint. Learn more about [render-blocking resources](https://web.dev/x). [Learn how to fix it](https://web.dev/y)",
        },
      ],
    },
    findingTitles: ["Eliminate render-blocking resources"],
  });

  assert.equal(draft.selectedFindings[0].summary, "Resources are blocking paint.");
});

test("proposal draft omits the measured score when it is unavailable", () => {
  const draft = buildProposalDraft({
    lead,
    audit: { ...audit, scores: { performance: null } },
    findingTitles: ["Eliminate render-blocking resources"],
  });

  assert.doesNotMatch(draft.objectives[0], /\/100/);
});

test("proposal total sums service estimates", () => {
  assert.equal(proposalTotal([{ estimatedCost: 100 }, { estimatedCost: 250.5 }, {}]), 350.5);
  assert.equal(formatMoney(1500, "USD"), "$1,500");
});

test("proposal PDF is a real PDF that renders with and without content", async () => {
  const base = {
    title: "Website improvement proposal for Example Studio",
    clientName: "Alex",
    businessName: "Example Studio",
    websiteUrl: "https://example.com/",
    selectedFindings: [{ title: "Eliminate render-blocking resources", category: "Performance", impact: "High", summary: "Blocks paint." }],
    objectives: ["Improve performance"],
    services: [{ name: "Performance optimization", description: "Fix it", estimatedCost: 700 }],
    deliverables: ["Fixes"],
    timeline: "Approximately 1-2 weeks (estimate)",
    currency: "USD",
    assumptions: "Estimates only.",
    updatedAt: new Date("2026-12-10T10:00:00Z"),
  };

  const full = await generateProposalPdf(base);
  assert.equal(full.subarray(0, 5).toString(), "%PDF-");

  const empty = await generateProposalPdf({
    ...base,
    selectedFindings: [],
    objectives: [],
    services: [],
    deliverables: [],
    assumptions: "",
    title: "Título con acentos – y símbolos ✓",
  });
  assert.equal(empty.subarray(0, 5).toString(), "%PDF-");
});
