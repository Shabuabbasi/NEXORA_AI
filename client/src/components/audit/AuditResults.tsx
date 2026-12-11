"use client";

import { useState, type ReactNode } from "react";
import type { AuditFinding, AuditMetric, AuditRecord } from "@/lib/auditApi";
import { getFindingImpact, prepareFindings } from "@/lib/auditPresentation";
import { AiRecommendations } from "@/components/audit/AiRecommendations";
import { ProvenanceTag } from "@/components/ui/ProvenanceTag";
import { ScoreDial } from "@/components/ui/ScoreDial";
import { primaryButton, secondaryButton } from "@/components/ui/styles";
import { getApiBaseUrl } from "@/lib/config";

const metricNames: Record<string, string> = {
  firstContentfulPaint: "First Contentful Paint",
  largestContentfulPaint: "Largest Contentful Paint",
  speedIndex: "Speed Index",
  totalBlockingTime: "Total Blocking Time",
  cumulativeLayoutShift: "Cumulative Layout Shift",
  timeToInteractive: "Time to Interactive",
  maxPotentialFirstInputDelay: "Max Potential First Input Delay",
};

const scoreNames: Record<string, string> = {
  performance: "Performance",
  accessibility: "Accessibility",
  "best-practices": "Best practices",
  seo: "SEO",
};

