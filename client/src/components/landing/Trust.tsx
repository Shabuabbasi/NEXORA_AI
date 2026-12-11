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
    <section id="why-nexora" aria-labelledby="trust-title" className="py-20 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-20">
        <div>
          <span className="text-xs font-semibold tracking-[0.2em] text-cyan-200 uppercase">Built on clarity</span>
          <h2 id="trust-title" className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Useful insight starts with honest data.
          </h2>
          <p className="mt-5 text-base leading-7 text-slate-400">
            NEXORA AI is being built to make website findings easier to understand—without dressing up estimates as facts.
          </p>
          <p className="mt-5 rounded-xl border border-violet-300/15 bg-violet-300/[0.05] p-4 text-sm leading-6 text-slate-300">
            When you request AI suggestions, audit findings are sent to Google&apos;s Gemini API. Contact details are not included.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {trustPoints.map((point) => (
            <li key={point.title} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cyan-300/[0.08] text-cyan-200">
                <Icon name={point.icon} className="size-5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">{point.title}</h3>
                <p className="mt-2 text-xs leading-5 text-slate-400">{point.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
