"use client";

import type { ReactNode } from "react";
import { leadStatusLabel, type LeadStatus } from "@/lib/adminApi";
import { scoreTone } from "@/components/ui/ScoreDial";

export {
  dangerButton,
  inputClass,
  labelClass,
  primaryButton,
  secondaryButton,
} from "@/components/ui/styles";

export function Panel({
  title,
  action,
  children,
  id,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section aria-labelledby={id} className="rounded-xl border border-line bg-card p-5 sm:p-6">
      {(title || action) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {title && (
            <h2 id={id} className="text-base font-medium text-ink">
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Lead status as a quiet dot plus label. Only the dot carries colour. */
const statusDot: Record<LeadStatus, string> = {
  new: "bg-accent",
  contacted: "bg-warn",
  proposal_sent: "bg-ink-2",
  won: "bg-good",
  closed: "bg-ink-3",
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-ink">
      <span aria-hidden="true" className={`size-2 rounded-full ${statusDot[status]}`} />
      {leadStatusLabel(status)}
    </span>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-bad/30 px-4 py-3 text-sm text-bad">
      {message}
    </p>
  );
}

export function SuccessNotice({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-lg border border-good/30 px-4 py-3 text-sm text-good">
      {message}
    </p>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 py-8 text-sm text-ink-2">
      <svg aria-hidden="true" className="size-4 animate-spin" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
      </svg>
      {label}
    </div>
  );
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function scoreColor(score: number | null | undefined): string {
  const tone = scoreTone(score);
  if (tone === "good") return "text-good";
  if (tone === "warn") return "text-warn";
  if (tone === "bad") return "text-bad";
  return "text-ink-3";
}