function metricName(key: string): string {
  if (metricNames[key]) return metricNames[key];
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function metricValue(metric: AuditMetric): string {
  if (!metric.available || typeof metric.displayValue !== "string" || !metric.displayValue.trim()) {
    return "Unavailable";
  }
  return metric.displayValue;
}

function safeHttpsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function stripMarkdown(value: string): string {
  return value
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/(`{1,3})(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/(^|\n)\s{0,3}#{1,6}\s+/g, "$1")
    .replace(/(^|\n)\s*>\s?/g, "$1")
    .replace(/(^|\n)\s*[-+*]\s+/g, "$1")
    .replace(/`/g, "");
}

function renderDescription(description: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const markdownLink = /\[([^\]]+)\]\(([^)]+)\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = markdownLink.exec(description)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(stripMarkdown(description.slice(lastIndex, match.index)));
    }

    const label = stripMarkdown(match[1]);
    const href = safeHttpsUrl(match[2].trim());
    nodes.push(
      href ? (
        <a
          key={`link-${key}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline decoration-accent/40 underline-offset-2 transition-colors hover:decoration-accent"
        >
          {label}
        </a>
      ) : (
        label
      )
    );
    lastIndex = match.index + match[0].length;
    key += 1;
  }

  if (lastIndex < description.length) nodes.push(stripMarkdown(description.slice(lastIndex)));
  return nodes;
}

function hasSavings(finding: AuditFinding): boolean {
  return (
    finding.opportunitySavings.milliseconds !== null ||
    finding.opportunitySavings.bytes !== null
  );
}

function groupHeadingId(category: string): string {
  return `audit-findings-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function FindingRow({
  finding,
  scores,
}: {
  finding: AuditFinding;
  scores: Record<string, number | null>;
}) {
  const impact = getFindingImpact(finding, scores);
  if (!impact) return null;

  const dotStyle =
    impact.order === 0 ? "bg-bad" : impact.order === 1 ? "bg-warn" : impact.order === 2 ? "bg-accent" : "bg-ink-3";

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <h4 className="text-sm font-medium leading-6 text-ink">{finding.title}</h4>
        <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs text-ink-2">
          <span aria-hidden="true" className={`size-1.5 rounded-full ${dotStyle}`} />
          {impact.label}
        </span>
      </div>
      <p className="mt-1.5 whitespace-pre-line text-sm leading-5 text-ink-2">{renderDescription(finding.description)}</p>
      {hasSavings(finding) && finding.displayValue && (
        <p className="mt-2 font-mono text-xs text-ink-2">Opportunity: {finding.displayValue}</p>
      )}
      <p className="mt-2 font-mono text-xs text-ink-3">
        {finding.score !== null && <>Lighthouse score {finding.score} · </>}
        Estimated priority from Lighthouse data
      </p>
    </li>
  );
}

function FindingsSection({
  findings,
  scores,
}: {
  findings: AuditFinding[];
  scores: Record<string, number | null>;
}) {
  const { groups, passedOrInformationalCount } = prepareFindings(findings, scores);
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);

  function toggleGroup(category: string) {
    setExpandedGroups((current) =>
      current.includes(category)
        ? current.filter((value) => value !== category)
        : [...current, category]
    );
  }

  return (
    <section aria-labelledby="audit-findings-title" className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <ProvenanceTag kind="measured" />
          <h3 id="audit-findings-title" className="mt-2 text-lg font-medium text-ink">Opportunities to review</h3>
        </div>
        <p className="font-mono text-xs text-ink-3">{groups.reduce((count, group) => count + group.findings.length, 0)} findings shown</p>
      </div>

      {passedOrInformationalCount > 0 && (
        <p className="mt-3 text-sm text-ink-3">
          {passedOrInformationalCount} passed or informational checks are not shown.
        </p>
      )}

      {groups.length === 0 ? (
        <p className="mt-5 rounded-lg border border-line p-4 text-sm text-ink-2">
          No findings met the display criteria for this audit.
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          {groups.map((group) => {
            const expanded = expandedGroups.includes(group.category);
            const visibleFindings = expanded ? group.findings : group.findings.slice(0, 5);
            const headingId = groupHeadingId(group.category);

            return (
              <section key={group.category} aria-labelledby={headingId} className="rounded-xl border border-line p-5">
                <h4 id={headingId} className="flex items-baseline gap-2 text-sm font-medium text-ink">
                  {group.category}
                  <span className="font-mono text-xs font-normal text-ink-3">{group.findings.length}</span>
                </h4>
                <ul id={`${headingId}-list`} className="mt-4 divide-y divide-line">
                  {visibleFindings.map((finding, index) => (
                    <FindingRow key={`${finding.title}-${index}`} finding={finding} scores={scores} />
                  ))}
                </ul>
                {group.findings.length > 5 && (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={`${headingId}-list`}
                    onClick={() => toggleGroup(group.category)}
                    className="mt-4 rounded-md text-sm text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent"
                  >
                    {expanded ? "Show fewer" : "Show all"}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

function MeasuredSummary({ audit }: { audit: AuditRecord }) {
  const categoryScores = Object.entries(audit.scores)
    .filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]))
    .sort((left, right) => left[1] - right[1]);
  const { groups } = prepareFindings(audit.findings, audit.scores);
  const highImpactCount = groups
    .flatMap((group) => group.findings)
    .filter((finding) => getFindingImpact(finding, audit.scores)?.order === 0).length;
  const weakest = categoryScores[0];

  return (
    <section aria-labelledby="measured-summary-title" className="mt-6 rounded-lg border border-line bg-deep p-4">
      <h3 id="measured-summary-title" className="sr-only">Measured summary</h3>
      <ul className="space-y-1.5 text-sm leading-5 text-ink-2">
        <li>
          {weakest
            ? `Weakest measured category: ${scoreNames[weakest[0]] ?? weakest[0]} (${weakest[1]}).`
            : "Category scores are unavailable."}
        </li>
        <li>
          {highImpactCount} {highImpactCount === 1 ? "finding" : "findings"} estimated as High priority.
        </li>
      </ul>
    </section>
  );
}

export function AuditResults({
  audit,
  onRetry,
}: {
  audit: AuditRecord;
  onRetry?: () => Promise<void>;
}) {
  const apiBaseUrl = getApiBaseUrl();
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");

  async function handleRetry() {
    if (!onRetry) return;
    setRetryError("");
    setRetrying(true);
    try {
      await onRetry();
    } catch (error) {
      setRetryError(error instanceof Error ? error.message : "The retry did not work. Please try again shortly.");
      setRetrying(false);
    }
  }
  const metricEntries = Object.entries(audit.metrics);
  const coreMetricOrder = [
    "firstContentfulPaint",
    "largestContentfulPaint",
    "speedIndex",
    "totalBlockingTime",
    "cumulativeLayoutShift",
    "timeToInteractive",
    "maxPotentialFirstInputDelay",
  ];
  metricEntries.sort(([left], [right]) => {
    const leftIndex = coreMetricOrder.indexOf(left);
    const rightIndex = coreMetricOrder.indexOf(right);
    if (leftIndex < 0 && rightIndex < 0) return metricName(left).localeCompare(metricName(right));
    if (leftIndex < 0) return 1;
    if (rightIndex < 0) return -1;
    return leftIndex - rightIndex;
  });

  if (audit.status === "failed") {
    return (
      <section aria-labelledby="audit-result-title" className="mt-6 rounded-2xl border border-bad/30 bg-card p-6">
        <p className="font-mono text-xs text-bad">Audit failed</p>
        <h2 id="audit-result-title" className="mt-2 text-xl font-medium text-ink">This audit could not be completed</h2>
        <p className="mt-3 text-sm leading-5 text-ink-2">
          {audit.failureReason || "The audit service could not complete this request. Please try again later."}
        </p>
        <p className="mt-2 text-sm leading-5 text-ink-3">
          It is safe to run the audit again. Results are only shown when Google PageSpeed completes the test.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          {onRetry && (
            <button type="button" disabled={retrying} onClick={() => void handleRetry()} className={`${primaryButton} disabled:cursor-wait`}>
              {retrying ? "Retrying… this can take up to a minute" : "Retry this audit"}
            </button>
          )}
          <a href="#audit-form" className="rounded text-sm text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
            Change the website instead
          </a>
        </div>
        {retryError && (
          <p role="alert" className="mt-3 text-sm text-bad">
            {retryError}
          </p>
        )}
      </section>
    );
  }

  if (audit.status !== "completed") {
    return (
      <section aria-live="polite" className="mt-6 rounded-xl border border-line bg-card p-5 text-sm text-ink-2">
        Audit status: {audit.status === "in_progress" ? "in progress" : "pending"}.
      </section>
    );
  }

  const reportUrl = `${apiBaseUrl}/api/audits/${encodeURIComponent(audit._id)}/report.pdf`;

  return (
    <section aria-labelledby="audit-result-title" className="mt-6 rounded-2xl border border-line-strong bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0">
          <ProvenanceTag kind="measured" />
          <h2 id="audit-result-title" className="mt-2 text-2xl font-medium tracking-[-0.01em] text-ink">Website audit</h2>
          <p className="mt-1 break-all font-mono text-sm text-ink-2">{audit.websiteUrl}</p>
        </div>
        <p className="font-mono text-xs capitalize text-ink-3">{audit.device} · completed</p>
      </div>

      <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4">
        {Object.entries(scoreNames).map(([key, label]) => {
          const score = audit.scores[key];
          return (
            <li key={key} className="flex flex-col items-center gap-3">
              <ScoreDial score={score} size={88} label={label} />
              <span className="text-sm text-ink-2">{label}</span>
              {typeof score !== "number" && <span className="-mt-2 font-mono text-xs text-ink-3">Unavailable</span>}
            </li>
          );
        })}
      </ul>

      <MeasuredSummary audit={audit} />

      <section aria-labelledby="audit-metrics-title" className="mt-10">
        <ProvenanceTag kind="measured" />
        <h3 id="audit-metrics-title" className="mt-2 text-lg font-medium text-ink">Core Web Vitals and timing</h3>
        {metricEntries.length === 0 ? (
          <p className="mt-4 text-sm text-ink-2">Metrics are unavailable.</p>
        ) : (
          <dl className="mt-4 divide-y divide-line rounded-xl border border-line">
            {metricEntries.map(([key, metric]) => (
              <div key={key} className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-sm text-ink-2">{metricName(key)}</dt>
                <dd className={`text-right font-mono text-sm tabular-nums ${metric.available && metric.displayValue ? "text-ink" : "text-ink-3"}`}>
                  {metricValue(metric)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <FindingsSection findings={audit.findings} scores={audit.scores} />
      <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-6">
        <a href={reportUrl} download className={secondaryButton}>
          Download PDF report
        </a>
        <p className="text-sm text-ink-3">Includes measured results and, if generated, AI suggestions.</p>
      </div>
      <p className="mt-6 text-xs leading-5 text-ink-3">
        Measured results are from Google PageSpeed Insights and may change over time. AI-generated suggestions below are separate from these measured results.
      </p>
      <AiRecommendations audit={audit} />
    </section>
  );
}
