"use client";

import { useEffect, useRef, useState } from "react";
import { AuditResults } from "@/components/audit/AuditResults";
import { useAuditState } from "@/components/audit/AuditContext";
import { FollowUpRequest } from "@/components/audit/FollowUpRequest";
import { submitAudit } from "@/lib/auditApi";

export function AuditResultsSection() {
  const { audits, setAudits } = useAuditState();
  const sectionRef = useRef<HTMLElement>(null);
  const resultKey = audits.map((audit) => audit._id).join("|");
  // The selection is tied to the result set it was made in, so a new audit resets it.
  const [selection, setSelection] = useState<{ key: string; id: string } | null>(null);

  useEffect(() => {
    if (!resultKey) return;
    sectionRef.current?.scrollIntoView({ block: "start" });
    sectionRef.current?.focus({ preventScroll: true });
  }, [resultKey]);

  if (audits.length === 0) return null;

  const selectedId = selection?.key === resultKey ? selection.id : null;
  const active = audits.find((audit) => audit._id === selectedId) ?? audits[0];
  const followUpAudit = audits.find((audit) => audit.status === "completed") ?? null;

  return (
    <section
      ref={sectionRef}
      id="audit-results"
      tabIndex={-1}
      aria-label="Audit results"
      className="scroll-mt-24 px-5 pb-16 outline-none sm:px-8"
    >
      <div className="mx-auto max-w-5xl">
        {audits.length > 1 && (
          <div role="tablist" aria-label="Device results" className="mb-2 flex gap-2">
            {audits.map((audit) => (
              <button
                key={audit._id}
                role="tab"
                type="button"
                id={`device-tab-${audit.device}`}
                aria-selected={audit._id === active._id}
                aria-controls="device-panel"
                onClick={() => setSelection({ key: resultKey, id: audit._id })}
                className={`rounded-full border px-4 py-2 text-sm font-medium capitalize transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  audit._id === active._id
                    ? "border-cyan-300/40 bg-cyan-300/10 text-white"
                    : "border-white/10 text-slate-400 hover:text-white"
                }`}
              >
                {audit.device}
                {audit.status === "failed" ? " (failed)" : ""}
              </button>
            ))}
          </div>
        )}
        <div
          id="device-panel"
          role={audits.length > 1 ? "tabpanel" : undefined}
          aria-labelledby={audits.length > 1 ? `device-tab-${active.device}` : undefined}
        >
          <AuditResults
            key={active._id}
            audit={active}
            onRetry={async () => {
              const retried = await submitAudit({ websiteUrl: active.websiteUrl, device: active.device });
              const next = audits.map((audit) => (audit._id === active._id ? retried : audit));
              setSelection({ key: next.map((audit) => audit._id).join("|"), id: retried._id });
              setAudits(next);
            }}
          />
        </div>
        {followUpAudit && <FollowUpRequest key={followUpAudit._id} auditId={followUpAudit._id} />}
      </div>
    </section>
  );
}
