import assert from "node:assert/strict";
import test from "node:test";
import type { AuditFinding } from "./auditApi";
import { getFindingImpact, prepareFindings } from "./auditPresentation";

const scores: Record<string, number | null> = {
  performance: 45,
  accessibility: 49,
  "best-practices": 50,
  seo: 50,
};

function makeFinding(overrides: Partial<AuditFinding> = {}): AuditFinding {
  return {
    title: "Test finding",
    description: "Test description",
    displayValue: null,
    category: "Performance",
    score: 0.2,
    severity: null,
    opportunitySavings: { milliseconds: null, bytes: null },
    ...overrides,
  };
}

test("estimates priority from severity, opportunity savings, or category score", () => {
  const cases: Array<{
    finding: AuditFinding;
    expected: { label: string; order: number };
  }> = [
    {
      finding: makeFinding({
        severity: "Medium",
        opportunitySavings: { milliseconds: 1500, bytes: 600_000 },
      }),
      expected: { label: "Medium", order: 1 },
    },
    {
      finding: makeFinding({
        opportunitySavings: { milliseconds: 1000, bytes: null },
      }),
      expected: { label: "High", order: 0 },
    },
    {
      finding: makeFinding({
        opportunitySavings: { milliseconds: null, bytes: 512_000 },
      }),
      expected: { label: "High", order: 0 },
    },
    {
      finding: makeFinding({
        opportunitySavings: { milliseconds: 300, bytes: null },
      }),
      expected: { label: "Medium", order: 1 },
    },
    {
      finding: makeFinding({
        opportunitySavings: { milliseconds: null, bytes: 102_400 },
      }),
      expected: { label: "Medium", order: 1 },
    },
    {
      finding: makeFinding({
        opportunitySavings: { milliseconds: 299, bytes: 102_399 },
      }),
      expected: { label: "Low", order: 2 },
    },
    {
      finding: makeFinding({
        category: "Performance",
        opportunitySavings: { milliseconds: null, bytes: null },
      }),
      expected: { label: "Low", order: 2 },
    },
    {
      finding: makeFinding({
        category: "Accessibility",
        opportunitySavings: { milliseconds: null, bytes: null },
      }),
      expected: { label: "High", order: 0 },
    },
    {
      finding: makeFinding({
        category: "SEO",
        opportunitySavings: { milliseconds: null, bytes: null },
      }),
      expected: { label: "Medium", order: 1 },
    },
    {
      finding: makeFinding({
        category: "Best Practices",
        opportunitySavings: { milliseconds: null, bytes: null },
      }),
      expected: { label: "Medium", order: 1 },
    },
  ];

  for (const { finding, expected } of cases) {
    assert.deepEqual(getFindingImpact(finding, scores), expected);
  }
});

test("keeps the existing score and metric-only finding filters", () => {
  const findings = [
    makeFinding({ title: "Displayed opportunity", score: 0.89 }),
    makeFinding({ title: "Passed audit", score: 0.9 }),
    makeFinding({ title: "First Contentful Paint", score: 0.1 }),
    makeFinding({ title: "Missing numeric score", score: null }),
  ];

  const result = prepareFindings(findings, scores);
  assert.deepEqual(result.groups.flatMap((group) => group.findings.map((item) => item.title)), [
    "Displayed opportunity",
  ]);
});
