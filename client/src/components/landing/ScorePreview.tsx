const categories = ["Performance", "SEO", "Accessibility", "Best Practices"];

export function ScorePreview() {
  return (
    <section aria-labelledby="preview-title" className="border-y border-white/[0.06] bg-[#0a0e1d] py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="max-w-lg">
          <span className="text-xs font-semibold tracking-[0.2em] text-cyan-200 uppercase">A clearer picture</span>
          <h2 id="preview-title" className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            See the signals behind your site.
          </h2>
          <p className="mt-5 text-base leading-7 text-slate-400">
            Bring the essentials together in one view. Every real result comes from an actual audit—never a guessed score.
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0e1426] p-5 shadow-[0_28px_90px_-45px_rgba(79,70,229,0.45)] sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
            <div>
              <h3 className="text-sm font-semibold text-white">Website health snapshot</h3>
              <p className="mt-1 text-xs text-slate-500">A preview of the audit overview</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/[0.08] px-3 py-1.5 text-[11px] font-medium text-violet-200">
              <span className="size-1.5 rounded-full bg-violet-300" />
              Sample preview · not live results
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-5 sm:grid-cols-4 sm:gap-4">
            {categories.map((category, index) => (
              <div key={category} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3 py-5 text-center sm:px-2">
                <div className="relative mx-auto grid size-[78px] place-items-center">
                  <svg aria-hidden="true" viewBox="0 0 80 80" className="absolute inset-0 size-full -rotate-90">
                    <circle cx="40" cy="40" r="33" fill="none" stroke="rgba(148,163,184,.16)" strokeWidth="5" />
                    <circle
                      cx="40"
                      cy="40"
                      r="33"
                      fill="none"
                      stroke={index % 2 === 0 ? "#a78bfa" : "#67e8f9"}
                      strokeDasharray="22 208"
                      strokeLinecap="round"
                      strokeWidth="5"
                    />
                  </svg>
                  <span className="text-2xl font-medium text-slate-400" aria-label="No score available">—</span>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-300">{category}</p>
                <p className="mt-1 text-[10px] text-slate-600">No audit data</p>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-xl bg-[#090e1c] px-4 py-3 text-xs leading-5 text-slate-500">
            <span aria-hidden="true" className="mt-0.5 text-cyan-300">ⓘ</span>
            This decorative example contains no measured scores. Unavailable data is shown as a dash, not zero.
          </div>
        </div>
      </div>
    </section>
  );
}
