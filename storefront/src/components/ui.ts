// Shared button class strings for the Classical design system: outlined buttons,
// never solid-filled — except the single dark CTA reserved for the primary
// conversion action (add to cart / place order / submit).
const base =
  "inline-flex items-center justify-center gap-1.5 cursor-pointer select-none font-heading font-semibold text-sm leading-tight rounded-md border transition-colors disabled:opacity-45 disabled:cursor-not-allowed";

export const btnPrimary = `${base} px-5 py-2.5 text-accent border-accent bg-transparent hover:bg-accent/12 active:bg-accent/22`;
export const btnSecondary = `${base} px-5 py-2.5 text-text border-divider bg-transparent hover:bg-text/[0.06] active:bg-text/[0.12]`;
export const btnDark = `${base} px-5 py-3 w-full text-neutral-100 bg-text border-text hover:bg-neutral-800 disabled:bg-text/[0.08] disabled:border-divider disabled:text-text/40`;
export const btnGhost = `${base} px-1 py-0 text-accent border-transparent hover:bg-accent/10 active:bg-accent/18`;
export const btnIcon =
  "relative w-[38px] h-[38px] p-0 inline-flex items-center justify-center rounded-md border border-transparent text-text hover:bg-text/[0.06] cursor-pointer";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
