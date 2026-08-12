import { cn } from "./ui";

export function ImageSlot({
  label = "Foto",
  aspect = "1/1",
  className,
}: {
  label?: string;
  aspect?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-center border border-dashed border-divider rounded-md bg-neutral-100 text-muted text-[11px] text-center px-1",
        className
      )}
      style={{ aspectRatio: aspect }}
    >
      {label}
    </div>
  );
}
