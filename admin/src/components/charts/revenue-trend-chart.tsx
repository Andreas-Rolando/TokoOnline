"use client";

import { useId, useMemo, useRef, useState } from "react";
import { fmtIDR } from "@/lib/format";

export type RevenueTrendPoint = { date: string; revenueIdr: number };

const WIDTH = 720;
const HEIGHT = 220;
const PAD_LEFT = 56;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;

function compactIDR(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
  return String(Math.round(n));
}

// Round a max value up to a "clean" tick ceiling (nearest 1/2/5 * 10^n) — PRD dataviz
// convention: axis ticks round to clean numbers, not the raw data max.
function niceCeiling(max: number): number {
  if (max <= 0) return 100_000;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const normalized = max / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function formatDateLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function RevenueTrendChart({ data }: { data: RevenueTrendPoint[] }) {
  const gradientId = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const plotWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;

  const maxValue = useMemo(() => niceCeiling(Math.max(...data.map((d) => d.revenueIdr), 0)), [data]);
  const stepX = data.length > 1 ? plotWidth / (data.length - 1) : 0;

  const points = useMemo(
    () =>
      data.map((d, i) => ({
        x: PAD_LEFT + i * stepX,
        y: PAD_TOP + plotHeight - (maxValue === 0 ? 0 : (d.revenueIdr / maxValue) * plotHeight),
        ...d,
      })),
    [data, stepX, maxValue, plotHeight]
  );

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${points[points.length - 1]?.x.toFixed(1)},${PAD_TOP + plotHeight} L${points[0]?.x.toFixed(1)},${PAD_TOP + plotHeight} Z`;

  // 4 evenly-spaced horizontal gridlines + 5 sparse x-axis date ticks — never one per point.
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
    y: PAD_TOP + plotHeight - f * plotHeight,
    value: f * maxValue,
  }));
  const xTickEvery = Math.max(1, Math.ceil(data.length / 6));
  const xTicks = points.filter((_, i) => i % xTickEvery === 0 || i === points.length - 1);

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const lastPoint = points[points.length - 1];

  function handlePointerMove(e: React.PointerEvent<SVGRectElement>) {
    if (!svgRef.current || stepX === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const localX = (e.clientX - rect.left) * scaleX;
    const idx = Math.round((localX - PAD_LEFT) / stepX);
    setHoverIdx(Math.min(data.length - 1, Math.max(0, idx)));
  }

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full h-auto block"
        role="img"
        aria-label="Grafik tren omzet 30 hari terakhir"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent-700)" stopOpacity="0.1" />
            <stop offset="100%" stopColor="var(--color-accent-700)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((t) => (
          <g key={t.y}>
            <line x1={PAD_LEFT} y1={t.y} x2={WIDTH - PAD_RIGHT} y2={t.y} stroke="var(--color-divider)" strokeWidth={1} />
            <text x={PAD_LEFT - 8} y={t.y} textAnchor="end" dominantBaseline="middle" fontSize={10} fill="var(--color-muted)">
              {compactIDR(t.value)}
            </text>
          </g>
        ))}

        {xTicks.map((p) => (
          <text key={p.date} x={p.x} y={HEIGHT - 8} textAnchor="middle" fontSize={10} fill="var(--color-muted)">
            {formatDateLabel(p.date)}
          </text>
        ))}

        <path d={areaPath} fill={`url(#${gradientId})`} stroke="none" />
        <path d={linePath} fill="none" stroke="var(--color-accent-700)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {lastPoint && (
          <>
            <circle cx={lastPoint.x} cy={lastPoint.y} r={4} fill="var(--color-accent-700)" stroke="var(--color-bg)" strokeWidth={2} />
            <text
              x={Math.min(lastPoint.x, WIDTH - PAD_RIGHT - 60)}
              y={lastPoint.y - 10}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill="var(--color-text)"
            >
              {compactIDR(lastPoint.revenueIdr)}
            </text>
          </>
        )}

        {hovered && (
          <>
            <line x1={hovered.x} y1={PAD_TOP} x2={hovered.x} y2={PAD_TOP + plotHeight} stroke="var(--color-divider)" strokeWidth={1} />
            <circle cx={hovered.x} cy={hovered.y} r={4} fill="var(--color-accent-700)" stroke="var(--color-bg)" strokeWidth={2} />
          </>
        )}

        <rect
          x={PAD_LEFT}
          y={PAD_TOP}
          width={plotWidth}
          height={plotHeight}
          fill="transparent"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
        />
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute top-2 rounded-md border border-divider bg-surface px-2.5 py-1.5 text-xs shadow-md"
          style={{
            left: `${Math.min(85, Math.max(0, (hovered.x / WIDTH) * 100))}%`,
            transform: hovered.x / WIDTH > 0.8 ? "translateX(-100%)" : undefined,
          }}
        >
          <div className="text-muted">{formatDateLabel(hovered.date)}</div>
          <div className="font-semibold tabular-nums">{fmtIDR(hovered.revenueIdr)}</div>
        </div>
      )}
    </div>
  );
}
