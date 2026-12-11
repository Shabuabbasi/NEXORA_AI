import { ProvenanceTag } from "@/components/ui/ProvenanceTag";
import { Icon, type LandingIconName } from "./Icon";

const features: {
  title: string;
  description: string;
  icon: LandingIconName;
  source?: "measured" | "ai";
}[] = [
  {
    title: "Performance analysis",
    description: "Understand loading experience through measured Lighthouse performance signals.",
    icon: "speed",
    source: "measured",
  },
  {
    title: "SEO analysis",
    description: "Review the technical SEO checks included in your Google PageSpeed audit.",
    icon: "search",
    source: "measured",
  },
  {
    title: "Accessibility checks",
    description: "Surface accessibility findings and make usability improvements easier to prioritize.",
    icon: "accessibility",
    source: "measured",
  },
  {
    title: "Best practices",
    description: "See Lighthouse best-practice checks alongside your other measured results.",
    icon: "shield",
    source: "measured",
  },
  {
    title: "AI recommendations",
    description: "Get suggestions grounded in actual audit findings, not generic guesses.",
    icon: "sparkles",
    source: "ai",
  },
  {
    title: "PDF reports",
    description: "Download a shareable report with measured audit results, key findings, and generated AI suggestions.",
    icon: "file",
  },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="border-t border-line py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <h2 id="features-title" className="text-3xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
            The foundations of a better web experience
          </h2>
          <p className="mt-4 text-base leading-6 text-ink-2">
            Start with measured website signals. Build toward clearer, more confident growth decisions.
          </p>
        </div>
        <ul className="mt-12 grid overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3 [&>li]:bg-page gap-px">
          {features.map((feature) => (
            <li key={feature.title} className="flex flex-col p-6">
              <Icon name={feature.icon} className="size-[18px] text-ink-2" />
              <h3 className="mt-5 text-base font-medium text-ink">{feature.title}</h3>
              <p className="mt-2 text-sm leading-5 text-ink-2">{feature.description}</p>
              <div className="mt-auto pt-5">
                {feature.source ? <ProvenanceTag kind={feature.source} /> : <span aria-hidden="true" className="block h-5" />}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
