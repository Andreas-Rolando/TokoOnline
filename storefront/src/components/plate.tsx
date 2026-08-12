import { stripeBg } from "@/lib/colors";
import { cn } from "./ui";

type PlateProps = {
  colorName?: string;
  aspect?: string;
  borderWidth?: number;
  caption?: string;
  className?: string;
  children?: React.ReactNode;
};

// Placeholder product photography — a matted, sepia-graded striped plate with a
// monospace caption naming the real photo that belongs there. Swap for real
// photography (per PRD §17.3: 1:1, min 1200x1200, WebP/AVIF, alt required)
// while keeping the .plate matted treatment.
export function Plate({
  colorName = "Default",
  aspect = "1/1",
  borderWidth = 4,
  caption,
  className,
  children,
}: PlateProps) {
  return (
    <div
      className={cn("plate relative flex items-center justify-center", className)}
      style={{
        aspectRatio: aspect,
        borderWidth,
        background: stripeBg(colorName),
      }}
    >
      {caption && (
        <span className="font-mono text-[11px] bg-bg px-2.5 py-1 border border-divider text-center">
          {caption}
        </span>
      )}
      {children}
    </div>
  );
}
