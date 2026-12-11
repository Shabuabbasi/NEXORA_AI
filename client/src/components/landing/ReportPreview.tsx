import { ProvenanceTag } from "@/components/ui/ProvenanceTag";
import { ScoreDial } from "@/components/ui/ScoreDial";

/*
 * Decorative example of what an audit looks like. The figures are a real measured result:
 * an audit of wikipedia.org (mobile) run through this app on 11 Dec 2026. It is labelled as an
 * example and never presented as the visitor's own result.
 */
const scores = [
  { label: "Performance", score: 100 },
  { label: "Accessibility", score: 93 },
  { label: "Best practices", score: 100 },
  { label: "SEO", score: 92 },
];

const findings = [
  { title: "Links do not have descriptive text", area: "SEO" },
  { title: "Form elements do not have associated labels", area: "Accessibility" },
  { title: "Use efficient cache lifetimes", area: "Performance" },
];

export function ReportPreview() {
  return (
    <figure aria-label="Example audit report" className="relative mx-auto w-full max-w-[520px]">
      <div className="overflow-hidden rounded-2xl border border-line-strong bg-card shadow-[0_24px_64px_rgb(0_0_0/0.45)]">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">wikipedia.org</p>
            <p className="font-mono text-xs text-ink-3">Mobile · 11 Dec 2026</p>
          </div>
          <ProvenanceTag kind="measured" />
        </div>

        <ul className="grid grid-cols-4 gap-2 px-4 py-6">
          {scores.map((item) => (
            <li key={item.label} className="flex flex-col items-center gap-2.5">
              <ScoreDial score={item.score} size={64} label={item.label} />
              <span className="text-center text-xs leading-4 text-ink-2">{item.label}</span>
            </li>
          ))}
        </ul>

        <div className="border-t border-line">
          <p className="px-5 pb-1 pt-4 text-xs text-ink-3">Top findings</p>
          <ul className="px-2 pb-2">
            {findings.map((finding) => (
              <li key={finding.title} className="flex items-baseline justify-between gap-4 rounded-lg px-3 py-2.5">
                <span className="text-sm text-ink">{finding.title}</span>
                <span className="shrink-0 font-mono text-xs text-ink-3">{finding.area}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-ink-3">
        Example report from a real audit. Your results will differ.
      </figcaption>
    </figure>
  );
}
