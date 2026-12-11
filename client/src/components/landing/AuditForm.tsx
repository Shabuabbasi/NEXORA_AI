"use client";

import { useEffect, useState, type FormEvent } from "react";
import { submitAudit, type AuditDevice, type AuditRecord } from "@/lib/auditApi";
import { useAuditState } from "@/components/audit/AuditContext";

type DeviceChoice = AuditDevice | "both";

const progressSteps = [
  { after: 0, text: "Checking the address and starting the audit…" },
  { after: 4, text: "Google PageSpeed is loading your site and running Lighthouse…" },
  { after: 15, text: "Still analyzing. Lighthouse audits usually take 15 to 40 seconds…" },
  { after: 35, text: "Almost there. Slower sites take longer to test…" },
  { after: 60, text: "This is taking longer than usual. We will keep waiting for Google…" },
];

function progressText(elapsedSeconds: number): string {
  return [...progressSteps].reverse().find((step) => elapsedSeconds >= step.after)?.text ?? progressSteps[0].text;
}

function normalizeWebsiteUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(normalized);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function AuditForm() {
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [device, setDevice] = useState<DeviceChoice>("desktop");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [urlError, setUrlError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [submissionError, setSubmissionError] = useState("");
  const { setAudits, setContact } = useAuditState();

  useEffect(() => {
    if (!isSubmitting) return;
    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [isSubmitting]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUrlError("");
    setEmailError("");
    setSubmissionError("");

    const normalizedUrl = normalizeWebsiteUrl(websiteUrl);
    const trimmedEmail = email.trim();
    let valid = true;

    if (!normalizedUrl) {
      setUrlError("Enter a valid website URL, such as example.com.");
      valid = false;
    }

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError("Enter a valid email address or leave this field empty.");
      valid = false;
    }

    if (!valid || !normalizedUrl) return;

    setElapsedSeconds(0);
    setIsSubmitting(true);
    setAudits([]);
    setContact({ name: name.trim(), email: trimmedEmail, businessName: businessName.trim() });
    try {
      const devices: AuditDevice[] = device === "both" ? ["desktop", "mobile"] : [device];
      // Sequential on purpose: parallel runs make Google PageSpeed rate-limit the second request.
      const results: AuditRecord[] = [];
      let firstError: Error | null = null;
      for (const target of devices) {
        try {
          results.push(await submitAudit({ websiteUrl: normalizedUrl, device: target }));
        } catch (error) {
          firstError ??= error instanceof Error ? error : new Error("The audit could not be submitted.");
        }
      }

      if (results.length === 0) {
        throw firstError ?? new Error("The audit could not be submitted. Please try again.");
      }
      setAudits(results);
    } catch (error) {
      setSubmissionError(
        error instanceof Error ? error.message : "The audit could not be submitted. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      id="audit-form"
      className="scroll-mt-28 rounded-3xl border border-white/10 bg-[#101629]/90 p-5 shadow-[0_30px_90px_-40px_rgba(87,75,255,0.42)] backdrop-blur sm:p-7"
    >
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 4 4" />
          </svg>
        </span>
        <div>
          <p className="text-sm font-semibold text-white">Start with your website</p>
          <p className="text-xs text-slate-400">No account needed to get started</p>
        </div>
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="website-url" className="mb-2 block text-sm font-medium text-slate-200">
            Website URL <span aria-hidden="true" className="text-cyan-300">*</span>
          </label>
          <div className={`flex rounded-xl border bg-[#090e1e] transition focus-within:ring-2 ${urlError ? "border-rose-400/70 focus-within:ring-rose-400/30" : "border-white/10 focus-within:border-cyan-300/50 focus-within:ring-cyan-300/20"}`}>
            <span aria-hidden="true" className="flex items-center pl-4 text-slate-500">↗</span>
            <input
              id="website-url"
              name="websiteUrl"
              type="text"
              inputMode="url"
              autoComplete="url"
              required
              value={websiteUrl}
              onChange={(event) => {
                setWebsiteUrl(event.target.value);
                setUrlError("");
              }}
              aria-invalid={Boolean(urlError)}
              aria-describedby={urlError ? "website-url-error" : "website-url-hint"}
              placeholder="https://yourwebsite.com"
              className="min-w-0 flex-1 bg-transparent px-3 py-4 text-sm text-white outline-none placeholder:text-slate-500"
            />
          </div>
          <p id="website-url-hint" className="mt-2 text-xs text-slate-500">
            Public websites only. You can enter example.com without the protocol.
          </p>
          {urlError && <p id="website-url-error" role="alert" className="mt-2 text-sm text-rose-300">{urlError}</p>}
        </div>

        <div>
          <label htmlFor="audit-device" className="mb-2 block text-sm font-medium text-slate-200">
            Audit device
          </label>
          <select
            id="audit-device"
            name="device"
            value={device}
            onChange={(event) =>
              setDevice(
                event.target.value === "mobile" ? "mobile" : event.target.value === "both" ? "both" : "desktop"
              )
            }
            className="w-full rounded-xl border border-white/10 bg-[#090e1e] px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
          >
            <option value="desktop">Desktop</option>
            <option value="mobile">Mobile</option>
            <option value="both">Both (takes about twice as long)</option>
          </select>
        </div>

        <details className="group rounded-xl border border-white/[0.08] bg-white/[0.025]">
          <summary className="cursor-pointer list-none rounded-xl px-4 py-3 text-sm font-medium text-slate-300 marker:hidden transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <span className="grid size-5 place-items-center rounded-full border border-white/15 text-xs text-cyan-200">+</span>
              Add your details <span className="text-xs font-normal text-slate-500">(optional, only used if you request a follow-up)</span>
            </span>
          </summary>
          <div className="space-y-4 border-t border-white/[0.08] p-4">
            <div>
              <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-slate-200">Name <span className="font-normal text-slate-500">(optional)</span></label>
              <input id="contact-name" name="name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-xl border border-white/10 bg-[#090e1e] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20" placeholder="Your name" />
            </div>
            <div>
              <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium text-slate-200">Email <span className="font-normal text-slate-500">(optional)</span></label>
              <input
                id="contact-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError("");
                }}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? "contact-email-error" : undefined}
                className={`w-full rounded-xl border bg-[#090e1e] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:ring-2 ${emailError ? "border-rose-400/70 focus:ring-rose-400/20" : "border-white/10 focus:border-cyan-300/50 focus:ring-cyan-300/20"}`}
                placeholder="you@example.com"
              />
              {emailError && <p id="contact-email-error" role="alert" className="mt-2 text-sm text-rose-300">{emailError}</p>}
            </div>
            <div>
              <label htmlFor="business-name" className="mb-1.5 block text-sm font-medium text-slate-200">Business name <span className="font-normal text-slate-500">(optional)</span></label>
              <input id="business-name" name="businessName" autoComplete="organization" value={businessName} onChange={(event) => setBusinessName(event.target.value)} className="w-full rounded-xl border border-white/10 bg-[#090e1e] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20" placeholder="Your business" />
            </div>
          </div>
        </details>

        <button
          type="submit"
          disabled={isSubmitting}
          className="group inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 via-indigo-500 to-cyan-400 px-5 py-4 text-sm font-semibold text-white shadow-[0_12px_30px_-14px_rgba(106,91,255,0.8)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200 disabled:cursor-wait disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <svg aria-hidden="true" className="size-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
              </svg>
              Analyzing your website…
            </>
          ) : (
            <>
              Analyze Website
              <svg aria-hidden="true" className="size-4 transition group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </>
          )}
        </button>
        <p className="text-center text-xs text-slate-400">
          Built around Google PageSpeed Insights <span aria-hidden="true">·</span> No signup required
        </p>
        {isSubmitting && (
          <div role="status" aria-live="polite" className="rounded-xl border border-cyan-300/15 bg-cyan-300/[0.04] px-4 py-3">
            <p className="text-sm text-cyan-100">{progressText(elapsedSeconds)}</p>
            <div aria-hidden="true" className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-300 transition-[width] duration-1000"
                style={{ width: `${Math.min(92, 8 + elapsedSeconds * 2.2)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">{elapsedSeconds}s elapsed</p>
          </div>
        )}
        {submissionError && (
          <div role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">
            <p>{submissionError}</p>
            <p className="mt-1 text-xs text-rose-200/70">Nothing was lost. You can press Analyze Website to try again.</p>
          </div>
        )}
      </form>

      <p className="mt-5 border-t border-white/[0.08] pt-4 text-xs leading-5 text-slate-400">
        Your name, email, and business name are optional. They are never sent to Google PageSpeed or the AI service, and
        are saved only if you request a follow-up after seeing your results.
      </p>
    </div>
  );
}
