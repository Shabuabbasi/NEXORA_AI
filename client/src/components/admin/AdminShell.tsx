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
    <div className="min-h-screen bg-page">
      <header className="border-b border-line bg-deep">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-5 sm:px-8">
          <Link href="/admin" className="inline-flex items-baseline gap-3 rounded-md">
            <span className="text-base font-medium tracking-[0.04em] text-ink">
              NEXORA <span className="text-ink-2">AI</span>
            </span>
            <span className="text-sm text-ink-3">Team workspace</span>
          </Link>
          <div className="flex items-center gap-4">
            <p className="hidden text-right sm:block">
              <span className="block text-sm leading-4 text-ink">{user?.name}</span>
              <span className="font-mono text-xs capitalize text-ink-3">{user?.role}</span>
            </p>
            <button type="button" onClick={signOut} className={secondaryButton}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main id="admin-main" className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8">
        {backHref && (
          <Link
            href={backHref}
            className="mb-6 inline-flex items-center gap-1.5 rounded text-sm text-ink-2 transition-colors hover:text-ink"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="m15 6-6 6 6 6" />
            </svg>
            {backLabel ?? "Back"}
          </Link>
        )}
        {children}
      </main>
    </div>
  );
}
