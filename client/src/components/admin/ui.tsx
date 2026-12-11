"use client";

import type { ReactNode } from "react";
import { leadStatusLabel, type LeadStatus } from "@/lib/adminApi";

export const inputClass =
  "w-full rounded-lg border border-white/10 bg-[#090e1e] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20 disabled:opacity-60";

export const labelClass = "mb-1.5 block text-sm font-medium text-slate-200";

export const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-violet-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-200 disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/[0.09] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-60";

export const dangerButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-rose-300/30 bg-rose-300/[0.07] px-4 py-2 text-sm font-medium text-rose-100 transition hover:bg-rose-300/[0.14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300 disabled:cursor-not-allowed disabled:opacity-60";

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
    <section aria-labelledby={id} className="rounded-2xl border border-white/10 bg-[#0e1426] p-5 sm:p-6">
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && (
            <h2 id={id} className="text-base font-semibold text-white">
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

const statusStyles: Record<LeadStatus, string> = {
  new: "border-cyan-300/30 bg-cyan-300/[0.08] text-cyan-100",
  contacted: "border-amber-300/30 bg-amber-300/[0.08] text-amber-100",
  proposal_sent: "border-violet-300/30 bg-violet-300/[0.1] text-violet-100",
  won: "border-emerald-300/30 bg-emerald-300/[0.08] text-emerald-100",
  closed: "border-slate-300/20 bg-slate-300/[0.06] text-slate-300",
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}>
      {leadStatusLabel(status)}
    </span>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-rose-300/25 bg-rose-300/[0.07] px-4 py-3 text-sm text-rose-100">
      {message}
    </p>
  );
}

export function SuccessNotice({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-lg border border-emerald-300/25 bg-emerald-300/[0.07] px-4 py-3 text-sm text-emerald-100">
      {message}
    </p>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 py-8 text-sm text-slate-400">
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
  if (typeof score !== "number") return "text-slate-500";
  if (score >= 90) return "text-emerald-300";
  if (score >= 50) return "text-amber-300";
  return "text-rose-300";
}
