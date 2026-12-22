"use client";

// The Dashboard's chart forms. The Figma (Super Admin V2 › Super Admin Dashboard) gives what each card
// shows; how it is drawn is the panel's own (owner 2026-12-13: "the requirement from the Figma, the
// design in our style; the bars look awful; no AI slop"):
//
// - Columns over time (NFT Product Sales, Service Provider Dynamics, $IDZ Token Dynamics, Cashflow):
//   thin bars, a 4 px round top, on hairline gridlines — no pale track behind every bar. A group of
//   two sits side by side 2 px apart; parts of one whole (Service Provider's orders) stack in one bar
//   with a 2 px gap between parts.
// - A line over a faint wash (Web/Mobile Application Activity, Total Fraud Cases), on the same grid.
// - A whole in parts (the people and team cards): one bar split into its parts, 2 px apart, and under
//   it a row per part with its share and count — read at a glance, every number in words.
// - A few named amounts (Total Projects Created): a row per name, its bar, its count and share.
//
// Colour: one series is the brand alone; several take SERIES in order, told apart again by the legend
// in the bars' order, the tooltip naming every series and the rows' names, never by colour alone. No
// status colours (green, yellow, red) for series. Text is in the text inks, never a series colour.
//
// Every chart answers the pointer and the keyboard the same way: the plot is one Tab stop, ← → (Home,
// End) move between its days, weeks or months, and the tooltip reads every series there, the value
// first. A table under each chart, for screen readers, holds every value without hovering.

import * as React from "react";
import { axisOf, countWords, moneyWords, tickWords, type Bucket, type Slice } from "@/lib/admin/dashboard-data";
import { cn } from "@/lib/utils";

/** The series colours, always in this order, never cycled: the brand, then the DS ramps' teal 600,
 *  blue 500 and orange 600. Checked with the dataviz palette check on both themes' surfaces (white and
 *  gray 900): every pair apart for colour-blind readers, each at least 3:1 against the card. The fifth,
 *  violet 300, is only Income Sources › Report's fifth line (Marketplace fees): the one DS step that keeps
 *  apart from the four for colour-blind readers on both themes (on dark it sits a little above the
 *  lightness band; under 3:1 on white, so that chart keeps a table of every value). */
export const SERIES = ["var(--color-bg-brand)", "var(--color-teal-600)", "var(--color-blue-500)", "var(--color-orange-600)", "var(--color-violet-300)"] as const;

export type ChartSeries = { label: string; values: number[]; color: string };

const valueWords = (n: number, money?: boolean) => (money ? moneyWords(n) : countWords(n));

// ── Shared pieces ────────────────────────────────────────────────────────────

/** The plot's frame: the y-axis words beside it, each level with its hairline. `children` is the plot. */
function Plot({
  ticks,
  top,
  money,
  tick,
  height,
  children,
}: {
  ticks: number[];
  top: number;
  money?: boolean;
  /** The axis words when they aren't counts or dollars ("50%", "8 Hours"). */
  tick?: (n: number) => string;
  height: number;
  children: React.ReactNode;
}) {
  const at = (t: number) => `${100 - (t / top) * 100}%`;
  return (
    // 8 px over the plot, so the top word (centred on its line) stays inside the card. At least `height`
    // tall, and it grows to fill its card, so the plots of a row of cards end on one line.
    <div className="flex flex-1 gap-4 pt-4" style={{ minHeight: height + 8 }}>
      <div aria-hidden className="relative w-[44px] shrink-0">
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-sm leading-sm tabular-nums text-text-tertiary"
            style={{ top: at(t) }}
          >
            {tick ? tick(t) : tickWords(t, money)}
          </span>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        {ticks.map((t) => (
          <span
            key={t}
            aria-hidden
            className={cn("pointer-events-none absolute inset-x-0 h-0 border-0 border-t border-solid", t === 0 ? "border-border" : "border-border-subtle")}
            style={{ top: at(t) }}
          />
        ))}
        {children}
      </div>
    </div>
  );
}

/** The bubble: the DS tooltip's surface (A19: inverse fill, radius lg, its shadow), holding a heading
 *  and one row per series, a swatch of the series' colour beside each, the value first. */
