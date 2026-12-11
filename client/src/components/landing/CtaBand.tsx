export function CtaBand() {
  return (
    <section aria-labelledby="cta-title" className="border-t border-line bg-deep py-20 sm:py-24">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-5 sm:px-8 md:flex-row md:items-center">
        <div className="max-w-2xl">
          <h2 id="cta-title" className="text-3xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
            Ready to see your website more clearly?
          </h2>
          <p className="mt-4 text-base leading-6 text-ink-2">
            Start with a public URL, review measured PageSpeed findings, and request AI suggestions grounded in those results.
          </p>
        </div>
        <a
          href="#audit-form"
          className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-ink px-5 text-[15px] font-medium text-page transition-colors hover:bg-white"
        >
          Analyze website
        </a>
      </div>
    </section>
  );
}
