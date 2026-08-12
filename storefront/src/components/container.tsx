import { cn } from "./ui";

export function Container({
  className,
  children,
  maxWidth = 1280,
  style,
}: {
  className?: string;
  children: React.ReactNode;
  maxWidth?: number;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={cn("mx-auto w-full px-[18px]", className)}
      style={{ maxWidth, ...style }}
    >
      {children}
    </div>
  );
}
