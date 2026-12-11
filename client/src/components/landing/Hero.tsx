import { AuditForm } from "./AuditForm";

export function Hero() {
  return (
    <section id="top" className="relative isolate overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-48 top-0 size-[34rem] rounded-full bg-violet-600/[0.13] blur-[120px]" />
        <div className="absolute -right-52 top-16 size-[38rem] rounded-full bg-cyan-500/[0.09] blur-[130px]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgba(167,180,210,0.12)_1px,transparent_1px)] bg-[size:32px_32px] opacity-20 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      </div>
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pb-28 lg:pt-24">
        <div className="max-w-2xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-3.5 py-2 text-xs font-medium text-violet-100">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-cyan-300 opacity-50" />
              <span className="relative inline-flex size-2 rounded-full bg-cyan-300" />
            </span>
            Website intelligence, made actionable
          </div>
          <h1 className="max-w-[13ch] text-5xl leading-[1.04] font-semibold tracking-[-0.055em] text-white sm:text-6xl lg:text-[4.35rem]">
            Your website has{" "}
            <span className="bg-gradient-to-r from-violet-300 via-indigo-200 to-cyan-200 bg-clip-text text-transparent">
              room to grow.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
            See what is helping your site—and what is holding it back. Get clear website insights designed to turn performance data into your next smart move.
          </p>
          <div className="mt-9">
            <AuditForm />
          </div>
          <p className="mt-5 flex items-center gap-2 text-xs leading-5 text-slate-500">
            <svg aria-hidden="true" className="size-4 shrink-0 text-cyan-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M12 3 19 6v5c0 4.8-2.9 8.1-7 10-4.1-1.9-7-5.2-7-10V6l7-3Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            Public websites only. API credentials stay server-side.
          </p>
        </div>

        <div aria-hidden="true" className="relative mx-auto hidden aspect-square w-full max-w-[500px] items-center justify-center lg:flex">
          <div className="absolute inset-[8%] rounded-full border border-violet-300/10" />
          <div className="absolute inset-[18%] rounded-full border border-cyan-200/10" />
          <div className="absolute inset-[28%] rounded-full border border-dashed border-white/10" />
          <div className="absolute inset-[8%] rounded-full bg-gradient-to-br from-violet-600/10 via-transparent to-cyan-500/10 blur-2xl" />
          <div className="relative grid size-48 place-items-center rounded-[2.5rem] border border-white/10 bg-[#10172b]/80 shadow-[0_0_100px_-34px_rgba(123,97,255,0.6)] backdrop-blur-xl">
            <svg viewBox="0 0 120 120" className="size-28" fill="none">
              <defs>
                <linearGradient id="hero-mark" x1="17" y1="16" x2="103" y2="106">
                  <stop stopColor="#a78bfa" />
                  <stop offset="1" stopColor="#67e8f9" />
                </linearGradient>
              </defs>
              <path d="M60 8 105 34v52l-45 26L15 86V34L60 8Z" stroke="url(#hero-mark)" strokeOpacity=".45" strokeWidth="1.5" />
              <path d="M39 79V41l42 38V41" stroke="url(#hero-mark)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6" />
            </svg>
          </div>
          <div className="absolute right-0 top-[19%] rounded-2xl border border-white/10 bg-[#11182c]/90 px-4 py-3 shadow-xl backdrop-blur">
            <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500">Insights</p>
            <p className="mt-1 text-sm font-medium text-slate-100">Made for momentum</p>
          </div>
          <div className="absolute bottom-[18%] left-0 rounded-2xl border border-white/10 bg-[#11182c]/90 px-4 py-3 shadow-xl backdrop-blur">
            <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500">A clearer next step</p>
            <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-100">
              <span className="size-2 rounded-full bg-cyan-300" />
              Designed for measured insights
            </p>
          </div>
          <span className="absolute left-[18%] top-[25%] size-2 rounded-full bg-violet-300 shadow-[0_0_20px_5px_rgba(167,139,250,0.55)]" />
          <span className="absolute bottom-[25%] right-[17%] size-2 rounded-full bg-cyan-200 shadow-[0_0_20px_5px_rgba(103,232,249,0.45)]" />
        </div>
      </div>
    </section>
  );
}
