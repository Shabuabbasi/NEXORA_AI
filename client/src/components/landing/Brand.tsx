import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/#top" className="inline-flex items-center gap-2.5 rounded-md" aria-label="NEXORA AI home">
      <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7 shrink-0 text-ink" fill="none">
        <path d="M16 2.5 28 9.5v13L16 29.5 4 22.5v-13L16 2.5Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M11 21.5v-11l10 11v-11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!compact && (
        <span className="text-base font-medium tracking-[0.04em] text-ink">
          NEXORA <span className="text-ink-2">AI</span>
        </span>
      )}
    </Link>
  );
}
