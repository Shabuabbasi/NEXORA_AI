/**
 * Shared class strings so every form control, button and panel in the public site and the admin
 * workspace is built from the same few decisions. All sizes sit on the 4px grid.
 */

export const inputClass =
  "w-full rounded-lg border border-line-strong bg-deep px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-3 hover:border-ink-3/60 focus:border-accent disabled:opacity-60";

export const labelClass = "mb-1.5 block text-sm font-medium text-ink";

const buttonBase =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

export const primaryButton = `${buttonBase} bg-ink text-page shadow-[inset_0_1px_0_rgb(255_255_255/0.6)] hover:bg-white`;

export const secondaryButton = `${buttonBase} border border-line-strong bg-raised text-ink hover:border-ink-3/60 hover:bg-raised/70`;

export const dangerButton = `${buttonBase} border border-bad/30 bg-transparent text-bad hover:bg-bad/10`;

export const primaryButtonLarge = `${primaryButton} min-h-12 px-5 text-[15px]`;

/** Small mono label used for provenance tags and meta. Sentence case, no tracking. */
export const metaText = "font-mono text-xs text-ink-3";

export const card = "rounded-xl border border-line bg-card";
