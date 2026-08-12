"use client";

import { useMemo, useState } from "react";

export type BarDatum = { key: string; label: string; value: number };

const BAR_HEIGHT = 16; // ≤24px per dataviz mark spec

export function HorizontalBarChart({
  data,
  formatValue = (n: number) => n.toLocaleString("id-ID"),
  emptyLabel = "Belum ada data.",
}: {
  data: BarDatum[];
  formatValue?: (n: number) => string;
  emptyLabel?: string;
}) {
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const sorted = useMemo(() => [...data].sort((a, b) => b.value - a.value), [data]);
  const max = Math.max(...sorted.map((d) => d.value), 1);

  if (sorted.length === 0) {
    return <div className="text-sm text-muted">{emptyLabel}</div>;
  }

  return (
    <div className="flex flex-col gap-2.5">
      {sorted.map((d) => {
        const widthPct = Math.max(2, (d.value / max) * 100);
        const hovered = hoverKey === d.key;
        return (
          <div
            key={d.key}
            className="grid items-center gap-2.5"
            style={{ gridTemplateColumns: "104px 1fr auto" }}
            onPointerEnter={() => setHoverKey(d.key)}
            onPointerLeave={() => setHoverKey((k) => (k === d.key ? null : k))}
            title={`${d.label}: ${formatValue(d.value)}`}
          >
            <span className="text-xs text-muted truncate" title={d.label}>
              {d.label}
            </span>
            <div className="rounded-sm bg-neutral-200/60 overflow-hidden" style={{ height: BAR_HEIGHT }}>
              <div
                className="rounded-sm transition-[width,opacity]"
                style={{
                  width: `${widthPct}%`,
                  height: BAR_HEIGHT,
                  background: "var(--color-accent-700)",
                  opacity: hovered ? 0.85 : 1,
                  borderTopRightRadius: 4,
                  borderBottomRightRadius: 4,
                }}
              />
            </div>
            <span className="text-xs font-semibold tabular-nums text-right">{formatValue(d.value)}</span>
          </div>
        );
      })}
    </div>
  );
}
