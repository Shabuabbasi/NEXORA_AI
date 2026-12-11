"use client";

import { useState } from "react";
import { Brand } from "./Brand";

const links = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#why-nexora", label: "Why NEXORA" },
];

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-page/90 backdrop-blur-sm">
      <nav aria-label="Main navigation" className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Brand />
        <div
          id="primary-navigation"
          className={`${menuOpen ? "flex" : "hidden"} absolute inset-x-0 top-16 flex-col gap-1 border-b border-line bg-page p-5 md:static md:flex md:flex-row md:items-center md:gap-8 md:border-0 md:bg-transparent md:p-0`}
        >
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="rounded-md px-2 py-2.5 text-sm text-ink-2 transition-colors hover:text-ink md:px-0 md:py-2"
            >
              {link.label}
            </a>
          ))}
          <a
            href="#audit-form"
            onClick={() => setMenuOpen(false)}
            className="mt-2 inline-flex min-h-9 items-center justify-center rounded-lg bg-ink px-4 text-sm font-medium text-page transition-colors hover:bg-white md:ml-2 md:mt-0"
          >
            Analyze website
          </a>
        </div>
        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-lg border border-line-strong text-ink transition-colors hover:bg-raised md:hidden"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-controls="primary-navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
        </button>
      </nav>
    </header>
  );
}
