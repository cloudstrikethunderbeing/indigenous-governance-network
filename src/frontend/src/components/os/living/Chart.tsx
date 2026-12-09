import { type ReactNode, useMemo, useState } from "react";

import { ChartType, type ChartVisual } from "@/backend";
import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
  toNumber,
} from "@/components/os/living/payload";

/**
 * A trusted chart drawn as lightweight inline SVG. It renders any
 * `ChartVisual` — arbitrary labelled series in a line, bar, area, pie or
 * scatter layout — using the --sov-chart-1..6 palette. Tapping a mark reads
 * its exact value beneath the chart. A legacy key/value payload still renders
 * as a single bar series.
 */

const W = 320;
const H = 200;
const PAD = { left: 40, right: 10, top: 12, bottom: 34 };

function color(index: number): string {
  return `oklch(var(--sov-chart-${(index % 6) + 1}))`;
}

function formatValue(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    notation: Math.abs(value) >= 1e6 ? "compact" : "standard",
  }).format(value);
}

/** Rounded axis ticks spanning [min, max]. */
function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (
    let t = Math.floor(min / step) * step;
    t <= max + step * 0.001;
    t += step
  )
    ticks.push(Number(t.toFixed(10)));
  return ticks;
}

function short(label: string, max = 10): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

/** Convert a legacy numeric key/value payload into a single bar series. */
function legacyChart(payload: FluidPayload): ChartVisual {
  const points = payloadRows(payload)
    .map((row) => ({ x: humanizeKey(row.key), y: toNumber(row.value) }))
    .filter((p): p is { x: string; y: number } => p.y !== null);
  return {
    title: "Chart",
    chartType: ChartType.bar,
    series: [{ seriesLabel: "Value", points }],
  };
}

/** Focus and hover both read a mark's value, so touch, mouse and keyboard work. */
function pickable(pick: () => void) {
  return {
    tabIndex: 0,
    onFocus: pick,
    onMouseEnter: pick,
    className: "cursor-pointer outline-none focus-visible:opacity-80",
  };
}

interface Readout {
  series: string;
  x: string;
  y: number;
}

export default function Chart({
  chart,
  payload,
  onSave,
  saveStatus,
  footer,
}: {
  /** A structured chart visual; takes precedence over the legacy payload. */
  chart?: ChartVisual;
  payload?: FluidPayload;
  onSave?: () => void;
  saveStatus?: "idle" | "success" | "error";
  /** Extra content rendered beneath the chart body, e.g. save feedback. */
  footer?: ReactNode;
}) {
  const visual = useMemo(
    () => chart ?? legacyChart(payload ?? []),
    [chart, payload],
  );
  const [readout, setReadout] = useState<Readout | null>(null);
  const series = visual.series.filter((s) =>
    s.points.some((p) => Number.isFinite(p.y)),
  );
  const hasData = series.length > 0;

  return (
    <FluidFrame
      title={visual.title || "Chart"}
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
      saveStatus={saveStatus}
    >
      {!hasData ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          There is no data to chart yet.
        </p>
      ) : (
        <figure data-ocid="living.chart.canvas" className="sov-viz">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full"
            role="img"
            aria-label={`${humanizeKey(visual.chartType)} chart: ${visual.title}`}
          >
            {visual.chartType === ChartType.pie ? (
              <PieMarks visual={{ ...visual, series }} onPick={setReadout} />
            ) : (
              <CartesianMarks
                visual={{ ...visual, series }}
                onPick={setReadout}
              />
            )}
          </svg>
          <figcaption className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {visual.chartType === ChartType.pie
              ? null
              : series.map((s, i) => (
                  <span
                    key={s.seriesLabel}
                    className="inline-flex items-center gap-1.5 text-xs text-[oklch(var(--living-muted))]"
                  >
                    <span
                      className={`sov-swatch-series-${(i % 6) + 1} inline-block size-2.5 rounded-sm`}
                      aria-hidden="true"
                    />
                    {s.seriesLabel}
                  </span>
                ))}
          </figcaption>
          <output
            aria-live="polite"
            className="mt-1 block min-h-5 text-sm text-[oklch(var(--living-foreground))]"
          >
            {readout ? (
              <>
                <span className="text-[oklch(var(--living-muted))]">
                  {readout.series} · {readout.x}:{" "}
                </span>
                <span className="font-mono">{formatValue(readout.y)}</span>
              </>
            ) : null}
          </output>
        </figure>
      )}
      {footer}
    </FluidFrame>
  );
}