export function ChartTip({ title, rows, className, style }: { title: string; rows: { label: string; value: string; color: string }[]; className?: string; style?: React.CSSProperties }) {
  return (
    <span
      role="tooltip"
      style={style}
      className={cn(
        "pointer-events-none absolute z-dropdown flex w-max max-w-[260px] flex-col gap-2 rounded-lg bg-bg-inverse px-6 py-4 shadow-tooltip",
        className,
      )}
    >
      <span className="text-sm font-medium leading-sm text-text-inverse opacity-[var(--opacity-muted)]">{title}</span>
      {rows.map((r) => (
        <span key={r.label} className="flex items-center gap-3 whitespace-nowrap text-sm leading-sm text-text-inverse">
          <span aria-hidden className="size-[8px] shrink-0 rounded-sm" style={{ background: r.color }} />
          <span className="font-semibold tabular-nums">{r.value}</span>
          <span className="opacity-[var(--opacity-muted)]">{r.label}</span>
        </span>
      ))}
    </span>
  );
}

/** Where a column's bubble sits: over it, kept inside the plot at either end. */
function tipSide(i: number, n: number) {
  if (n > 3 && i < 2) return "left-0";
  if (n > 3 && i > n - 3) return "right-0";
  return "left-1/2 -translate-x-1/2";
}

/** ← → Home End over a plot's columns; the pointer picks the column under it. */
function useColumns(n: number) {
  const [active, setActive] = React.useState<number | null>(null);
  const onKeyDown = (e: React.KeyboardEvent) => {
    const at = active ?? -1;
    const next =
      e.key === "ArrowRight" ? Math.min(n - 1, at + 1) : e.key === "ArrowLeft" ? Math.max(0, at < 0 ? n - 1 : at - 1) : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (next === null) {
      if (e.key === "Escape") setActive(null);
      return;
    }
    e.preventDefault();
    setActive(next);
  };
  return { active, setActive, onKeyDown, onFocus: () => setActive((a) => a ?? 0), clear: () => setActive(null) };
}

/** An element's width, kept as it changes (0 until it is measured). */
function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = React.useRef<T>(null);
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** The values for screen readers: one row per day, week or month, one column per series. In a hidden
 *  box of its own: a table keeps its whole height through sr-only and stretched the page's scroll. */
