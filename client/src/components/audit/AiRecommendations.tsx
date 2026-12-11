"use client";

import { useEffect, useState } from "react";
import {
  AuditApiError,
  requestRecommendations,
  type AuditRecord,
  type RecommendationFailureCode,
  type RecommendationPriority,
} from "@/lib/auditApi";

const priorityOrder: RecommendationPriority[] = ["High", "Medium", "Low"];

const priorityStyles: Record<RecommendationPriority, string> = {
  High: "border-rose-300/20 bg-rose-300/[0.07] text-rose-200",
  Medium: "border-amber-300/20 bg-amber-300/[0.07] text-amber-200",
  Low: "border-cyan-300/20 bg-cyan-300/[0.07] text-cyan-200",
};

function isRecommendationFailureCode(value: string | null): value is RecommendationFailureCode {
  return (
    value === "AI_NOT_CONFIGURED" ||
    value === "AI_TIMEOUT" ||
    value === "AI_RATE_LIMITED" ||
    value === "AI_INVALID_RESPONSE" ||
    value === "AI_UNAVAILABLE"
  );
}

function failureMessage(code: RecommendationFailureCode | null): string {
  if (code === "AI_NOT_CONFIGURED") {
    return "AI recommendations are not available right now.";
  }
  return "We couldn't generate suggestions this time. Your measured audit results are unchanged.";
}

export function AiRecommendations({ audit }: { audit: AuditRecord }) {
  const [currentAudit, setCurrentAudit] = useState(audit);
  const [isLoading, setIsLoading] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!isLoading) return;

    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isLoading]);

  async function handleRequest() {
    setElapsedSeconds(0);
    setIsLoading(true);
    try {
      const updatedAudit = await requestRecommendations(audit._id);
      setCurrentAudit(updatedAudit);
    } catch (error) {
      const code = error instanceof AuditApiError && isRecommendationFailureCode(error.code)
        ? error.code
        : "AI_UNAVAILABLE";
      setCurrentAudit({
        ...currentAudit,
        recommendationsStatus: "failed",
        recommendationsFailureCode: code,
      });
    } finally {
      setIsLoading(false);
    }
  }

  const hasCompletedRecommendations = currentAudit.recommendationsStatus === "completed";
  const failureCode =
    currentAudit.recommendationsStatus === "failed"
      ? currentAudit.recommendationsFailureCode
      : null;

  return (
    <section
      aria-labelledby="ai-recommendations-title"
      className="mt-8 rounded-3xl border border-violet-300/20 bg-gradient-to-br from-[#17142d] via-[#11182b] to-[#0d1b2a] p-5 shadow-[0_24px_70px_-38px_rgba(114,89,255,0.55)] sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex rounded-full border border-violet-300/25 bg-violet-300/[0.08] px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-violet-100 uppercase">
            AI-generated
          </span>
          <h3 id="ai-recommendations-title" className="mt-3 text-xl font-semibold text-white">
            AI-generated suggestions
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Practical next steps grounded in this audit&apos;s measured findings.
          </p>
        </div>
        {hasCompletedRecommendations && (
          <span className="rounded-full border border-emerald-300/20 bg-emerald-300/[0.06] px-3 py-1.5 text-xs font-medium text-emerald-200">
            Generated
          </span>
        )}
      </div>

      {!hasCompletedRecommendations && (
        <div className="mt-5">
          {failureCode && (
            <p
              role="status"
              className={`mb-4 rounded-xl border px-4 py-3 text-sm leading-6 ${
                failureCode === "AI_NOT_CONFIGURED"
                  ? "border-slate-300/15 bg-slate-300/[0.04] text-slate-300"
                  : "border-amber-300/20 bg-amber-300/[0.05] text-amber-100"
              }`}
            >
              {failureMessage(failureCode)}
            </p>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void handleRequest()}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-violet-200/20 bg-gradient-to-r from-violet-500/90 to-indigo-500/90 px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-200 disabled:cursor-wait disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <svg aria-hidden="true" className="size-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
                  <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
                </svg>
                Generating suggestions…
              </>
            ) : failureCode ? (
              "Try again"
            ) : (
              "Get AI recommendations"
            )}
          </button>

          {isLoading && (
            <p role="status" aria-live="polite" aria-atomic="true" className="mt-3 text-xs text-violet-100">
              Generating suggestions from audit findings · {elapsedSeconds}s elapsed
            </p>
          )}

          <p className="mt-4 max-w-3xl text-xs leading-5 text-slate-400">
            Audit findings (never your contact details) are sent to Google&apos;s Gemini API to generate these suggestions. AI suggestions may contain mistakes; the measured scores above come from Google PageSpeed Insights.
          </p>
        </div>
      )}

      {hasCompletedRecommendations && (
        <div className="mt-6">
          {currentAudit.aiSummary && (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.035] p-4 sm:p-5">
              <h4 className="text-sm font-semibold text-white">Summary</h4>
              <p className="mt-2 text-sm leading-6 text-slate-300">{currentAudit.aiSummary}</p>
            </div>
          )}

          <div className="mt-5 space-y-5">
            {priorityOrder.map((priority) => {
              const recommendations = currentAudit.recommendations.filter(
                (recommendation) => recommendation.priority === priority
              );
              if (recommendations.length === 0) return null;

              return (
                <section key={priority} aria-labelledby={`ai-priority-${priority.toLowerCase()}`}>
                  <h4
                    id={`ai-priority-${priority.toLowerCase()}`}
                    className="flex items-center gap-2 text-sm font-semibold text-white"
                  >
                    <span className={`rounded-full border px-2.5 py-1 text-[10px] ${priorityStyles[priority]}`}>
                      {priority}
                    </span>
                    Priority suggestions
                  </h4>
                  <div className="mt-3 space-y-3">
                    {recommendations.map((recommendation, index) => (
                      <article
                        key={`${priority}-${recommendation.title}-${index}`}
                        className="rounded-2xl border border-white/[0.08] bg-[#0a1121]/60 p-4 sm:p-5"
                      >
                        <h5 className="text-sm font-semibold leading-6 text-white">{recommendation.title}</h5>
                        <p className="mt-3 text-sm leading-6 text-slate-200">{recommendation.action}</p>
                        <p className="mt-3 text-xs leading-5 text-slate-400">
                          <span className="font-semibold text-slate-300">Business reason:</span>{" "}
                          {recommendation.businessReason}
                        </p>
                        <div className="mt-4">
                          <p className="text-[10px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                            Related audit findings
                          </p>
                          <ul className="mt-2 flex flex-wrap gap-2">
                            {recommendation.relatedFindings.map((finding) => (
                              <li
                                key={finding}
                                className="rounded-full border border-cyan-200/15 bg-cyan-200/[0.05] px-3 py-1 text-xs text-cyan-100"
                              >
                                {finding}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          <p className="mt-6 border-t border-white/[0.08] pt-4 text-xs leading-5 text-slate-400">
            Audit findings (never your contact details) were sent to Google&apos;s Gemini API to generate these suggestions. AI suggestions may contain mistakes; the measured scores above come from Google PageSpeed Insights.
          </p>
        </div>
      )}
    </section>
  );
}
