import { Brand } from "./Brand";

const footerLinks = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#why-nexora", label: "Why NEXORA" },
  { href: "#audit-form", label: "Analyze website" },
  { href: "/admin", label: "Team login" },
];

const linkClass = "rounded text-sm text-ink-2 transition-colors hover:text-ink";

export function Footer() {
  return (
    <footer className="border-t border-line bg-deep">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-12 sm:px-8 md:flex-row md:items-start md:justify-between">
        <div>
          <Brand />
          <p className="mt-4 max-w-sm text-sm leading-5 text-ink-2">
            Website intelligence to help you understand what to improve and where to grow.
          </p>
          <p className="mt-3 text-sm text-ink-3">A Rabeeb Codes Technologies product</p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-3">
          {footerLinks.map((link) => (
            <a key={link.href} href={link.href} className={linkClass}>
              {link.label}
            </a>
          ))}
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-ink-3 sm:px-8">© 2026 NEXORA AI. All rights reserved.</p>
      </div>
    </footer>
  );
}
