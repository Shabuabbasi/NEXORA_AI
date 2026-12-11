import { Icon, type LandingIconName } from "./Icon";

const trustPoints: { title: string; detail: string; icon: LandingIconName }[] = [
  {
    title: "Google PageSpeed Insights",
    detail: "The audit engine is built around Google’s PageSpeed Insights data.",
    icon: "globe",
  },
  {
    title: "Findings first",
    detail: "AI suggestions are grounded in actual audit findings and kept separate from measured scores.",
    icon: "target",
  },
  {
    title: "Public websites only",
    detail: "Local addresses, private IPs, and internal hosts are rejected by the audit API.",
    icon: "shield",
  },
  {
    title: "Keys stay server-side",
    detail: "Provider credentials are not sent to or exposed in the browser.",
    icon: "lock",
  },
];

export function Trust() {
  return (
    <section id="why-nexora" aria-labelledby="trust-title" className="border-t border-line py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div>
          <h2 id="trust-title" className="text-3xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
            Useful insight starts with honest data
          </h2>
          <p className="mt-4 text-base leading-6 text-ink-2">
            NEXORA AI is being built to make website findings easier to understand—without dressing up estimates as facts.
          </p>
          <p className="mt-6 border-l border-line-strong pl-4 text-sm leading-5 text-ink-2">
            When you request AI suggestions, audit findings are sent to Google&apos;s Gemini API. Contact details are not included.
          </p>
        </div>
        <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
          {trustPoints.map((point) => (
            <li key={point.title} className="flex gap-4">
              <Icon name={point.icon} className="mt-0.5 size-[18px] shrink-0 text-ink-2" />
              <div>
                <h3 className="text-sm font-medium text-ink">{point.title}</h3>
                <p className="mt-1.5 text-sm leading-5 text-ink-2">{point.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
