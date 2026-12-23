"use client";

// Finance › Income Sources › Report (Figma Super Admin V2 › "IDEEZA Earning" 7540:130579, section
// "Analythics" 7540:131176): what IDEEZA earned in the period, from where, and every payment behind it.
// Every part of the Figma's page in its order, in the panel's own pieces:
// - Header: "Report" (the menu's word; the Figma said "Analytics"), a line saying what it holds, the
//   "Sample payments" badge, and the one period: Finance's Select Time (the Figma's "Monthly" chip and
//   its Weekly · Monthly · Yearly · Custom Range menu are this one control; it opens on This month and
//   lives in the address). Every card, the chart and the list follow it.
// - Totals: Total Earning, then one card a source in Income Sources' order (Subscription Sales,
//   Premium Part Sales, Service Provider Fees, AI Credit Sales, Marketplace Fees), so the total is its
//   cards added up (the Figma's four cards didn't add up, and left out AI credits and the marketplace).
//   Each is the books' figure (lib/admin/income.ts sumsIn: Finance › Analytics' revenue reads the same
//   sums) with its change against the same span before, as Finance Analytics says it.
// - Earnings over time: one line a source over the period's days or weeks (as Finance Analytics' lines:
//   a week's point is its average day, so a week cut by today doesn't drop), the total and its change
//   over it, a legend with each source's total, the bubble reading every source at the point. It folds
//   to its title row with the chevron, as the Figma's does.
// - All Transactions: every payment that went through (Success and Refunded; a failed one earned
//   nothing and stays on its own page), newest first: Date · Name · Source · Earning Amount · Status ·
//   ⋮ (View Details · Add Note · Download Invoice · Archive). Search, Source type, Status, Activity
//   Type (Active · Archived) and Download (PDF · CSV · XLSX of the rows the filters leave). 10 a page.
//   A row opens its source's details (?tx=, Back closes it).

import * as React from "react";
import { ArrowDown01Icon, ArrowUp01Icon, Invoice01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  axisOf,
  bucketsOf,
  comparableOf,
  comparedOf,
  LAUNCH,
  pointsOf,
  rangeOf,
  tickWords,
  type Bucket,
  type Period,
} from "@/lib/admin/dashboard-data";
import { changePct, FINANCE_PERIODS, FINANCE_RANGE_LABEL } from "@/lib/admin/finance-data";
import { EARNING_WORD, INCOME_SOURCES, SOURCE_WORD, TX_STATUS_WORD, personOf, rowById, sumsIn, type IncomeSource, type TxStatus } from "@/lib/admin/income";
import {
  ACTIVITY_WORD,
  NO_TX_FILTERS,
  centsWords,
  countWords,
  dateWords,
  exportFileOf,
  exportNameOf,
  filterTx,
  timeWords,
  type ExportKind,
  type IncomeStore,
  type ShownTx,
  type TxFilters,
  periodLineOf,
} from "@/lib/admin/income-actions";
import { dateOf, dayKey, type DayKey, type DayRange } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { ChartTip, Legend, SERIES } from "../../dashboard/charts";
import { CARD, comparedWords, Figure, Head, SINCE_LAUNCH, Totals, type Total } from "../../dashboard/parts";
import { PeriodPill, usePeriodInAddress, useToday } from "../../dashboard/period";
import { AmountText, ExportMenu, PersonCell, saveFile, TxMenu, TxStatusBadge, useTxActions, useTxInAddress } from "./income-parts";
import { TxDetails } from "./tx-details";
import { useIncome, useIncomeRows } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export const REPORT_TITLE = "Report";
const DESCRIPTION = "What IDEEZA earned from each source, and every payment behind it";

/** Each source's colour, in Income Sources' order: the four series colours, then the DS violet 300 for
 *  Marketplace Fees (the smallest; checked with the dataviz palette check, see the report). */
export const SOURCE_COLOR: Record<IncomeSource, string> = {
  subscription: SERIES[0],
  parts: SERIES[1],
  providers: SERIES[2],
  credits: SERIES[3],
  marketplace: SERIES[4],
};

/** What a row would have earned IDEEZA: the whole payment, or the fee on freelance work and on a
 *  marketplace sale. A payment that went through earned this; a refunded one shows it as given back. */