function CartesianMarks({
  visual,
  onPick,
}: { visual: ChartVisual; onPick: (r: Readout) => void }) {
  const { chartType, series } = visual;
  const allY = series
    .flatMap((s) => s.points.map((p) => p.y))
    .filter(Number.isFinite);
  const numericX =
    chartType === ChartType.scatter &&
    series.every((s) => s.points.every((p) => Number.isFinite(Number(p.x))));
  const categories = Array.from(
    new Set(series.flatMap((s) => s.points.map((p) => p.x))),
  );
  const xs = numericX
    ? series.flatMap((s) => s.points.map((p) => Number(p.x)))
    : [];
  const ticks = niceTicks(Math.min(0, ...allY), Math.max(0, ...allY));
  const yMin = ticks[0];
  const yMax =
    ticks[ticks.length - 1] === yMin ? yMin + 1 : ticks[ticks.length - 1];
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const y = (v: number) =>
    PAD.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const band = plotW / Math.max(1, categories.length);
  const xMin = Math.min(...xs, 0);
  const xMax = Math.max(...xs, 1);
  const x = (label: string) =>
    numericX
      ? PAD.left + ((Number(label) - xMin) / (xMax - xMin || 1)) * plotW
      : PAD.left + band * categories.indexOf(label) + band / 2;
  const labelEvery = Math.ceil(categories.length / 6);

  return (
    <g>
      {ticks.map((t) => (
        <g key={`tick-${t}`}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(t)}
            y2={y(t)}
            className="sov-chart-grid"
            strokeWidth="0.5"
          />
          <text
            x={PAD.left - 4}
            y={y(t) + 3}
            textAnchor="end"
            className="sov-chart-axis"
          >
            {formatValue(t)}
          </text>
        </g>
      ))}
      {numericX
        ? niceTicks(xMin, xMax).map((t) => (
            <text
              key={`xt-${t}`}
              x={x(String(t))}
              y={H - PAD.bottom + 12}
              textAnchor="middle"
              className="sov-chart-axis"
            >
              {formatValue(t)}
            </text>
          ))
        : categories.map((c, i) =>
            i % labelEvery === 0 ? (
              <text
                key={`xc-${c}`}
                x={x(c)}
                y={H - PAD.bottom + 12}
                textAnchor="middle"
                className="sov-chart-axis"
              >
                {short(c)}
              </text>
            ) : null,
          )}
      {visual.xAxisLabel ? (
        <text
          x={PAD.left + plotW / 2}
          y={H - 4}
          textAnchor="middle"
          className="sov-chart-axis"
        >
          {visual.xAxisLabel}
        </text>
      ) : null}
      {visual.yAxisLabel ? (
        <text
          x={8}
          y={PAD.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 8 ${PAD.top + plotH / 2})`}
          className="sov-chart-axis"
        >
          {visual.yAxisLabel}
        </text>
      ) : null}

      {series.map((s, si) => {
        const fill = color(si);
        if (chartType === ChartType.bar) {
          const barW = (band * 0.8) / series.length;
          return (
            <g key={s.seriesLabel}>
              {s.points.map((p, pi) => {
                const top = y(Math.max(0, p.y));
                const bottom = y(Math.min(0, p.y));
                return (
                  <rect
                    key={`${p.x}-${pi.toString()}`}
                    data-ocid={`living.chart.chart_point.${si + 1}.${pi + 1}`}
                    x={x(p.x) - band * 0.4 + barW * si}
                    y={top}
                    width={Math.max(1, barW - 1)}
                    height={Math.max(0.5, bottom - top)}
                    rx="1.5"
                    fill={fill}
                    {...pickable(() =>
                      onPick({ series: s.seriesLabel, x: p.x, y: p.y }),
                    )}
                  >
                    <title>{`${s.seriesLabel} · ${p.x}: ${formatValue(p.y)}`}</title>
                  </rect>
                );
              })}
            </g>
          );
        }
        const coords = s.points.map((p) => [x(p.x), y(p.y)] as const);
        const line = coords
          .map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`)
          .join(" ");
        return (
          <g key={s.seriesLabel}>
            {chartType === ChartType.area && coords.length > 1 ? (
              <polygon
                points={`${coords[0][0]},${y(Math.max(yMin, 0))} ${line} ${coords[coords.length - 1][0]},${y(Math.max(yMin, 0))}`}
                fill={fill}
                fillOpacity="0.22"
              />
            ) : null}
            {chartType !== ChartType.scatter ? (
              <polyline
                points={line}
                fill="none"
                stroke={fill}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}
            {s.points.map((p, pi) => (
              <circle
                key={`${p.x}-${pi.toString()}`}
                data-ocid={`living.chart.chart_point.${si + 1}.${pi + 1}`}
                cx={coords[pi][0]}
                cy={coords[pi][1]}
                r={chartType === ChartType.scatter ? 4 : 3}
                fill={fill}
                {...pickable(() =>
                  onPick({ series: s.seriesLabel, x: p.x, y: p.y }),
                )}
              >
                <title>{`${s.seriesLabel} · ${p.x}: ${formatValue(p.y)}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </g>
  );
}

function PieMarks({
  visual,
  onPick,
}: { visual: ChartVisual; onPick: (r: Readout) => void }) {
  const { series } = visual;
  // One point per series reads as a slice per series; otherwise slice the first series.
  const slices =
    series.length > 1 && series.every((s) => s.points.length === 1)
      ? series.map((s) => ({
          label: s.seriesLabel,
          value: s.points[0].y,
          group: visual.title,
        }))
      : series[0].points.map((p) => ({
          label: p.x,
          value: p.y,
          group: series[0].seriesLabel,
        }));
  const positive = slices.filter((s) => s.value > 0);
  const total = positive.reduce((sum, s) => sum + s.value, 0);
  const cx = 95;
  const cy = H / 2;
  const r = 80;
  let angle = -Math.PI / 2;

  return (
    <g>
      {positive.map((slice, i) => {
        const sweep = (slice.value / total) * Math.PI * 2;
        const start = angle;
        angle += sweep;
        const large = sweep > Math.PI ? 1 : 0;
        const d =
          positive.length === 1
            ? `M${cx - r},${cy}a${r},${r} 0 1,0 ${r * 2},0a${r},${r} 0 1,0 ${-r * 2},0`
            : `M${cx},${cy}L${cx + r * Math.cos(start)},${cy + r * Math.sin(start)}A${r},${r} 0 ${large} 1 ${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}Z`;
        return (
          <path
            key={slice.label}
            data-ocid={`living.chart.chart_point.${i + 1}`}
            d={d}
            fill={color(i)}
            stroke="oklch(var(--living-surface))"
            strokeWidth="1"
            {...pickable(() =>
              onPick({ series: slice.group, x: slice.label, y: slice.value }),
            )}
          >
            <title>{`${slice.label}: ${formatValue(slice.value)}`}</title>
          </path>
        );
      })}
      {positive.slice(0, 8).map((slice, i) => (
        <g
          key={`legend-${slice.label}`}
          transform={`translate(192 ${24 + i * 20})`}
        >
          <rect width="9" height="9" rx="2" fill={color(i)} />
          <text
            x="14"
            y="8"
            className="sov-chart-axis"
          >{`${short(slice.label, 12)} ${Math.round((slice.value / total) * 100)}%`}</text>
        </g>
      ))}
    </g>
  );
}
