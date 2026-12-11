import { Brand } from "./Brand";

const footerLinks = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#why-nexora", label: "Why NEXORA" },
  { href: "#audit-form", label: "Analyze Website" },
];

export function Footer() {
  return (
    <footer className="border-t border-white/[0.07] bg-[#060812]">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div>
          <Brand />
          <p className="mt-4 max-w-sm text-xs leading-5 text-slate-500">
            Website intelligence to help you understand what to improve and where to grow.
          </p>
          <p className="mt-3 text-xs font-medium text-slate-400">A Rabeeb Codes Technologies product</p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-3">
          {footerLinks.map((link) => (
            <a key={link.href} href={link.href} className="rounded text-xs text-slate-400 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300">
              {link.label}
            </a>
          ))}
          <a href="/admin" className="rounded text-xs text-slate-400 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300">
            Team login
          </a>
        </nav>
      </div>
      <div className="border-t border-white/[0.05]">
        <p className="mx-auto max-w-7xl px-5 py-5 text-[11px] text-slate-600 sm:px-8">
          © 2026 NEXORA AI. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
