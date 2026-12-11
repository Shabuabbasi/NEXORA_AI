"use client";

import { useEffect, useState, type FormEvent } from "react";
import { submitAudit, type AuditDevice, type AuditRecord } from "@/lib/auditApi";
import { useAuditState } from "@/components/audit/AuditContext";
import { inputClass, labelClass, primaryButtonLarge } from "@/components/ui/styles";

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
    <div id="audit-form" className="scroll-mt-24 rounded-2xl border border-line-strong bg-card p-5 sm:p-6">
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="website-url" className={labelClass}>
            Website URL <span aria-hidden="true" className="text-ink-3">*</span>
          </label>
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
            className={`${inputClass} min-h-12 px-4 text-[15px] ${urlError ? "border-bad focus:border-bad" : ""}`}
          />
          <p id="website-url-hint" className="mt-2 text-xs text-ink-3">
            Public websites only. You can enter example.com without the protocol.
          </p>
          {urlError && (
            <p id="website-url-error" role="alert" className="mt-2 text-sm text-bad">
              {urlError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="audit-device" className={labelClass}>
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
            className={`${inputClass} min-h-10`}
          >
            <option value="desktop">Desktop</option>
            <option value="mobile">Mobile</option>
            <option value="both">Both (takes about twice as long)</option>
          </select>
        </div>

        <details className="group rounded-lg border border-line">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-sm text-ink-2 transition-colors marker:hidden hover:text-ink [&::-webkit-details-marker]:hidden">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4 shrink-0 text-ink-3 transition-transform duration-150 group-open:rotate-90"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="m9 6 6 6-6 6" />
            </svg>
            <span>
              Add your details <span className="text-ink-3">(optional, only used if you request a follow-up)</span>
            </span>
          </summary>
          <div className="space-y-4 border-t border-line p-4">
            <div>
              <label htmlFor="contact-name" className={labelClass}>
                Name <span className="font-normal text-ink-3">(optional)</span>
              </label>
              <input
                id="contact-name"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
                placeholder="Your name"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className={labelClass}>
                Email <span className="font-normal text-ink-3">(optional)</span>
              </label>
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
                className={`${inputClass} ${emailError ? "border-bad focus:border-bad" : ""}`}
                placeholder="you@example.com"
              />
              {emailError && (
                <p id="contact-email-error" role="alert" className="mt-2 text-sm text-bad">
                  {emailError}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="business-name" className={labelClass}>
                Business name <span className="font-normal text-ink-3">(optional)</span>
              </label>
              <input
                id="business-name"
                name="businessName"
                autoComplete="organization"
                value={businessName}
                onChange={(event) => setBusinessName(event.target.value)}
                className={inputClass}
                placeholder="Your business"
              />
            </div>
          </div>
        </details>

        <button type="submit" disabled={isSubmitting} className={`${primaryButtonLarge} w-full disabled:cursor-wait`}>
          {isSubmitting ? (
            <>
              <svg aria-hidden="true" className="size-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
              </svg>
              Analyzing your website…
            </>
          ) : (
            "Analyze website"
          )}
        </button>

        {isSubmitting && (
          <div role="status" aria-live="polite" className="rounded-lg border border-line bg-deep px-4 py-3">
            <p className="text-sm text-ink">{progressText(elapsedSeconds)}</p>
            <div aria-hidden="true" className="mt-3 h-1 overflow-hidden rounded-full bg-raised">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-1000 ease-linear"
                style={{ width: `${Math.min(92, 8 + elapsedSeconds * 2.2)}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-xs text-ink-3">{elapsedSeconds}s elapsed</p>
          </div>
        )}
        {submissionError && (
          <div role="alert" className="rounded-lg border border-bad/30 px-4 py-3 text-sm text-bad">
            <p>{submissionError}</p>
            <p className="mt-1 text-xs text-ink-2">Nothing was lost. You can press Analyze website to try again.</p>
          </div>
        )}
      </form>

      <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-ink-3">
        Your name, email, and business name are optional. They are never sent to Google PageSpeed or the AI service, and
        are saved only if you request a follow-up after seeing your results.
      </p>
    </div>
  );
}
