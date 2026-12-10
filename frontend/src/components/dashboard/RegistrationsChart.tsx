import { BarChart2, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { RegistrationTrendPoint } from "@/types/events";

type RangeOption = 7 | 14 | 30;
type ChartMode = "area" | "bar";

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

/** Build a smooth monotone-like cubic SVG path through data points without overshooting below baseline. */
function buildSmoothAreaPaths(
  coords: Array<{ x: number; y: number }>,
  baselineY: number,
  padTop: number
): { linePath: string; areaPath: string } {
  if (!coords.length) return { linePath: "", areaPath: "" };
  if (coords.length === 1) {
    const p = coords[0];
    return {
      linePath: `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      areaPath: `M ${p.x.toFixed(1)} ${baselineY} L ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${p.x.toFixed(1)} ${baselineY} Z`,
    };
  }

  let line = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(baselineY, Math.max(padTop, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(baselineY, Math.max(padTop, p2.y - (p3.y - p1.y) / 6));

    line += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const first = coords[0];
  const last = coords[coords.length - 1];
  const area = `${line} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;
  return { linePath: line, areaPath: area };
}

export function RegistrationsChart({ data }: { data: RegistrationTrendPoint[] }) {
  const [range, setRange] = useState<RangeOption>(14);
  const [mode, setMode] = useState<ChartMode>("area");
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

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

  const width = 760;
  const height = 248;
  const padLeft = 42;
  const padRight = 20;
  const padTop = 22;
  const padBottom = 34;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const baselineY = padTop + plotHeight;

  const { topTick, ticks } = buildNiceTicks(metrics.maxVal);

  const coords = useMemo(() => {
    if (!series.length) return [];
    if (mode === "bar") {
      const slot = plotWidth / series.length;
      return series.map((pt, idx) => {
        const x = padLeft + slot * idx + slot / 2;
        const y = padTop + plotHeight - (pt.count / topTick) * plotHeight;
        return { x, y, ...pt };
      });
    }
    const denom = Math.max(1, series.length - 1);
    return series.map((pt, idx) => {
      const x =
        series.length === 1
          ? padLeft + plotWidth / 2
          : padLeft + (idx / denom) * plotWidth;
      const y = padTop + plotHeight - (pt.count / topTick) * plotHeight;
      return { x, y, ...pt };
    });
  }, [series, mode, plotWidth, plotHeight, topTick]);

  const { linePath, areaPath } = useMemo(
    () => buildSmoothAreaPaths(coords, baselineY, padTop),
    [coords, baselineY, padTop]
  );

  const activePoint =
    activeIdx !== null && activeIdx >= 0 && activeIdx < coords.length
      ? coords[activeIdx]
      : null;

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

  const slotWidth =
    coords.length > 0
      ? mode === "bar"
        ? plotWidth / coords.length
        : coords.length > 1
          ? plotWidth / (coords.length - 1)
          : plotWidth
      : plotWidth;
  const barWidth = Math.min(28, Math.max(8, slotWidth * 0.56));

  return (
    <Card className="overflow-hidden rounded-2xl border-slate-200/90 bg-white shadow-sm">
      <CardHeader className="flex flex-col gap-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/90 via-white to-indigo-50/40 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
            <TrendingUp className="h-5 w-5" />
          </span>
          <div>
            <CardTitle className="text-base font-bold text-slate-900 sm:text-lg">
              Registrations Over Time
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Daily sign-ups across all your organization&apos;s events
            </CardDescription>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
          {/* Desktop Period KPIs */}
          <div className="hidden items-center gap-4 rounded-xl border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs shadow-2xs sm:flex">
            <div>
              <span className="text-muted-foreground">Period: </span>
              <span className="font-bold tabular-nums text-slate-900">{metrics.total}</span>
            </div>
            <div className="h-4 w-px bg-slate-200" />
            <div>
              <span className="text-muted-foreground">Avg: </span>
              <span className="font-bold tabular-nums text-slate-900">{metrics.avg}/day</span>
            </div>
            {metrics.peakPoint && metrics.peakPoint.count > 0 && (
              <>
                <div className="h-4 w-px bg-slate-200" />
                <div>
                  <span className="text-muted-foreground">Peak: </span>
                  <span className="font-bold tabular-nums text-emerald-700">
                    {metrics.peakPoint.count} ({formatShortDate(metrics.peakPoint.date)})
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Area / Bar Mode Switch */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setMode("area")}
                title="Area chart"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  mode === "area"
                    ? "bg-slate-900 text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Line</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("bar")}
                title="Bar chart"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  mode === "bar"
                    ? "bg-slate-900 text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <BarChart2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Bars</span>
              </button>
            </div>

            {/* Range Selector */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
              {([7, 14, 30] as RangeOption[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setRange(opt);
                    setActiveIdx(null);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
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
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6">
        {/* Mobile Summary Row */}
        <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 text-center text-xs sm:hidden">
          <div>
            <span className="block text-[10px] text-muted-foreground">Total ({range}D)</span>
            <span className="font-bold tabular-nums text-slate-900">{metrics.total}</span>
          </div>
          <div>
            <span className="block text-[10px] text-muted-foreground">Daily Avg</span>
            <span className="font-bold tabular-nums text-slate-900">{metrics.avg}</span>
          </div>
          <div>
            <span className="block text-[10px] text-muted-foreground">Peak Day</span>
            <span className="font-bold tabular-nums text-emerald-700">{metrics.maxVal}</span>
          </div>
        </div>

        {/* Selected point pill for touch & hover clarity */}
        <div className="mb-2 flex min-h-[24px] items-center justify-between text-xs">
          {activePoint ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-0.5 text-blue-950">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              <span className="font-semibold tabular-nums">
                {activePoint.count} {activePoint.count === 1 ? "registration" : "registrations"}
              </span>
              <span className="text-blue-700/80">on {formatFullDate(activePoint.date)}</span>
            </div>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              Hover or tap any day to inspect daily registrations
            </span>
          )}
        </div>

        <div className="relative w-full">
          {activePoint && (
            <div
              className="pointer-events-none absolute top-0 z-10 hidden -translate-x-1/2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white shadow-lg sm:block"
              style={{
                left: `${Math.min(88, Math.max(12, (activePoint.x / width) * 100))}%`,
              }}
            >
              <div className="font-bold tabular-nums">
                {activePoint.count} {activePoint.count === 1 ? "registration" : "registrations"}
              </div>
              <div className="text-[10px] text-slate-300">{formatFullDate(activePoint.date)}</div>
            </div>
          )}

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-52 w-full select-none sm:h-64"
            role="img"
            aria-label="Registrations over time chart"
            onMouseLeave={() => setActiveIdx(null)}
          >
            <defs>
              <linearGradient id="regAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                <stop offset="65%" stopColor="#4f46e5" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="regBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" />
                <stop offset="100%" stopColor="#6366f1" />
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
                    x={padLeft - 10}
                    y={y + 4.5}
                    textAnchor="end"
                    className="fill-slate-400 text-[13px] tabular-nums"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}

            {mode === "area" ? (
              <>
                {areaPath && <path d={areaPath} fill="url(#regAreaGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {activePoint && (
                  <line
                    x1={activePoint.x}
                    y1={padTop}
                    x2={activePoint.x}
                    y2={baselineY}
                    stroke="#94a3b8"
                    strokeDasharray="3 3"
                    strokeWidth={1.25}
                  />
                )}
              </>
            ) : (
              coords.map((pt, idx) => {
                const isActive = activeIdx === idx;
                const barH = Math.max(pt.count > 0 ? 4 : 0, baselineY - pt.y);
                return (
                  <rect
                    key={pt.date}
                    x={pt.x - barWidth / 2}
                    y={baselineY - barH}
                    width={barWidth}
                    height={barH}
                    rx={4}
                    fill={isActive ? "#1d4ed8" : "url(#regBarGrad)"}
                    opacity={activeIdx !== null && !isActive ? 0.55 : 0.92}
                  />
                );
              })
            )}

            {/* Nodes, X-axis labels & interactive hover/tap targets */}
            {coords.map((pt, idx) => {
              const isActive = activeIdx === idx;
              const showDot = mode === "area" && (isActive || pt.count > 0 || coords.length <= 14);
              return (
                <g key={pt.date}>
                  {showDot && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 6 : pt.count > 0 ? 4 : 2.5}
                      fill={isActive || pt.count > 0 ? "#2563eb" : "#94a3b8"}
                      stroke="#ffffff"
                      strokeWidth={isActive ? 2.5 : 1.75}
                    />
                  )}

                  {xLabelIndices.has(idx) && (
                    <text
                      x={pt.x}
                      y={height - 8}
                      textAnchor="middle"
                      className={`text-[12px] ${
                        isActive ? "fill-slate-900 font-semibold" : "fill-slate-400"
                      }`}
                    >
                      {formatShortDate(pt.date)}
                    </text>
                  )}

                  <rect
                    x={pt.x - slotWidth / 2}
                    y={padTop}
                    width={slotWidth}
                    height={plotHeight + 22}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => setActiveIdx((prev) => (prev === idx ? null : idx))}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {metrics.total === 0 && (
          <p className="mt-1 text-center text-xs text-muted-foreground">
            No registrations recorded in the last {range} days yet. Share a published event link to
            watch registrations roll in here.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
