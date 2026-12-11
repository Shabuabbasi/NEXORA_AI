/**
 * The product's signature detail: every result says where it came from.
 * "Measured" is solid (a reading from Google PageSpeed). "AI suggestion" is dashed (a written opinion).
 */
export function ProvenanceTag({ kind, className = "" }: { kind: "measured" | "ai"; className?: string }) {
  if (kind === "measured") {
    return (
      <span className={`inline-flex items-center gap-1.5 font-mono text-xs text-ink-2 ${className}`}>
        <span aria-hidden="true" className="size-1.5 rounded-full bg-ink-2" />
        Measured
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border border-dashed border-accent/50 px-1.5 py-px font-mono text-xs text-accent ${className}`}
    >
      AI suggestion
    </span>
  );
}
