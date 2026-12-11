const steps = [
  {
    number: "01",
    title: "Enter a public URL",
    description: "Start with the website you want to understand. No signup is required.",
  },
  {
    number: "02",
    title: "Run a real PageSpeed audit",
    description: "Google PageSpeed Insights measures the site across Lighthouse categories.",
  },
  {
    number: "03",
    title: "Turn findings into next steps",
    description: "Request AI-generated suggestions grounded in the audit's actual findings.",
  },
  {
    number: "04",
    title: "Share a clear report",
    description: "Download a branded PDF with measured results and, if generated, AI suggestions.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="border-t border-line bg-deep py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <h2 id="how-title" className="text-3xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
            From URL to a clearer next move
          </h2>
          <p className="mt-4 text-base leading-6 text-ink-2">
            A straightforward flow, with every measured result kept distinct from AI-generated guidance.
          </p>
        </div>
        <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <li key={step.number} className="border-t border-line-strong pt-5">
              <span className="font-mono text-sm text-accent">{step.number}</span>
              <h3 className="mt-4 text-base font-medium leading-6 text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-5 text-ink-2">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