export const earnedOf = (x: ShownTx) => (x.source === "providers" || x.source === "marketplace" ? x.fee : x.amount);

export function ReportPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Report />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Report() {
  const today = useToday();
  const [period, setPeriod] = usePeriodInAddress("month");
  const { store } = useIncome();
  if (!today) return <Loading />;
  const range = rangeOf(period, today);
  return (
    <>
      <PageHeader
        title={REPORT_TITLE}
        description={
          <>
            {DESCRIPTION} · <span className="tabular-nums">{periodWords(period, range, today)}</span>
          </>
        }
        meta={<Badge tone="neutral">Sample payments</Badge>}
        actions={
          <PeriodPill
            value={period}
            onChange={setPeriod}
            today={today}
            label={REPORT_TITLE}
            choices={FINANCE_PERIODS}
            rangeLabel={FINANCE_RANGE_LABEL}
            named
            tall
          />
        }
      />
      <div className="flex flex-col gap-[var(--layout-gutter)]">
        <EarningCards today={today} period={period} store={store} />
        <EarningChart today={today} period={period} />
        <Transactions today={today} period={period} range={range} store={store} />
      </div>
    </>
  );
}

/** "This month: December 1 – December 31, 2026", or the custom days. */
function periodWords(period: Period, range: DayRange, today: DayKey) {
  const name = period.span === "range" ? null : (FINANCE_PERIODS.find((c) => c.span === period.span)?.label ?? null);
  return periodLineOf(name, range, today);
}

// ── The totals ───────────────────────────────────────────────────────────────

type Sums = Record<IncomeSource, number>;
const sumsOf = (r: DayRange, today: DayKey): Sums => Object.fromEntries(INCOME_SOURCES.map((s) => [s, sumsIn(s, r, today).earning])) as Sums;
const totalOf = (s: Sums) => INCOME_SOURCES.reduce((a, k) => a + s[k], 0);

/** What a period earned, source by source, and the same span before it when there is one. */
export function reportFiguresOf(period: Period, today: DayKey) {
  const { now, before, against } = comparedOf(period, today);
  const nowSums = sumsOf(now, today);
  const beforeSums = comparableOf(period, today) ? sumsOf(before, today) : null;
  return { now: nowSums, before: beforeSums, total: totalOf(nowSums), totalBefore: beforeSums ? totalOf(beforeSums) : null, against, range: now };
}

/** What an admin refunded on Income Sources in the days shown, by source (a Journal Expense each). */
function refundedHereOf(store: IncomeStore | null, range: DayRange, today: DayKey): Partial<Record<IncomeSource, number>> {
  const out: Partial<Record<IncomeSource, number>> = {};
  if (!store) return out;
  for (const [id, r] of Object.entries(store.refunds)) {
    const day = dayKey(r.at);
    if (day < range.from || day > range.to) continue;
    const x = rowById(id, today);
    if (x) out[x.source] = (out[x.source] ?? 0) + x.amount;
  }
  return out;
}

function EarningCards({ today, period, store }: { today: DayKey; period: Period; store: IncomeStore | null }) {
  const f = React.useMemo(() => reportFiguresOf(period, today), [period, today]);
  const refunded = React.useMemo(() => refundedHereOf(store, f.range, today), [store, f.range, today]);
  const flow = f.before ? comparedWords(f.against) : f.range.from <= LAUNCH ? SINCE_LAUNCH : "Nothing earlier to compare with";
  const card = (label: string, now: number, was: number | null, gave?: number): Total => ({
    label,
    value: centsWords(now),
    note: gave ? `${flow}. You refunded ${centsWords(gave)} here, a Journal expense.` : flow,
    change: was !== null ? changePct(now, was) : undefined,
    against: f.against,
  });
  const items: Total[] = [
    card("Total Earning", f.total, f.totalBefore),
    ...INCOME_SOURCES.map((s) =>
      card(EARNING_WORD[s], f.now[s], f.before ? f.before[s] : null, s === "subscription" || s === "parts" ? refunded[s] : undefined),
    ),
  ];
  // Two rows of three, so six cards sit evenly (the Figma's one row of four left two sources out).
  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      <Totals label="What IDEEZA earned" items={items.slice(0, 3)} />
      <Totals label="What IDEEZA earned, more sources" items={items.slice(3)} />
    </div>
  );
}

