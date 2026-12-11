import type { AuditFinding } from "./auditApi";

export interface FindingImpact {
  label: string;
  basedOnScore: boolean;
  order: number;
}

export interface FindingGroup {
  category: string;
  findings: AuditFinding[];
}

const metricFindingTitles = new Set([
  "firstcontentfulpaint",
  "largestcontentfulpaint",
  "speedindex",
  "totalblockingtime",
  "cumulativelayoutshift",
  "time to interactive",
  "max potential first input delay",
].map((title) => title.replace(/[^a-z]/g, "")));

const categoryOrder = ["Performance", "Accessibility", "Best Practices", "SEO", "Other"];

function normalizedTitle(title: string): string {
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

export function getFindingImpact(finding: AuditFinding): FindingImpact | null {
  const severity = finding.severity?.trim();
  if (severity && severity.toLowerCase() !== "not rated") {
    return { label: severity, basedOnScore: false, order: impactOrder(severity) };
  }

  if (typeof finding.score !== "number" || !Number.isFinite(finding.score)) return null;
  if (finding.score < 0.5) return { label: "High", basedOnScore: true, order: 0 };
  if (finding.score < 0.75) return { label: "Medium", basedOnScore: true, order: 1 };
  if (finding.score < 0.9) return { label: "Low", basedOnScore: true, order: 2 };
  return null;
}

function canonicalCategory(category: string | null): string {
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

function compareOpportunitySavings(left: AuditFinding, right: AuditFinding): number {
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

export function prepareFindings(findings: AuditFinding[]): {
  groups: FindingGroup[];
  passedOrInformationalCount: number;
} {
  const passedOrInformationalCount = findings.filter((finding) => {
    if (metricFindingTitles.has(normalizedTitle(finding.title))) return false;
    return typeof finding.score !== "number" || finding.score >= 0.9;
  }).length;

  const visible = findings
    .filter(
      (finding) =>
        typeof finding.score === "number" &&
        finding.score < 0.9 &&
        !metricFindingTitles.has(normalizedTitle(finding.title)) &&
        getFindingImpact(finding) !== null
    )
    .slice()
    .sort((left, right) => {
      const leftImpact = getFindingImpact(left);
      const rightImpact = getFindingImpact(right);
      if (leftImpact && rightImpact && leftImpact.order !== rightImpact.order) {
        return leftImpact.order - rightImpact.order;
      }
      return compareOpportunitySavings(left, right);
    });

  const grouped = new Map<string, AuditFinding[]>();
  for (const finding of visible) {
    const category = canonicalCategory(finding.category);
    const group = grouped.get(category) ?? [];
    group.push(finding);
    grouped.set(category, group);
  }

  const groups = categoryOrder
    .filter((category) => (grouped.get(category)?.length ?? 0) > 0)
    .map((category) => ({ category, findings: grouped.get(category) ?? [] }));

  return { groups, passedOrInformationalCount };
}
