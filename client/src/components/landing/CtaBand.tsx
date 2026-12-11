export function CtaBand() {
  return (
    <section aria-labelledby="cta-title" className="px-5 pb-20 sm:px-8 sm:pb-28">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#171534] via-[#131a36] to-[#0c2836] px-6 py-12 sm:px-12 sm:py-16">
        <div aria-hidden="true" className="absolute -right-10 -top-32 size-96 rounded-full bg-violet-500/20 blur-[100px]" />
        <div aria-hidden="true" className="absolute -bottom-48 left-1/3 size-80 rounded-full bg-cyan-400/10 blur-[100px]" />
        <div className="relative flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold tracking-[0.2em] text-cyan-200 uppercase">Your next insight starts here</span>
            <h2 id="cta-title" className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Ready to see your website more clearly?
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300">
              Start with a public URL, review measured PageSpeed findings, and request AI suggestions grounded in those results.
            </p>
          </div>
          <a
            href="#audit-form"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200"
          >
            Analyze Website
            <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </a>
        </div>
      </div>
    </section>
  );
}
