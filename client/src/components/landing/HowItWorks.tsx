const steps = [
  {
    number: "01",
    title: "Enter a public URL",
    description: "Start with the website you want to understand. No signup is required.",
    tag: "Start here",
  },
  {
    number: "02",
    title: "Run a real PageSpeed audit",
    description: "Google PageSpeed Insights measures the site across Lighthouse categories.",
    tag: "Measured data",
  },
  {
    number: "03",
    title: "Turn findings into next steps",
    description: "Request AI-generated suggestions grounded in the audit's actual findings.",
    tag: "Available",
  },
  {
    number: "04",
    title: "Share a clear report",
    description: "Download a branded PDF with measured results and, if generated, AI suggestions.",
    tag: "Available",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="border-y border-white/[0.06] bg-[#0a0e1d] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold tracking-[0.2em] text-cyan-200 uppercase">A simple path forward</span>
          <h2 id="how-title" className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            From URL to a clearer next move.
          </h2>
          <p className="mt-5 text-base leading-7 text-slate-400">
            A straightforward flow, with every measured result kept distinct from AI-generated guidance.
          </p>
        </div>
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.number} className="relative rounded-2xl border border-white/[0.08] bg-[#0e1426] p-5 sm:p-6">
              {index < steps.length - 1 && (
                <span aria-hidden="true" className="absolute right-[-1.2rem] top-10 z-10 hidden h-px w-8 bg-gradient-to-r from-violet-300/35 to-cyan-300/15 lg:block" />
              )}
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm text-cyan-200">{step.number}</span>
                <span className={`rounded-full px-2.5 py-1 text-[10px] ${step.tag === "Planned" ? "border border-amber-300/20 bg-amber-300/[0.06] text-amber-200" : step.tag === "Available" ? "border border-cyan-300/15 bg-cyan-300/[0.05] text-cyan-200" : "border border-white/10 text-slate-400"}`}>
                  {step.tag}
                </span>
              </div>
              <h3 className="mt-7 text-base font-semibold leading-6 text-white">{step.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
