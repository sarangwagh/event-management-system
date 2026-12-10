import { TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { RegistrationTrendPoint } from "@/types/events";

type RangeOption = 7 | 14 | 30;

function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatFullDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function buildNiceTicks(maxCount: number): { topTick: number; ticks: number[] } {
  if (maxCount <= 4) {
    return { topTick: 4, ticks: [0, 1, 2, 3, 4] };
  }
  const step = Math.ceil(maxCount / 4);
  const topTick = step * 4;
  return {
    topTick,
    ticks: [0, step, step * 2, step * 3, topTick],
  };
}

export function RegistrationsChart({ data }: { data: RegistrationTrendPoint[] }) {
  const [range, setRange] = useState<RangeOption>(14);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    if (!data.length) return [];
    return data.slice(-range);
  }, [data, range]);

  const metrics = useMemo(() => {
    const total = series.reduce((sum, p) => sum + p.count, 0);
    const maxVal = series.reduce((m, p) => Math.max(m, p.count), 0);
    const peakPoint = series.find((p) => p.count === maxVal) ?? null;
    const avg = series.length ? (total / series.length).toFixed(1) : "0.0";
    return { total, maxVal, peakPoint, avg };
  }, [series]);

  // SVG chart coordinate box
  const width = 720;
  const height = 228;
  const padLeft = 38;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const { topTick, ticks } = buildNiceTicks(metrics.maxVal);

  const coords = useMemo(() => {
    if (!series.length) return [];
    const denom = Math.max(1, series.length - 1);
    return series.map((pt, idx) => {
      const x =
        series.length === 1
          ? padLeft + plotWidth / 2
          : padLeft + (idx / denom) * plotWidth;
      const y = padTop + plotHeight - (pt.count / topTick) * plotHeight;
      return { x, y, ...pt };
    });
  }, [series, plotWidth, plotHeight, topTick]);

  const linePath = useMemo(() => {
    if (!coords.length) return "";
    return coords.map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ");
  }, [coords]);

  const areaPath = useMemo(() => {
    if (!coords.length) return "";
    const baselineY = padTop + plotHeight;
    const first = coords[0];
    const last = coords[coords.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;
  }, [coords, linePath, plotHeight]);

  const activePoint =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < coords.length
      ? coords[hoveredIdx]
      : null;

  // Choose evenly spaced X-axis labels so text never collides across 7/14/30-day ranges.
  const xLabelIndices = useMemo(() => {
    const count = coords.length;
    if (count === 0) return new Set<number>();
    if (count <= 7) return new Set(coords.map((_, i) => i));
    const step = count <= 14 ? 2 : 5;
    const set = new Set<number>();
    for (let i = 0; i < count; i += step) {
      set.add(i);
    }
    set.add(count - 1);
    return set;
  }, [coords]);

  const colWidth = coords.length > 1 ? plotWidth / (coords.length - 1) : plotWidth;

  return (
    <Card className="overflow-hidden border-slate-200/90 shadow-sm">
      <CardHeader className="flex flex-col gap-4 border-b border-slate-100 bg-slate-50/50 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <TrendingUp className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base font-semibold text-slate-900 sm:text-lg">
                Registrations Over Time
              </CardTitle>
              <CardDescription className="text-xs">
                Daily participant sign-ups across all your organization&apos;s events
              </CardDescription>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden items-center gap-4 text-xs sm:flex">
            <div className="text-right">
              <span className="block text-[11px] text-muted-foreground">Period Total</span>
              <span className="font-semibold tabular-nums text-slate-900">{metrics.total}</span>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div className="text-right">
              <span className="block text-[11px] text-muted-foreground">Daily Avg</span>
              <span className="font-semibold tabular-nums text-slate-900">{metrics.avg}</span>
            </div>
            {metrics.peakPoint && metrics.peakPoint.count > 0 && (
              <>
                <div className="h-6 w-px bg-slate-200" />
                <div className="text-right">
                  <span className="block text-[11px] text-muted-foreground">Peak Day</span>
                  <span className="font-semibold tabular-nums text-emerald-700">
                    {metrics.peakPoint.count} ({formatShortDate(metrics.peakPoint.date)})
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
            {([7, 14, 30] as RangeOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setRange(opt);
                  setHoveredIdx(null);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  range === opt
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt}D
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        {/* Compact mobile KPI strip */}
        <div className="mb-4 grid grid-cols-3 gap-2 rounded-lg border bg-slate-50/70 p-2.5 text-center text-xs sm:hidden">
          <div>
            <span className="block text-[10px] text-muted-foreground">Total</span>
            <span className="font-semibold tabular-nums text-slate-900">{metrics.total}</span>
          </div>
          <div>
            <span className="block text-[10px] text-muted-foreground">Avg / day</span>
            <span className="font-semibold tabular-nums text-slate-900">{metrics.avg}</span>
          </div>
          <div>
            <span className="block text-[10px] text-muted-foreground">Peak</span>
            <span className="font-semibold tabular-nums text-emerald-700">{metrics.maxVal}</span>
          </div>
        </div>

        <div className="relative w-full">
          {activePoint && (
            <div
              className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-lg border border-slate-200 bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-md"
              style={{
                left: `${Math.min(88, Math.max(12, (activePoint.x / width) * 100))}%`,
              }}
            >
              <div className="font-semibold tabular-nums">
                {activePoint.count} {activePoint.count === 1 ? "registration" : "registrations"}
              </div>
              <div className="text-[10px] text-slate-300">{formatFullDate(activePoint.date)}</div>
            </div>
          )}

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-52 w-full select-none sm:h-60"
            role="img"
            aria-label="Registrations over time line chart"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="regAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(221.2 83.2% 53.3%)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="hsl(221.2 83.2% 53.3%)" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines & Y ticks */}
            {ticks.map((tickVal) => {
              const y = padTop + plotHeight - (tickVal / topTick) * plotHeight;
              return (
                <g key={tickVal}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke={tickVal === 0 ? "#cbd5e1" : "#e2e8f0"}
                    strokeDasharray={tickVal === 0 ? undefined : "4 4"}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[11px] tabular-nums"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}

            {/* Area & Line */}
            {areaPath && <path d={areaPath} fill="url(#regAreaGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="hsl(221.2 83.2% 53.3%)"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Vertical hover crosshair */}
            {activePoint && (
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + plotHeight}
                stroke="#94a3b8"
                strokeDasharray="3 3"
                strokeWidth={1.25}
              />
            )}

            {/* Data nodes & X-axis labels */}
            {coords.map((pt, idx) => {
              const isHovered = hoveredIdx === idx;
              const showDot = isHovered || pt.count > 0 || coords.length <= 14;
              return (
                <g key={pt.date}>
                  {showDot && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 5.5 : pt.count > 0 ? 3.5 : 2.25}
                      fill={isHovered || pt.count > 0 ? "hsl(221.2 83.2% 53.3%)" : "#94a3b8"}
                      stroke="#ffffff"
                      strokeWidth={isHovered ? 2 : 1.5}
                    />
                  )}

                  {xLabelIndices.has(idx) && (
                    <text
                      x={pt.x}
                      y={height - 8}
                      textAnchor="middle"
                      className={`text-[10.5px] ${
                        isHovered ? "fill-slate-900 font-semibold" : "fill-slate-400"
                      }`}
                    >
                      {formatShortDate(pt.date)}
                    </text>
                  )}

                  {/* Full-height invisible hover column per day */}
                  <rect
                    x={pt.x - colWidth / 2}
                    y={padTop}
                    width={colWidth}
                    height={plotHeight}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {metrics.total === 0 && (
          <p className="mt-1 text-center text-xs text-muted-foreground">
            No registrations recorded in the last {range} days yet. Publish an event and share its
            page to see activity trends here.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
