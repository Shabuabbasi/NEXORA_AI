import { Icon, type LandingIconName } from "./Icon";

const features: {
  title: string;
  description: string;
  icon: LandingIconName;
  label: string;
  planned?: boolean;
}[] = [
  {
    title: "Performance Analysis",
    description: "Understand loading experience through measured Lighthouse performance signals.",
    icon: "speed",
    label: "PageSpeed",
  },
  {
    title: "SEO Analysis",
    description: "Review the technical SEO checks included in your Google PageSpeed audit.",
    icon: "search",
    label: "PageSpeed",
  },
  {
    title: "Accessibility Checks",
    description: "Surface accessibility findings and make usability improvements easier to prioritize.",
    icon: "accessibility",
    label: "PageSpeed",
  },
  {
    title: "Best Practices",
    description: "See Lighthouse best-practice checks alongside your other measured results.",
    icon: "shield",
    label: "PageSpeed",
  },
  {
    title: "AI Recommendations",
    description: "Get suggestions grounded in actual audit findings, not generic guesses.",
    icon: "sparkles",
    label: "Available",
  },
  {
    title: "PDF Reports",
    description: "Download a shareable report with measured audit results, key findings, and generated AI suggestions.",
    icon: "file",
    label: "Available",
  },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold tracking-[0.2em] text-cyan-200 uppercase">What you can learn</span>
          <h2 id="features-title" className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            The foundations of a better web experience.
          </h2>
          <p className="mt-5 text-base leading-7 text-slate-400">
            Start with measured website signals. Build toward clearer, more confident growth decisions.
          </p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.title} className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6 transition duration-300 hover:-translate-y-1 hover:border-violet-300/25 hover:bg-white/[0.045]">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-12 place-items-center rounded-2xl border border-violet-300/15 bg-gradient-to-br from-violet-400/15 to-cyan-300/[0.06] text-violet-200 transition group-hover:text-cyan-200">
                  <Icon name={feature.icon} className="size-5" />
                </span>
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-medium ${feature.planned ? "border-amber-300/20 bg-amber-300/[0.06] text-amber-200" : "border-cyan-300/15 bg-cyan-300/[0.05] text-cyan-200"}`}>
                  {feature.label}
                </span>
              </div>
              <h3 className="mt-6 text-lg font-semibold text-white">{feature.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">{feature.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