function DataTable<S extends { label: string; values: number[] }>({
  caption,
  buckets,
  series,
  money,
  words,
}: {
  caption: string;
  buckets: Bucket[];
  series: S[];
  money?: boolean;
  words?: (s: S, i: number) => string;
}) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            {series.map((s) => (
              <th key={s.label} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {buckets.map((b, i) => (
            <tr key={b.long}>
              <th scope="row">{b.long}</th>
              {series.map((s) => (
                <td key={s.label}>{words ? words(s, i) : valueWords(s.values[i], money)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The x-axis words under a plot: every n-th one when they don't all fit (a year on a phone, a month of
 *  days): a word needs about 7 px a letter and 8 px of air. */
function XAxis({ labels, at }: { labels: string[]; at?: number[] }) {
  const [rowRef, rowWidth] = useWidth<HTMLDivElement>();
  const widest = Math.max(0, ...labels.map((l) => l.length)) * 7 + 8;
  const every = rowWidth && labels.length ? Math.max(1, Math.ceil(widest / (rowWidth / labels.length))) : 1;
  return (
    <div aria-hidden className="flex gap-4">
      <span className="w-[44px] shrink-0" />
      {at ? (
        <div ref={rowRef} className="relative h-[16px] min-w-0 flex-1">
          {labels.map((l, i) => (
            <span
              key={`${l}-${i}`}
              className={cn(
                "absolute top-0 whitespace-nowrap text-sm leading-sm text-text-tertiary",
                i % every !== 0 && "invisible",
                // Centred on its mark; the first and last may reach into the axis gutter and the card's inset.
                "-translate-x-1/2",
              )}
              style={{ left: `${at[i]}%` }}
            >
              {l}
            </span>
          ))}
        </div>
      ) : (
        <div ref={rowRef} className="flex min-w-0 flex-1">
          {labels.map((l, i) => (
            <span key={`${l}-${i}`} className={cn("min-w-0 flex-1 whitespace-nowrap text-center text-sm leading-sm text-text-tertiary", i % every !== 0 && "invisible")}>
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** A legend in the bars' order: a small swatch and the series' name, and its total for the period when
 *  given, so the totals read without pointing at a bar. */
export function Legend({ items }: { items: { label: string; color: string; value?: string }[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap items-center gap-x-10 gap-y-2 p-0">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-3 text-sm leading-sm text-text-secondary">
          <span aria-hidden className="size-[8px] shrink-0 rounded-sm" style={{ background: i.color }} />
          {i.label}
          {i.value !== undefined && <span className="font-medium tabular-nums text-text-primary">{i.value}</span>}
        </li>
      ))}
    </ul>
  );
}

// ── Columns ──────────────────────────────────────────────────────────────────

/** Columns over days, weeks or months. One series: one bar, at most 24 px wide. Two or more: side by
 *  side, 2 px apart, each at most 12 px — or `stacked`, parts of one bar from the bottom up, 2 px apart,
 *  the top part rounded. */
export function BarChart({
  label,
  buckets,
  series,
  money,
  stacked,
  height = 200,
  tick,
  tip,
}: {
  label: string;
  buckets: Bucket[];
  series: ChartSeries[];
  money?: boolean;
  stacked?: boolean;
  height?: number;
  /** The axis words when they aren't counts or dollars (Members Manage: "50%", "8 Hours"). */
  tick?: (n: number) => string;
  /** A value's words in the bubble and the screen readers' table when they aren't counts or dollars
   *  ("61% · 812h 20m"). */
  tip?: (s: ChartSeries, i: number) => string;
}) {
  const highest = (i: number) => (stacked ? series.reduce((a, s) => a + s.values[i], 0) : Math.max(...series.map((s) => s.values[i])));
  const { top, ticks } = axisOf(Math.max(0, ...buckets.map((_, i) => highest(i))));
  const cols = useColumns(buckets.length);
  const pct = (v: number) => `${(v / top) * 100}%`;
  const one = stacked || series.length === 1;

  return (
    <figure className="m-0 flex min-w-0 flex-1 flex-col gap-3">
      <Plot ticks={ticks} top={top} money={money} tick={tick} height={height}>
        <div
          role="group"
          tabIndex={0}
          aria-label={`${label}: use the arrow keys to read each period`}
          onKeyDown={cols.onKeyDown}
          onFocus={cols.onFocus}
          onBlur={cols.clear}
          onPointerLeave={cols.clear}
          className="absolute inset-0 flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-4 focus-visible:ring-offset-bg-surface"
        >
          {buckets.map((b, i) => {
            const on = cols.active === i;
            return (
              <div
                key={b.long}
                onPointerEnter={() => cols.setActive(i)}
                className={cn("relative flex h-full min-w-0 flex-1 items-end justify-center rounded-md", on && "bg-bg-subtle")}
              >
                {/* The bars take three fifths of their column, so neighbours keep air between them. */}
                <span className="flex h-full w-3/5 items-end justify-center gap-1">
                  {stacked ? (
                    <span className="flex w-full max-w-[24px] flex-col-reverse gap-1" style={{ height: pct(highest(i)) }}>
                      {series.map((s, k) =>
                        s.values[i] > 0 ? (
                          <span
                            key={s.label}
                            className={cn("min-h-[2px] w-full", k === lastShown(series, i) && "rounded-t-sm")}
                            style={{ flexGrow: s.values[i], flexBasis: 0, background: s.color }}
                          />
                        ) : null,
                      )}
                    </span>
                  ) : (
                    series.map((s) => (
                      <span
                        key={s.label}
                        className={cn("min-w-[2px] flex-1 rounded-t-sm transition-[height] duration-normal motion-reduce:transition-none", one ? "max-w-[24px]" : "max-w-[12px]")}
                        style={{ height: pct(s.values[i]), background: s.color }}
                      />
                    ))
                  )}
                </span>
                {on && (
                  <ChartTip
                    title={b.long}
                    rows={[...series].reverse().map((s) => ({ label: s.label, value: tip ? tip(s, i) : valueWords(s.values[i], money), color: s.color }))}
                    className={cn(tipSide(i, buckets.length), "mb-2")}
                    style={{ bottom: `${Math.min(100, (highest(i) / top) * 100)}%` }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </Plot>
      <XAxis labels={buckets.map((b) => b.label)} />
      <DataTable caption={label} buckets={buckets} series={series} money={money} words={tip} />
    </figure>
  );
}

/** The last part with a value in a stacked column: the one whose top is rounded. */
const lastShown = (series: ChartSeries[], i: number) => {
  for (let k = series.length - 1; k >= 0; k--) if (series[k].values[i] > 0) return k;
  return -1;
};

// ── Line ─────────────────────────────────────────────────────────────────────

const W = 1000;
const H = 200;

/** A monotone curve through the points (Fritsch–Carlson), so the line never overshoots a value. */
function smoothPath(xs: number[], ys: number[]) {
  const n = xs.length;
  if (n === 0) return "";
  if (n === 1) return `M${xs[0]},${ys[0]}`;
  const d: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  let p = `M${xs[0]},${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (xs[i + 1] - xs[i]) / 3;
    p += ` C${xs[i] + h},${ys[i] + m[i] * h} ${xs[i + 1] - h},${ys[i + 1] - m[i + 1] * h} ${xs[i + 1]},${ys[i + 1]}`;
  }
  return p;
}

/** One series as a 2 px line over a faint wash of the brand. A hairline follows the pointer to the
 *  nearest day or week and the bubble reads it. The line ends at today. `axis` names the x-axis. */
export function AreaChart({
  label,
  seriesLabel,
  points,
  values,
  axis,
  money,
  height = 200,
}: {
  label: string;
  seriesLabel: string;
  points: Bucket[];
  /** null after today: the line ends there. */
  values: (number | null)[];
  axis: Bucket[];
  /** The values are dollars: the axis and the bubble write them so. */
  money?: boolean;
  height?: number;
}) {
  const known = values.filter((v): v is number => v !== null);
  const { top, ticks } = axisOf(Math.max(0, ...known));
  // The last point that has come: the pointer and the keys stop there.
  const last = Math.max(0, known.length - 1);
  const cols = useColumns(known.length);
  const plotRef = React.useRef<HTMLDivElement>(null);
  const n = points.length;
  const xOf = (i: number) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
  const yOf = (v: number) => H - (v / top) * H;
  const xs = known.map((_, i) => xOf(i));
  const ys = known.map(yOf);
  const line = smoothPath(xs, ys);
  const area = line ? `${line} L${xs[xs.length - 1]},${H} L${xs[0]},${H} Z` : "";
  const at = cols.active;
  const pct = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  // Each axis word sits where its day, week or month starts on the line.
  const marks = axis.map((b) => pct(Math.max(0, points.findIndex((p) => p.range.to >= b.range.from))));

  const pick = (clientX: number) => {
    const r = plotRef.current?.getBoundingClientRect();
    if (!r || n === 0) return;
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    cols.setActive(Math.min(last, Math.round(f * (n - 1))));
  };

  return (
    <figure className="m-0 flex min-w-0 flex-1 flex-col gap-3">
      <Plot ticks={ticks} top={top} money={money} height={height}>
        <div
          ref={plotRef}
          role="group"
          tabIndex={0}
          aria-label={`${label}: use the arrow keys to read each day or week`}
          onKeyDown={cols.onKeyDown}
          onFocus={cols.onFocus}
          onBlur={cols.clear}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          onPointerLeave={cols.clear}
          className="absolute inset-0 touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-4 focus-visible:ring-offset-bg-surface"
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
            <path d={area} style={{ fill: SERIES[0], fillOpacity: "var(--opacity-hover)" }} />
            <path d={line} fill="none" stroke={SERIES[0]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {/* One day has no line to draw (Finance's Today): its point stands alone. */}
          {known.length === 1 && at === null && (
            <span
              aria-hidden
              className="absolute size-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: `${pct(0)}%`, top: `${(ys[0] / H) * 100}%`, background: SERIES[0] }}
            />
          )}
          {at !== null && (
            <>
              <span aria-hidden className="absolute inset-y-0 w-px bg-border-strong" style={{ left: `${pct(at)}%` }} />
              <span
                aria-hidden
                className="absolute size-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-solid border-[color:var(--color-bg-surface)]"
                style={{ left: `${pct(at)}%`, top: `${(ys[at] / H) * 100}%`, background: SERIES[0] }}
              />
              <ChartTip
                title={points[at].long}
                rows={[{ label: seriesLabel, value: valueWords(known[at], money), color: SERIES[0] }]}
                className={cn(pct(at) < 15 ? "translate-x-0" : pct(at) > 85 ? "-translate-x-full" : "-translate-x-1/2", "mb-4")}
                style={{ left: `${pct(at)}%`, bottom: `${100 - (ys[at] / H) * 100}%` }}
              />
            </>
          )}
        </div>
      </Plot>
      <XAxis labels={axis.map((b) => b.label)} at={marks} />
      <DataTable caption={label} buckets={points.slice(0, known.length)} series={[{ label: seriesLabel, values: known }]} money={money} />
    </figure>
  );
}

// ── A whole in parts ─────────────────────────────────────────────────────────

/** One bar split into its parts (2 px apart, the ends round), and a row per part: its swatch, name,
 *  share and count. Pointing at a part or its row lights the pair. */
export function ShareBar({
  label,
  slices,
  unit,
  money,
  format,
}: {
  label: string;
  slices: Slice[];
  unit: string;
  money?: boolean;
  /** A part's words when they aren't counts or dollars (Members Manage: "101h 20m"). */
  format?: (n: number) => string;
}) {
  const [hover, setHover] = React.useState<number | null>(null);
  const colors = SERIES;
  const shown = slices.map((s, i) => ({ ...s, i })).filter((s) => s.value > 0);
  return (
    <div className="flex flex-col gap-6">
      <div aria-hidden className="flex h-[8px] w-full gap-1 overflow-hidden rounded-full">
        {shown.map((s) => (
          <span
            key={s.label}
            onPointerEnter={() => setHover(s.i)}
            onPointerLeave={() => setHover(null)}
            className={cn("h-full transition-opacity duration-fast", hover !== null && hover !== s.i && "opacity-[var(--opacity-disabled)]")}
            style={{ flexGrow: s.value, flexBasis: 0, background: colors[s.i] }}
          />
        ))}
      </div>
      <ul aria-label={label} className="m-0 flex list-none flex-col gap-3 p-0">
        {slices.map((s, i) => (
          <li
            key={s.label}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
            className="flex items-center gap-3 text-md leading-md"
          >
            <span aria-hidden className="size-[8px] shrink-0 rounded-sm" style={{ background: colors[i] }} />
            <span className={cn("min-w-0 flex-1 truncate", hover === i ? "text-text-primary" : "text-text-secondary")}>{s.label}</span>
            <span className="shrink-0 tabular-nums text-text-tertiary">{s.share}%</span>
            <span className="min-w-[48px] shrink-0 text-right font-medium tabular-nums text-text-primary">
              {format ? format(s.value) : valueWords(s.value, money)}
              <span className="sr-only"> {unit}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Named amounts ────────────────────────────────────────────────────────────

/** A row per name: the name, its count and share, and a bar for its size against the largest.
 *  `onHover` names the row the pointer is on (the User Demography map lights that country); `active`
 *  lights a row from outside. */
export function BarList({
  label,
  rows,
  unit,
  active,
  onHover,
  money,
}: {
  label: string;
  rows: Slice[];
  unit: string;
  active?: string | null;
  onHover?: (label: string | null) => void;
  /** The amounts are dollars (Finance Analytics' Expense Breakdown). */
  money?: boolean;
}) {
  const most = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col gap-6 p-0" onPointerLeave={onHover && (() => onHover(null))}>
      {rows.map((r) => (
        <li key={r.label} className="flex flex-col gap-2" onPointerEnter={onHover && (() => onHover(r.label))}>
          <div className="flex items-baseline gap-3 text-md leading-md">
            <span className={cn("min-w-0 flex-1 truncate", active === r.label ? "text-text-primary" : "text-text-secondary")}>{r.label}</span>
            <span className="shrink-0 tabular-nums text-text-tertiary">{r.share}%</span>
            <span className="min-w-[48px] shrink-0 text-right font-medium tabular-nums text-text-primary">
              {money ? valueWords(r.value, true) : countWords(r.value)}
              <span className="sr-only"> {unit}</span>
            </span>
          </div>
          <span aria-hidden className="h-[8px] w-full overflow-hidden rounded-full bg-bg-subtle">
            <span className="block h-full rounded-full" style={{ width: `${(r.value / most) * 100}%`, background: SERIES[0] }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
