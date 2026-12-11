"use client";

import { useState, type FormEvent } from "react";
import { useAuditState } from "@/components/audit/AuditContext";
import { submitFollowUpRequest } from "@/lib/leadApi";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#090e1e] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20";

export function FollowUpRequest({ auditId }: { auditId: string }) {
  const { contact } = useAuditState();
  const [email, setEmail] = useState(contact.email);
  const [name, setName] = useState(contact.name);
  const [businessName, setBusinessName] = useState(contact.businessName);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [consentError, setConsentError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError("");
    setConsentError("");
    setSubmitError("");

    const trimmedEmail = email.trim();
    let valid = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError("Enter the email address we should reply to.");
      valid = false;
    }
    if (!consent) {
      setConsentError("Please confirm that we may contact you about this audit.");
      valid = false;
    }
    if (!valid) return;

    setSubmitting(true);
    try {
      await submitFollowUpRequest({
        email: trimmedEmail,
        name: name.trim(),
        businessName: businessName.trim(),
        message: message.trim(),
        auditId,
        consent: true,
      });
      setSent(true);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "We could not send your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <section
        aria-labelledby="follow-up-title"
        className="mt-6 rounded-3xl border border-emerald-300/20 bg-emerald-300/[0.05] p-6 sm:p-7"
      >
        <h2 id="follow-up-title" className="text-xl font-semibold text-white">
          Thanks, your request is in.
        </h2>
        <p role="status" className="mt-2 text-sm leading-6 text-slate-300">
          The Rabeeb Codes Technologies team will review your audit and contact you at {email.trim()}.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="follow-up-title"
      className="mt-6 rounded-3xl border border-white/10 bg-[#0e1426] p-5 sm:p-7"
    >
      <p className="text-xs font-semibold tracking-[0.16em] text-cyan-200 uppercase">Next step</p>
      <h2 id="follow-up-title" className="mt-2 text-xl font-semibold text-white">
        Want help acting on these results?
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
        Request a follow-up and the Rabeeb Codes Technologies team will review this audit and get back to you with
        practical next steps.
      </p>

      <form noValidate onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="followup-email" className="mb-1.5 block text-sm font-medium text-slate-200">
            Email <span aria-hidden="true" className="text-cyan-300">*</span>
          </label>
          <input
            id="followup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailError("");
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "followup-email-error" : undefined}
            className={fieldClass}
            placeholder="you@example.com"
          />
          {emailError && (
            <p id="followup-email-error" role="alert" className="mt-2 text-sm text-rose-300">
              {emailError}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="followup-name" className="mb-1.5 block text-sm font-medium text-slate-200">
            Name <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input id="followup-name" autoComplete="name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="followup-business" className="mb-1.5 block text-sm font-medium text-slate-200">
            Business name <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input id="followup-business" autoComplete="organization" value={businessName} maxLength={150} onChange={(event) => setBusinessName(event.target.value)} className={fieldClass} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="followup-message" className="mb-1.5 block text-sm font-medium text-slate-200">
            Anything we should know? <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea id="followup-message" rows={3} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} className={fieldClass} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="followup-consent" className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-300">
            <input
              id="followup-consent"
              type="checkbox"
              checked={consent}
              onChange={(event) => {
                setConsent(event.target.checked);
                setConsentError("");
              }}
              aria-invalid={Boolean(consentError)}
              aria-describedby={consentError ? "followup-consent-error" : "followup-privacy"}
              className="mt-1.5 size-4 accent-violet-500"
            />
            <span>I agree that Rabeeb Codes Technologies may contact me about this website audit.</span>
          </label>
          {consentError && (
            <p id="followup-consent-error" role="alert" className="mt-2 text-sm text-rose-300">
              {consentError}
            </p>
          )}
          <p id="followup-privacy" className="mt-2 text-xs leading-5 text-slate-500">
            Privacy: we store your email and any optional details together with this audit, only so our team can follow
            up about it. They are never sent to the AI provider or the PageSpeed service.
          </p>
        </div>

        <div className="sm:col-span-2">
          {submitError && (
            <p role="alert" className="mb-3 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">
              {submitError}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200 disabled:cursor-wait disabled:opacity-70"
          >
            {submitting ? "Sending…" : submitError ? "Try again" : "Request a follow-up"}
          </button>
        </div>
      </form>
    </section>
  );
}
