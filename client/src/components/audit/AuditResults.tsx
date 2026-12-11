"use client";

import { useState, type ReactNode } from "react";
import type { AuditFinding, AuditMetric, AuditRecord } from "@/lib/auditApi";
import { getFindingImpact, prepareFindings } from "@/lib/auditPresentation";
import { AiRecommendations } from "@/components/audit/AiRecommendations";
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
  "best-practices": "Best Practices",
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
          className="text-cyan-200 underline decoration-cyan-200/40 underline-offset-2 hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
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

function FindingCard({
  finding,
  scores,
}: {
  finding: AuditFinding;
  scores: Record<string, number | null>;
}) {
  const impact = getFindingImpact(finding, scores);
  if (!impact) return null;

  const impactStyle =
    impact.order === 0
      ? "border-rose-300/20 bg-rose-300/[0.07] text-rose-200"
      : impact.order === 1
        ? "border-amber-300/20 bg-amber-300/[0.07] text-amber-200"
        : impact.order === 2
          ? "border-cyan-300/20 bg-cyan-300/[0.07] text-cyan-200"
          : "border-slate-300/20 bg-slate-300/[0.06] text-slate-200";

  return (
    <article className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h4 className="text-sm font-semibold leading-6 text-white">{finding.title}</h4>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${impactStyle}`}>
          {impact.label}
        </span>
      </div>
      <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-300">
        {renderDescription(finding.description)}
      </p>
      {hasSavings(finding) && finding.displayValue && (
        <p className="mt-4 inline-flex rounded-lg border border-violet-300/15 bg-violet-300/[0.06] px-3 py-2 text-xs font-medium text-violet-100">
          Opportunity: {finding.displayValue}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-slate-500">
        {finding.score !== null && <span>Lighthouse score: {finding.score}</span>}
        <span>Estimated priority (from Lighthouse data)</span>
      </div>
    </article>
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
    <section aria-labelledby="audit-findings-title" className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-cyan-200 uppercase">Measured findings</p>
          <h3 id="audit-findings-title" className="mt-2 text-xl font-semibold text-white">Opportunities to review</h3>
        </div>
        <p className="text-xs text-slate-500">{groups.reduce((count, group) => count + group.findings.length, 0)} findings shown</p>
      </div>

      {passedOrInformationalCount > 0 && (
        <p className="mt-4 text-xs leading-5 text-slate-400">
          {passedOrInformationalCount} passed or informational checks are not shown.
        </p>
      )}

      {groups.length === 0 ? (
        <p className="mt-5 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 text-sm text-slate-400">
          No findings met the display criteria for this audit.
        </p>
      ) : (
        <div className="mt-5 space-y-5">
          {groups.map((group) => {
            const expanded = expandedGroups.includes(group.category);
            const visibleFindings = expanded ? group.findings : group.findings.slice(0, 5);
            const headingId = groupHeadingId(group.category);

            return (
              <section key={group.category} aria-labelledby={headingId} className="rounded-2xl border border-white/[0.07] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <h4 id={headingId} className="text-sm font-semibold text-slate-100">
                    {group.category}
                    <span className="ml-2 rounded-full bg-white/[0.07] px-2 py-0.5 text-xs font-normal text-slate-400">
                      {group.findings.length}
                    </span>
                  </h4>
                </div>
                <div id={`${headingId}-list`} className="mt-4 space-y-3">
                  {visibleFindings.map((finding, index) => (
                    <FindingCard
                      key={`${finding.title}-${index}`}
                      finding={finding}
                      scores={scores}
                    />
                  ))}
                </div>
                {group.findings.length > 5 && (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={`${headingId}-list`}
                    onClick={() => toggleGroup(group.category)}
                    className="mt-4 rounded-md text-sm font-medium text-cyan-200 underline decoration-cyan-200/30 underline-offset-4 hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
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
    <section aria-labelledby="measured-summary-title" className="mt-7 rounded-2xl border border-violet-300/15 bg-gradient-to-br from-violet-400/[0.08] to-cyan-300/[0.04] p-5">
      <p className="text-xs font-semibold tracking-[0.16em] text-violet-200 uppercase">Measured summary</p>
      <h3 id="measured-summary-title" className="sr-only">Measured summary</h3>
      <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-200">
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
      <section aria-labelledby="audit-result-title" className="mt-6 rounded-3xl border border-rose-300/20 bg-rose-300/[0.05] p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-rose-200 uppercase">Audit status: failed</p>
        <h2 id="audit-result-title" className="mt-2 text-xl font-semibold text-white">This audit could not be completed.</h2>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          {audit.failureReason || "The audit service could not complete this request. Please try again later."}
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          It is safe to run the audit again. Results are only shown when Google PageSpeed completes the test.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {onRetry && (
            <button
              type="button"
              disabled={retrying}
              onClick={() => void handleRetry()}
              className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 disabled:cursor-wait disabled:opacity-70"
            >
              {retrying ? "Retrying… this can take up to a minute" : "Retry this audit"}
            </button>
          )}
          <a
            href="#audit-form"
            className="rounded text-sm text-cyan-200 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            Change the website instead
          </a>
        </div>
        {retryError && (
          <p role="alert" className="mt-3 text-sm text-rose-200">
            {retryError}
          </p>
        )}
      </section>
    );
  }

  if (audit.status !== "completed") {
    return (
      <section aria-live="polite" className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-slate-300">
        Audit status: {audit.status === "in_progress" ? "in progress" : "pending"}.
      </section>
    );
  }

  const reportUrl = `${apiBaseUrl}/api/audits/${encodeURIComponent(audit._id)}/report.pdf`;

  return (
    <section aria-labelledby="audit-result-title" className="mt-6 rounded-3xl border border-white/10 bg-[#0e1426] p-5 shadow-[0_30px_90px_-40px_rgba(87,75,255,0.3)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-cyan-200 uppercase">Measured audit results</p>
          <h2 id="audit-result-title" className="mt-2 text-xl font-semibold text-white">Website audit</h2>
          <p className="mt-2 break-all text-sm text-slate-400">{audit.websiteUrl}</p>
        </div>
        <span className="rounded-full border border-emerald-300/20 bg-emerald-300/[0.06] px-3 py-1.5 text-xs font-medium text-emerald-200">
          Completed · {audit.device}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(scoreNames).map(([key, label]) => {
          const score = audit.scores[key];
          return (
            <div key={key} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
              <p className="text-xs text-slate-400">{label}</p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {typeof score === "number" ? score : "Unavailable"}
                {typeof score === "number" && <span className="ml-1 text-sm font-normal text-slate-400">/100</span>}
              </p>
            </div>
          );
        })}
      </div>

      <MeasuredSummary audit={audit} />

      <section aria-labelledby="audit-metrics-title" className="mt-8">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-cyan-200 uppercase">Measured metrics</p>
          <h3 id="audit-metrics-title" className="mt-2 text-xl font-semibold text-white">Core Web Vitals and timing</h3>
        </div>
        {metricEntries.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">Metrics are unavailable.</p>
        ) : (
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {metricEntries.map(([key, metric]) => (
              <div key={key} className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
                <dt className="text-sm text-slate-300">{metricName(key)}</dt>
                <dd className={`text-right text-sm font-semibold ${metric.available && metric.displayValue ? "text-white" : "text-slate-500"}`}>
                  {metricValue(metric)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <FindingsSection findings={audit.findings} scores={audit.scores} />
      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.08] pt-5">
        <a
          href={reportUrl}
          download
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-300/25 bg-violet-300/[0.08] px-4 py-2.5 text-sm font-semibold text-violet-100 transition hover:border-violet-200/40 hover:bg-violet-300/[0.14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-200"
        >
          Download PDF report
        </a>
        <p className="text-xs leading-5 text-slate-400">
          Includes measured results and, if generated, AI suggestions.
        </p>
      </div>
      <p className="mt-7 border-t border-white/[0.08] pt-4 text-xs leading-5 text-slate-500">
        Measured results are from Google PageSpeed Insights and may change over time. AI-generated suggestions below are separate from these measured results.
      </p>
      <AiRecommendations audit={audit} />
    </section>
  );
}
