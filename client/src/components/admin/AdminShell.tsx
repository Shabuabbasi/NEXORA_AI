"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { RequireAdmin, useAdminSession } from "@/components/admin/AdminSession";
import { secondaryButton } from "@/components/admin/ui";

export function AdminShell({
  children,
  backHref,
  backLabel,
}: {
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <RequireAdmin>
      <ShellFrame backHref={backHref} backLabel={backLabel}>
        {children}
      </ShellFrame>
    </RequireAdmin>
  );
}

function ShellFrame({
  children,
  backHref,
  backLabel,
}: {
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  const { user, signOut } = useAdminSession();

  return (
    <div className="min-h-screen bg-[#070a16]">
      <header className="border-b border-white/10 bg-[#0a0e1e]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Link
            href="/admin"
            className="rounded-md text-sm font-semibold tracking-[0.14em] text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
          >
            NEXORA<span className="text-cyan-300"> AI</span>
            <span className="ml-3 text-xs font-normal tracking-normal text-slate-400">Team workspace</span>
          </Link>
          <div className="flex items-center gap-4">
            <p className="hidden text-right text-xs text-slate-400 sm:block">
              <span className="block text-sm text-slate-200">{user?.name}</span>
              <span className="capitalize">{user?.role}</span>
            </p>
            <button type="button" onClick={signOut} className={secondaryButton}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main id="admin-main" className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        {backHref && (
          <Link
            href={backHref}
            className="mb-5 inline-flex rounded text-sm text-cyan-200 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
          >
            ← {backLabel ?? "Back"}
          </Link>
        )}
        {children}
      </main>
    </div>
  );
}
