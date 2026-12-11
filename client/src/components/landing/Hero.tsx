import { AuditForm } from "./AuditForm";
import { ReportPreview } from "./ReportPreview";

export function Hero() {
  return (
    <section id="top" className="relative">
      <div className="mx-auto grid max-w-7xl items-start gap-12 px-5 pb-20 pt-12 sm:px-8 sm:pb-24 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-20 lg:pb-28 lg:pt-20">
        <div className="rise-in max-w-xl">
          <h1 className="text-balance text-4xl font-medium leading-[1.08] tracking-[-0.02em] text-ink sm:text-5xl lg:text-[56px] lg:tracking-[-0.03em]">
            Know what to fix on your website, and why
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-7 text-ink-2">
            Run a Google PageSpeed audit on any public URL. You get measured scores, a ranked list of findings, AI suggestions grounded in them, and a PDF you can share.
          </p>
          <div className="mt-10">
            <AuditForm />
          </div>
        </div>

        <div className="rise-in rise-in-delay lg:sticky lg:top-24 lg:pt-4">
          <ReportPreview />
        </div>
      </div>
    </section>
  );
}
