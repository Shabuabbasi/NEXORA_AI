"use client";

import { useEffect, useState } from "react";
import {
  AuditApiError,
  requestRecommendations,
  type AuditRecord,
  type RecommendationFailureCode,
  type RecommendationPriority,
} from "@/lib/auditApi";
import { ProvenanceTag } from "@/components/ui/ProvenanceTag";
import { primaryButton } from "@/components/ui/styles";

const priorityOrder: RecommendationPriority[] = ["High", "Medium", "Low"];

const priorityDot: Record<RecommendationPriority, string> = {
  High: "bg-bad",
  Medium: "bg-warn",
  Low: "bg-accent",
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
      className="mt-10 rounded-xl border border-dashed border-line-strong bg-deep p-5 sm:p-6"
    >
      <ProvenanceTag kind="ai" />
      <h3 id="ai-recommendations-title" className="mt-3 text-lg font-medium text-ink">
        AI-generated suggestions
      </h3>
      <p className="mt-1 text-sm leading-5 text-ink-2">
        Practical next steps grounded in this audit&apos;s measured findings.
      </p>

      {!hasCompletedRecommendations && (
        <div className="mt-5">
          {failureCode && (
            <p
              role="status"
              className={`mb-4 rounded-lg border px-4 py-3 text-sm leading-5 ${
                failureCode === "AI_NOT_CONFIGURED"
                  ? "border-line text-ink-2"
                  : "border-warn/30 text-warn"
              }`}
            >
              {failureMessage(failureCode)}
            </p>
          )}

          <button type="button" disabled={isLoading} onClick={() => void handleRequest()} className={`${primaryButton} disabled:cursor-wait`}>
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
            <p role="status" aria-live="polite" aria-atomic="true" className="mt-3 font-mono text-xs text-ink-2">
              Generating suggestions from audit findings · {elapsedSeconds}s elapsed
            </p>
          )}

          <p className="mt-4 max-w-3xl text-xs leading-5 text-ink-3">
            Audit findings (never your contact details) are sent to Google&apos;s Gemini API to generate these suggestions. AI suggestions may contain mistakes; the measured scores above come from Google PageSpeed Insights.
          </p>
        </div>
      )}

      {hasCompletedRecommendations && (
        <div className="mt-6">
          {currentAudit.aiSummary && (
            <div className="rounded-lg border border-line bg-card p-4">
              <h4 className="text-sm font-medium text-ink">Summary</h4>
              <p className="mt-1.5 text-sm leading-5 text-ink-2">{currentAudit.aiSummary}</p>
            </div>
          )}

          <div className="mt-6 space-y-6">
            {priorityOrder.map((priority) => {
              const recommendations = currentAudit.recommendations.filter(
                (recommendation) => recommendation.priority === priority
              );
              if (recommendations.length === 0) return null;

              return (
                <section key={priority} aria-labelledby={`ai-priority-${priority.toLowerCase()}`}>
                  <h4
                    id={`ai-priority-${priority.toLowerCase()}`}
                    className="flex items-center gap-2 text-sm font-medium text-ink"
                  >
                    <span aria-hidden="true" className={`size-2 rounded-full ${priorityDot[priority]}`} />
                    {priority} priority
                  </h4>
                  <ul className="mt-3 space-y-3">
                    {recommendations.map((recommendation, index) => (
                      <li
                        key={`${priority}-${recommendation.title}-${index}`}
                        className="rounded-lg border border-line bg-card p-4"
                      >
                        <h5 className="text-sm font-medium leading-6 text-ink">{recommendation.title}</h5>
                        <p className="mt-1.5 text-sm leading-5 text-ink-2">{recommendation.action}</p>
                        <p className="mt-3 text-sm leading-5 text-ink-3">
                          <span className="text-ink-2">Business reason:</span> {recommendation.businessReason}
                        </p>
                        <div className="mt-3">
                          <p className="text-xs text-ink-3">Related audit findings</p>
                          <ul className="mt-1.5 flex flex-wrap gap-1.5">
                            {recommendation.relatedFindings.map((finding) => (
                              <li
                                key={finding}
                                className="rounded-md border border-line px-2 py-0.5 font-mono text-xs text-ink-2"
                              >
                                {finding}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          <p className="mt-6 border-t border-line pt-4 text-xs leading-5 text-ink-3">
            Audit findings (never your contact details) were sent to Google&apos;s Gemini API to generate these suggestions. AI suggestions may contain mistakes; the measured scores above come from Google PageSpeed Insights.
          </p>
        </div>
      )}
    </section>
  );
}
