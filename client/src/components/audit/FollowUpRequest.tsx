"use client";

import { useState, type FormEvent } from "react";
import { useAuditState } from "@/components/audit/AuditContext";
import { inputClass, labelClass, primaryButton } from "@/components/ui/styles";
import { submitFollowUpRequest } from "@/lib/leadApi";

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
      <section aria-labelledby="follow-up-title" className="mt-6 rounded-2xl border border-good/30 bg-card p-6 sm:p-8">
        <h2 id="follow-up-title" className="text-xl font-medium text-ink">
          Thanks, your request is in
        </h2>
        <p role="status" className="mt-2 text-sm leading-5 text-ink-2">
          The Rabeeb Codes Technologies team will review your audit and contact you at {email.trim()}.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="follow-up-title" className="mt-6 rounded-2xl border border-line-strong bg-card p-5 sm:p-8">
      <h2 id="follow-up-title" className="text-xl font-medium text-ink">
        Want help acting on these results?
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-5 text-ink-2">
        Request a follow-up and the Rabeeb Codes Technologies team will review this audit and get back to you with
        practical next steps.
      </p>

      <form noValidate onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="followup-email" className={labelClass}>
            Email <span aria-hidden="true" className="text-ink-3">*</span>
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
            className={`${inputClass} ${emailError ? "border-bad focus:border-bad" : ""}`}
            placeholder="you@example.com"
          />
          {emailError && (
            <p id="followup-email-error" role="alert" className="mt-2 text-sm text-bad">
              {emailError}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="followup-name" className={labelClass}>
            Name <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <input id="followup-name" autoComplete="name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="followup-business" className={labelClass}>
            Business name <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <input id="followup-business" autoComplete="organization" value={businessName} maxLength={150} onChange={(event) => setBusinessName(event.target.value)} className={inputClass} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="followup-message" className={labelClass}>
            Anything we should know? <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <textarea id="followup-message" rows={3} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} className={inputClass} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="followup-consent" className="flex cursor-pointer items-start gap-3 text-sm leading-5 text-ink-2">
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
              className="mt-0.5 size-4 accent-accent-fill"
            />
            <span>I agree that Rabeeb Codes Technologies may contact me about this website audit.</span>
          </label>
          {consentError && (
            <p id="followup-consent-error" role="alert" className="mt-2 text-sm text-bad">
              {consentError}
            </p>
          )}
          <p id="followup-privacy" className="mt-2 text-xs leading-5 text-ink-3">
            Privacy: we store your email and any optional details together with this audit, only so our team can follow
            up about it. They are never sent to the AI provider or the PageSpeed service.
          </p>
        </div>

        <div className="sm:col-span-2">
          {submitError && (
            <p role="alert" className="mb-3 rounded-lg border border-bad/30 px-4 py-3 text-sm text-bad">
              {submitError}
            </p>
          )}
          <button type="submit" disabled={submitting} className={`${primaryButton} disabled:cursor-wait`}>
            {submitting ? "Sending…" : submitError ? "Try again" : "Request a follow-up"}
          </button>
        </div>
      </form>
    </section>
  );
}