// ── Earnings over time ───────────────────────────────────────────────────────

const daysBetween = (a: DayKey, b: DayKey) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / 86400000);

/** One line a source, in dollars: each day's earning, or a week's average day; null after today. */
export function earningLinesOf(period: Period, today: DayKey) {
  const points = pointsOf(period, today);
  const series = INCOME_SOURCES.map((s) => ({
    source: s,
    values: points.map((b) => {
      if (b.range.from > today) return null;
      const to = b.range.to < today ? b.range.to : today;
      return Math.round(sumsIn(s, { from: b.range.from, to }, today).earning / (daysBetween(b.range.from, to) + 1)) / 100;
    }),
  }));
  return { points, axis: bucketsOf(period, today), series, weekly: points.length > 0 && points[0].range.from !== points[0].range.to };
}

function EarningChart({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const bodyId = React.useId();
  const [open, setOpen] = React.useState(true);
  const f = React.useMemo(() => reportFiguresOf(period, today), [period, today]);
  const lines = React.useMemo(() => earningLinesOf(period, today), [period, today]);
  const flow = f.before ? comparedWords(f.against) : f.range.from <= LAUNCH ? SINCE_LAUNCH : "Nothing earlier to compare with";
  return (
    <section aria-labelledby={id} className={cn(CARD, !open && "gap-0")}>
      <Head id={id} title="Earnings over time">
        <IconButton
          hierarchy="ghost"
          size="md"
          aria-label={open ? "Fold the chart" : "Show the chart"}
          aria-expanded={open}
          aria-controls={bodyId}
          className={TAP}
          onClick={() => setOpen((o) => !o)}
          icon={<Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={20} />}
        />
      </Head>
      <div id={bodyId} className={cn("min-w-0 flex-col gap-8", open ? "flex" : "hidden")}>
        {open && (
          <>
            <Figure
              value={centsWords(f.total)}
              change={f.totalBefore !== null ? changePct(f.total, f.totalBefore) : undefined}
              against={f.against}
              note={`${flow}. Each line is what a source earned ${lines.weekly ? "on an average day of each week" : "each day"}.`}
            />
            <Legend items={INCOME_SOURCES.map((s) => ({ label: SOURCE_WORD[s], color: SOURCE_COLOR[s], value: centsWords(f.now[s]) }))} />
            <Lines
              label="Earnings over time"
              points={lines.points}
              axis={lines.axis}
              weekly={lines.weekly}
              series={lines.series.map((l) => ({ label: SOURCE_WORD[l.source], color: SOURCE_COLOR[l.source], values: l.values }))}
            />
          </>
        )}
      </div>
    </section>
  );
}

// The chart: several 2 px lines on the Dashboard's plot frame (its axis words, hairlines and bubble).
// The Dashboard's AreaChart draws one series; this draws each source's line, no wash under them (five
// washes would muddy each other), a hairline and a ringed dot on every line where the pointer is.

const W = 1000;
const H = 200;
type Line = { label: string; color: string; values: (number | null)[] };

/** A monotone curve through the points (Fritsch–Carlson), so a line never overshoots a value: the
 *  Dashboard's own curve (charts.tsx). */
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

/** An element's width, kept as it changes. */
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

function Lines({ label, points, axis, series, weekly }: { label: string; points: Bucket[]; axis: Bucket[]; series: Line[]; weekly: boolean }) {
  const known = series[0]?.values.filter((v) => v !== null).length ?? 0;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const { top, ticks } = axisOf(Math.max(0, ...all));
  const [active, setActive] = React.useState<number | null>(null);
  const plotRef = React.useRef<HTMLDivElement>(null);
  const [rowRef, rowWidth] = useWidth<HTMLDivElement>();
  const n = points.length;
  const pct = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const xOf = (i: number) => (pct(i) / 100) * W;
  const yOf = (v: number) => H - (v / top) * H;
  const at = (t: number) => `${100 - (t / top) * 100}%`;
  const last = Math.max(0, known - 1);
  const marks = axis.map((b) =>
    pct(
      Math.max(
        0,
        points.findIndex((p) => p.range.to >= b.range.from),
      ),
    ),
  );
  const widest = Math.max(0, ...axis.map((b) => b.label.length)) * 7 + 8;
  const every = rowWidth && axis.length ? Math.max(1, Math.ceil(widest / (rowWidth / axis.length))) : 1;

  const onKeyDown = (e: React.KeyboardEvent) => {
    const now = active ?? -1;
    const next =
      e.key === "ArrowRight"
        ? Math.min(last, now + 1)
        : e.key === "ArrowLeft"
          ? Math.max(0, now < 0 ? last : now - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) {
      if (e.key === "Escape") setActive(null);
      return;
    }
    e.preventDefault();
    setActive(next);
  };
  const pick = (clientX: number) => {
    const r = plotRef.current?.getBoundingClientRect();
    if (!r || n === 0 || known === 0) return;
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setActive(Math.min(last, Math.round(f * (n - 1))));
  };
  const highestAt = (i: number) => Math.max(0, ...series.map((s) => s.values[i] ?? 0));
  const money = (v: number) => centsWords(Math.round(v * 100));

  return (
    <figure className="m-0 flex min-w-0 flex-1 flex-col gap-3">
      {/* The plot with its axis words; 8 px over it so the top word stays inside the card. */}
      <div className="flex flex-1 gap-4 pt-4" style={{ minHeight: H + 8 }}>
        <div aria-hidden className="relative w-[44px] shrink-0">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-sm leading-sm tabular-nums text-text-tertiary"
              style={{ top: at(t) }}
            >
              {tickWords(t, true)}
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
          <div
            ref={plotRef}
            role="group"
            tabIndex={0}
            aria-label={`${label}: use the arrow keys to read each ${weekly ? "week" : "day"}`}
            onKeyDown={onKeyDown}
            onFocus={() => setActive((a) => a ?? (known ? 0 : null))}
            onBlur={() => setActive(null)}
            onPointerMove={(e) => pick(e.clientX)}
            onPointerDown={(e) => pick(e.clientX)}
            onPointerLeave={() => setActive(null)}
            className="absolute inset-0 touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-4 focus-visible:ring-offset-bg-surface"
          >
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
              {series.map((s) => {
                const vals = s.values.filter((v): v is number => v !== null);
                return (
                  <path
                    key={s.label}
                    d={smoothPath(
                      vals.map((_, i) => xOf(i)),
                      vals.map(yOf),
                    )}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </svg>
            {/* One day has no line to draw (Today): each source's point stands alone. */}
            {known === 1 &&
              active === null &&
              series.map((s) => (
                <span
                  key={s.label}
                  aria-hidden
                  className="absolute size-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{ left: `${pct(0)}%`, top: `${(yOf(s.values[0] ?? 0) / H) * 100}%`, background: s.color }}
                />
              ))}
            {active !== null && (
              <>
                <span aria-hidden className="absolute inset-y-0 w-px bg-border-strong" style={{ left: `${pct(active)}%` }} />
                {series.map((s) => (
                  <span
                    key={s.label}
                    aria-hidden
                    className="absolute size-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-solid border-[color:var(--color-bg-surface)]"
                    style={{ left: `${pct(active)}%`, top: `${(yOf(s.values[active] ?? 0) / H) * 100}%`, background: s.color }}
                  />
                ))}
                <ChartTip
                  title={weekly ? `${points[active].long}, an average day` : points[active].long}
                  rows={series.map((s) => ({ label: s.label, value: money(s.values[active] ?? 0), color: s.color }))}
                  className={cn(pct(active) < 15 ? "translate-x-0" : pct(active) > 85 ? "-translate-x-full" : "-translate-x-1/2", "mb-4")}
                  style={{ left: `${pct(active)}%`, bottom: `${Math.min(100, (highestAt(active) / top) * 100)}%` }}
                />
              </>
            )}
          </div>
        </div>
      </div>
      {/* The axis words where each day, week or month starts; every n-th one when they don't all fit. */}
      <div aria-hidden className="flex gap-4">
        <span className="w-[44px] shrink-0" />
        <div ref={rowRef} className="relative h-[16px] min-w-0 flex-1">
          {axis.map((b, i) => (
            <span
              key={`${b.label}-${i}`}
              className={cn("absolute top-0 -translate-x-1/2 whitespace-nowrap text-sm leading-sm text-text-tertiary", i % every !== 0 && "invisible")}
              style={{ left: `${marks[i]}%` }}
            >
              {b.label}
            </span>
          ))}
        </div>
      </div>
      {/* Every value for a screen reader, in a hidden box of its own. */}
      <div className="sr-only">
        <table>
          <caption>{weekly ? `${label}, an average day of each week` : label}</caption>
          <thead>
            <tr>
              <th scope="col">{weekly ? "Week" : "Day"}</th>
              {series.map((s) => (
                <th key={s.label} scope="col">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.slice(0, known).map((b, i) => (
              <tr key={b.long}>
                <th scope="row">{b.long}</th>
                {series.map((s) => (
                  <td key={s.label}>{money(s.values[i] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

// ── All Transactions ─────────────────────────────────────────────────────────

const SOURCE_OF = new Map(INCOME_SOURCES.map((s) => [SOURCE_WORD[s], s] as const));
/** The statuses a payment that went through can have (a failed one earned nothing: it isn't listed). */
const PAID: readonly TxStatus[] = ["success", "refunded"];
const STATUS_OF = new Map(PAID.map((s) => [TX_STATUS_WORD[s], s] as const));

const COLUMNS: readonly Column<ShownTx>[] = [
  {
    key: "date",
    label: "Date",
    cell: (x) => (
      <span className="flex flex-col whitespace-nowrap">
        <span className="tabular-nums text-text-primary">{dateWords(x.day)}</span>
        <span className="text-sm leading-sm tabular-nums text-text-tertiary">{timeWords(x.at)}</span>
      </span>
    ),
  },
  { key: "name", label: "Name", cell: (x) => <PersonCell person={personOf(x.person)} /> },
  { key: "source", label: "Source", cell: (x) => <span className="whitespace-nowrap">{SOURCE_WORD[x.source]}</span> },
  { key: "earning", label: "Earning Amount", numeric: true, cell: (x) => <AmountText x={x} cents={earnedOf(x)} /> },
  { key: "status", label: "Status", cell: (x) => <TxStatusBadge x={x} /> },
];

function Transactions({ today, period, range, store }: { today: DayKey; period: Period; range: DayRange; store: IncomeStore | null }) {
  const id = React.useId();
  const toast = usePostToast();
  const rows = useIncomeRows(INCOME_SOURCES, range, today, store);
  const paid = React.useMemo(() => (rows ? rows.filter((x) => x.shown !== "failed") : null), [rows]);
  const [filters, setFilters] = React.useState<TxFilters>(NO_TX_FILTERS);
  const shown = React.useMemo(() => (paid ? filterTx(paid, filters) : []), [paid, filters]);
  const resetKey = `${filters.q}|${filters.source}|${filters.status}|${filters.activity}|${range.from}|${range.to}`;
  const { page, setPage, pageCount, pageRows } = usePaged(shown, resetKey);
  const tx = useTxInAddress(store, today);
  // The row the address names may sit outside the period (a link): its dialogs still need it.
  const actionRows = React.useMemo(() => (paid && tx.row && !paid.some((x) => x.id === tx.row!.id) ? [...paid, tx.row] : paid), [paid, tx.row]);
  const { act, dialogs } = useTxActions({ rows: actionRows, today, onDetails: (x) => tx.open(x.id) });

  const download = (kind: ExportKind) => {
    const name = exportNameOf("report", today, kind);
    saveFile(exportFileOf(shown, "report", kind, range, today), kind, name);
    toast(`${name} is downloading: ${countWords(shown.length)} ${shown.length === 1 ? "payment" : "payments"}.`);
  };

  const filtered = filters.q.trim() !== "" || filters.source !== "all" || filters.status !== "all" || filters.activity !== "active";

  let body: React.ReactNode;
  if (!paid) body = <ListLoading />;
  else if (paid.length === 0)
    body = (
      <div className="flex justify-center py-16">
        <StateCard
          tone="empty"
          icon={<Icon icon={Invoice01Icon} size={32} />}
          title="No payments in this period"
          body={`Nothing went through in ${periodWords(period, range, today)}. Pick another period to see what IDEEZA earned.`}
        />
      </div>
    );
  else if (shown.length === 0)
    body = (
      <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
        <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
        {filtered && (
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_TX_FILTERS)}>
            Clear filters
          </Button>
        )}
      </div>
    );
  else
    body = (
      <>
        <DataTable<ShownTx>
          caption="All Transactions"
          columns={COLUMNS}
          rows={pageRows}
          rowKey={(x) => x.id}
          hrefOf={(x) => tx.hrefWith(x.id)}
          linkScroll={false}
          rowLabel={(x) => `${dateWords(x.day)}, ${personOf(x.person).name}, ${SOURCE_WORD[x.source]}, ${TX_STATUS_WORD[x.shown]}, view details`}
          menuOf={(x) => <TxMenu x={x} page="report" onAction={(a) => act(x, a)} />}
        />
        <Pager page={page} pageCount={pageCount} onChange={setPage} />
      </>
    );

  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="All Transactions" />
        <span className="text-sm leading-sm text-text-tertiary">
          {paid
            ? `${countWords(shown.length)} of ${countWords(paid.length)} ${paid.length === 1 ? "payment" : "payments"} that went through, newest first. Failed payments earned nothing and stay on their own pages.`
            : "Reading the payments…"}
        </span>
      </div>
      {paid && paid.length > 0 && <Toolbar filters={filters} onFilters={setFilters} canDownload={shown.length > 0} onDownload={download} />}
      {body}
      {tx.row && <TxDetails key={tx.row.id} x={tx.row} today={today} page="report" covered={!!dialogs} onClose={tx.close} onAction={(a) => act(tx.row!, a)} />}
      {dialogs}
    </section>
  );
}

function noMatchWords(f: TxFilters): string {
  const q = f.q.trim();
  const parts = [
    f.source !== "all" ? `from ${SOURCE_WORD[f.source]}` : null,
    f.status !== "all" ? `with the status ${TX_STATUS_WORD[f.status]}` : null,
    f.activity === "archived" ? "archived" : null,
  ].filter(Boolean);
  if (q) return `No payments match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""} in this period.`;
  return `No payments ${parts.join(", ")} in this period.`;
}

function Toolbar({
  filters,
  onFilters,
  canDownload,
  onDownload,
}: {
  filters: TxFilters;
  onFilters: (f: TxFilters) => void;
  canDownload: boolean;
  onDownload: (kind: ExportKind) => void;
}) {
  const set = <K extends keyof TxFilters>(k: K, v: TxFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the chips and Download on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by name, email or ID"
        aria-label="Search payments by name, email, transaction ID, plan, part, project or order"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Source type"
          mode="one"
          anyLabel="All"
          options={INCOME_SOURCES.map((s) => SOURCE_WORD[s])}
          value={filters.source === "all" ? null : SOURCE_WORD[filters.source]}
          onChange={(v) => set("source", (v ? SOURCE_OF.get(v) : undefined) ?? "all")}
          pickedLabel={(v) => `Source · ${v}`}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={PAID.map((s) => TX_STATUS_WORD[s])}
          value={filters.status === "all" ? null : TX_STATUS_WORD[filters.status]}
          onChange={(v) => set("status", (v ? STATUS_OF.get(v) : undefined) ?? "all")}
          pickedLabel={(v) => `Status · ${v}`}
        />
        <FilterMenu
          name="Activity Type"
          mode="one"
          anyLabel={ACTIVITY_WORD.active}
          options={[ACTIVITY_WORD.archived]}
          value={filters.activity === "archived" ? ACTIVITY_WORD.archived : null}
          onChange={(v) => set("activity", v ? "archived" : "active")}
          pickedLabel={(v) => `Activity · ${v}`}
        />
        <ExportMenu label="Download the payments shown" onExport={onDownload} disabled={!canDownload} />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function ListLoading() {
  return (
    <div aria-busy="true" aria-label="Loading the payments" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader
        title={REPORT_TITLE}
        description={DESCRIPTION}
        meta={<Badge tone="neutral">Sample payments</Badge>}
        actions={<Skeleton className="h-[40px] w-[200px] rounded-lg" />}
      />
      <div aria-busy="true" aria-label="Loading the report" className="flex flex-col gap-[var(--layout-gutter)]">
        <Skeleton className="h-[112px] w-full rounded-2xl" />
        <Skeleton className="h-[112px] w-full rounded-2xl" />
        <Skeleton className="h-[360px] w-full rounded-2xl" />
        <Skeleton className="h-[480px] w-full rounded-2xl" />
      </div>
    </>
  );
}
