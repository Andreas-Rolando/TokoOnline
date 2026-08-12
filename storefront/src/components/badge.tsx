import type { BadgeLabel } from "@/lib/types";
import { cn } from "./ui";

const STYLES: Record<BadgeLabel, string> = {
  Sale: "bg-accent-100 text-accent-800",
  "Pre-Order": "bg-bg text-accent border border-accent",
  New: "bg-neutral-100 text-text border border-divider",
};

export function Badge({ label, className }: { label: BadgeLabel; className?: string }) {
  return (
    <span
      className={cn(
        "absolute top-2.5 left-2.5 text-[10px] tracking-wide uppercase px-2.5 py-[3px] rounded-sm",
        STYLES[label],
        className
      )}
    >
      {label}
    </span>
  );
}
