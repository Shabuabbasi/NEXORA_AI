"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAdminSession } from "@/components/admin/AdminSession";
import { ErrorNotice, inputClass, labelClass, primaryButton } from "@/components/admin/ui";

export function LoginForm() {
  const { status, signIn } = useAdminSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/admin");
  }, [status, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/admin");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-in failed. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="rise-in w-full max-w-sm rounded-2xl border border-line-strong bg-card p-8">
      <p className="text-base font-medium tracking-[0.04em] text-ink">
        NEXORA <span className="text-ink-2">AI</span>
      </p>
      <h1 className="mt-6 text-2xl font-medium tracking-[-0.01em] text-ink">Team sign in</h1>
      <p className="mt-1 text-sm text-ink-2">For Rabeeb Codes Technologies staff only</p>

      <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-4">
        <div>
          <label htmlFor="admin-email" className={labelClass}>
            Email
          </label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
            required
          />
        </div>
        <div>
          <label htmlFor="admin-password" className={labelClass}>
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
            required
          />
        </div>
        <ErrorNotice message={error} />
        <button type="submit" disabled={submitting} className={`${primaryButton} w-full`}>
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <Link href="/" className="mt-8 inline-flex items-center gap-1.5 rounded text-sm text-ink-2 transition-colors hover:text-ink">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="m15 6-6 6 6 6" />
        </svg>
        Back to NEXORA AI
      </Link>
    </div>
  );
}
