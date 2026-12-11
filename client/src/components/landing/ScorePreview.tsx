import { ProvenanceTag } from "@/components/ui/ProvenanceTag";

/*
 * Explains the product's one rule: what is measured and what is AI-written are never mixed.
 * The two example rows are illustrative wording, not results.
 */
export function ScorePreview() {
  return (
    <section aria-labelledby="preview-title" className="border-t border-line bg-deep py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl items-start gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div className="max-w-lg">
          <h2 id="preview-title" className="text-3xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
            See the signals behind your site
          </h2>
          <p className="mt-4 text-base leading-6 text-ink-2">
            Bring the essentials together in one view. Every real result comes from an actual audit—never a guessed score.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <article className="rounded-xl border border-line bg-card p-5">
            <ProvenanceTag kind="measured" />
            <h3 className="mt-4 text-base font-medium text-ink">Read from Google PageSpeed</h3>
            <p className="mt-2 text-sm leading-5 text-ink-2">
              Category scores, core metrics and findings are stored exactly as Lighthouse returns them. When a value is unavailable, it is shown as unavailable, not as zero.
            </p>
          </article>
          <article className="rounded-xl border border-dashed border-line-strong bg-card p-5">
            <ProvenanceTag kind="ai" />
            <h3 className="mt-4 text-base font-medium text-ink">Written from those findings</h3>
            <p className="mt-2 text-sm leading-5 text-ink-2">
              Suggestions are grouped High, Medium and Low priority and only refer to findings in your audit. They are advice, not measurements.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
