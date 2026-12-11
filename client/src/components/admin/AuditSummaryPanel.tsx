"use client";

import { useState } from "react";
import { ErrorNotice, Panel, formatDateTime, scoreColor, secondaryButton } from "@/components/admin/ui";
import { downloadPdf, type AdminAudit } from "@/lib/adminApi";
import { getFindingImpact, prepareFindings } from "@/lib/auditPresentation";

const scoreLabels: Array<[string, string]> = [
  ["performance", "Performance"],
  ["accessibility", "Accessibility"],
  ["best-practices", "Best Practices"],
  ["seo", "SEO"],
];

const metricLabels: Array<[string, string]> = [
  ["firstContentfulPaint", "First Contentful Paint"],
  ["largestContentfulPaint", "Largest Contentful Paint"],
  ["speedIndex", "Speed Index"],
  ["totalBlockingTime", "Total Blocking Time"],
  ["cumulativeLayoutShift", "Cumulative Layout Shift"],
];

export function AuditSummaryPanel({ audit }: { audit: AdminAudit }) {
  const [downloadError, setDownloadError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const { groups } = prepareFindings(audit.findings, audit.scores);
  const findings = groups.flatMap((group) => group.findings);
  const topFindings = findings.slice(0, 8);

  async function handleDownload() {
    setDownloadError("");
    setDownloading(true);
    try {
      await downloadPdf(`/audits/${audit._id}/report.pdf`, "nexora-audit.pdf");
    } catch (caught) {
      setDownloadError(caught instanceof Error ? caught.message : "Could not download the report.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Panel
      title="Audit summary"
      id="audit-summary-heading"
      action={
        audit.status === "completed" ? (
          <button type="button" onClick={handleDownload} disabled={downloading} className={secondaryButton}>
            {downloading ? "Preparing PDF…" : "Download audit PDF"}
          </button>
        ) : undefined
      }
    >
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-slate-400">Website</dt>
          <dd className="break-all text-slate-100">{audit.websiteUrl}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Device · status</dt>
          <dd className="capitalize text-slate-100">
            {audit.device} · {audit.status.replace("_", " ")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Audit date</dt>
          <dd className="text-slate-100">{formatDateTime(audit.createdAt)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-slate-500">
        Source: Google PageSpeed Insights. Results reflect a single test run and may change over time.
      </p>
      <div className="mt-3">
        <ErrorNotice message={downloadError} />
      </div>

      {audit.status === "failed" && (
        <p className="mt-4 rounded-lg border border-rose-300/25 bg-rose-300/[0.07] px-4 py-3 text-sm text-rose-100">
          This audit failed: {audit.failureReason ?? "The provider could not complete it."}
        </p>
      )}

      {audit.status === "completed" && (
        <>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {scoreLabels.map(([key, label]) => (
              <li key={key} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                <p className="text-xs text-slate-400">{label}</p>
                <p className={`mt-1 text-2xl font-semibold ${scoreColor(audit.scores[key])}`}>
                  {typeof audit.scores[key] === "number" ? audit.scores[key] : "Unavailable"}
                </p>
              </li>
            ))}
          </ul>

          <h3 className="mt-6 text-sm font-semibold text-white">Core metrics</h3>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            {metricLabels.map(([key, label]) => {
              const metric = audit.metrics[key];
              const value = metric?.available && metric.displayValue ? metric.displayValue : "Unavailable";
              return (
                <div key={key} className="flex justify-between gap-3 rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
                  <dt className="text-slate-300">{label}</dt>
                  <dd className="font-medium text-white">{value}</dd>
                </div>
              );
            })}
          </dl>

          <h3 className="mt-6 text-sm font-semibold text-white">
            Key findings <span className="font-normal text-slate-400">({findings.length} total, top {topFindings.length} shown)</span>
          </h3>
          {topFindings.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">No findings met the display criteria.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {topFindings.map((finding) => (
                <li key={finding.title} className="rounded-lg border border-white/[0.08] px-3 py-2 text-sm">
                  <span className="mr-2 rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-slate-300">
                    {getFindingImpact(finding, audit.scores)?.label}
                  </span>
                  <span className="text-slate-100">{finding.title}</span>
                  {finding.category && <span className="ml-2 text-xs text-slate-500">{finding.category}</span>}
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-6 text-sm font-semibold text-white">AI-generated suggestions</h3>
          {audit.recommendationsStatus === "completed" && audit.aiSummary ? (
            <div className="mt-2 rounded-lg border border-violet-300/20 bg-violet-300/[0.05] p-4 text-sm leading-6 text-slate-200">
              <p>{audit.aiSummary}</p>
              <p className="mt-2 text-xs text-slate-400">
                AI-generated from the measured findings above; {audit.recommendations.length} recommendations
                stored. May contain mistakes.
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-400">
              The visitor has not generated AI suggestions
              {audit.recommendationsStatus === "failed" ? " (the last attempt failed)" : ""}.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
