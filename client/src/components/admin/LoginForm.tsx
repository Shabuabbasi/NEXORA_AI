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
    <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0e1426] p-7">
      <p className="text-sm font-semibold tracking-[0.14em] text-white">
        NEXORA<span className="text-cyan-300"> AI</span>
      </p>
      <h1 className="mt-4 text-xl font-semibold text-white">Team sign in</h1>
      <p className="mt-1 text-sm text-slate-400">For Rabeeb Codes Technologies staff only.</p>

      <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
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

      <Link
        href="/"
        className="mt-6 inline-block rounded text-sm text-slate-400 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
      >
        ← Back to NEXORA AI
      </Link>
    </div>
  );
}
