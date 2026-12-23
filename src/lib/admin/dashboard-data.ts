// The Super Admin Dashboard's figures (Figma Super Admin V2 › Super Admin Dashboard, 59:2079).
//
// Prototype only. The platform a Super Admin watches (every creator, freelancer, manufacturer,
// order and token sale) is not in this browser, so the figures are sample ones. They are worked out
// from the calendar day, never at random on each load: every metric has a value per day from the
// platform's launch to today (nothing after today), and a bar, a total or a share is the sum of its
// days. So a week, its month and its year always agree, a filter changes the numbers in a way that
// holds up, and the page reads the same on every visit.
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, dayKey, weekEnd, weekStart, type DayKey, type DayRange } from "../blog/date-range";

/** The spans the Dashboard's period menu offers. "range" is a Date Range picked on the calendar. */
export type Span = "week" | "month" | "year";
/** The rest of Finance Analytics' Select Time list (Figma 16402:16819): All dates, Today, Last week, Last
 *  month, This quarter, Last quarter, Last year, Last 3 years, Last 5 years. This week, This month and
 *  This year are the Dashboard's spans. */
export type Preset = "all" | "today" | "last-week" | "last-month" | "quarter" | "last-quarter" | "last-year" | "3-years" | "5-years";
export const PRESETS: readonly Preset[] = ["all", "today", "last-week", "last-month", "quarter", "last-quarter", "last-year", "3-years", "5-years"];
export const isPreset = (s: string): s is Preset => (PRESETS as readonly string[]).includes(s);
export type Period = { span: Span | Preset } | { span: "range"; range: DayRange };

/** The day the sample platform opened: nothing is counted before it. */
export const LAUNCH: DayKey = "2025-01-01";

// ── Sample values per day ────────────────────────────────────────────────────

/** A metric's day: `base` a day at launch, growing `growth` a year, swinging `wave` over the year. */
type Metric = { base: number; growth: number; wave: number; phase: number };

const m = (base: number, growth = 0.6, wave = 0.18, phase = 0): Metric => ({ base, growth, wave, phase });

export const METRICS = {
  ordersActive: m(21, 0.6, 0.12, 2),
  ordersPending: m(34, 0.6, 0.12, 3),
  ordersComplete: m(40, 0.6, 0.12, 4),
  projOngoing: m(38, 0.8, 0.2, 5),
  projPending: m(36, 0.8, 0.2, 6),
  projSuccess: m(12, 0.8, 0.2, 7),
  projCancel: m(30, 0.6, 0.2, 8),
  idzDeployed: m(4600, 0.7, 0.15, 10),
  idzPurchased: m(3600, 0.7, 0.2, 11),
  cashIn: m(16000, 0.7, 0.15, 12),
  cashOut: m(11800, 0.6, 0.12, 13),
  webUsers: m(3100, 0.7, 0.25, 14),
  webProviders: m(640, 0.6, 0.25, 15),
  mobileUsers: m(4300, 0.9, 0.3, 16),
  fraudUsers: m(7, 0.3, 0.3, 17),
  fraudProviders: m(3, 0.3, 0.3, 18),
  newUsers: m(38, 0.8, 0.2, 19),
  newFreelancers: m(6, 0.6, 0.2, 20),
  newManufacturers: m(1.2, 0.5, 0.2, 21),
  appDownloads: m(44, 0.9, 0.25, 22),
  arVideos: m(120, 1.1, 0.25, 23),
  reelsViews: m(52000, 1.2, 0.3, 24),
  newInvestors: m(5, 0.4, 0.3, 25),
  fundsReceived: m(5200, 0.5, 0.3, 26),
  techTasks: m(16, 0.3, 0.15, 28),
  reports: m(15, 0.3, 0.2, 29),
  // Users › User Analytics (lib/admin/users-data.ts).
  ordersRejected: m(9, 0.5, 0.15, 30),
  // What the marketplace sells in a day, about: the ledger (market-ledger.ts) makes its sales from it. A page
  // that shows sales reads the ledger, never this.
  marketTarget: m(5200, 0.9, 0.25, 31),
  waitlistJoins: m(14, 0.9, 0.3, 33),
  successStories: m(0.35, 0.6, 0.3, 34),
  // Service Provider › Analytics (lib/admin/providers-data.ts): what freelancers and manufacturers were paid.
  freelanceEarning: m(6000, 0.8, 0.2, 36),
  mfgEarning: m(9000, 0.7, 0.18, 37),
  // Finance › Analytics (lib/admin/finance-data.ts): AI credit packs sold, and withdrawals asked for.
  creditSales: m(600, 1, 0.2, 38),
  payoutRequests: m(6, 0.7, 0.2, 39),
  // Finance › Income Sources (lib/admin/income.ts): premium parts and Agile Modules sold.
  partSales: m(420, 0.9, 0.22, 40),
} satisfies Record<string, Metric>;

export type MetricKey = keyof typeof METRICS;

/** FNV-1a: a stable number from a word. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A number in [0, 1) for a word: the same word, the same number. */
export function unit(word: string): number {
  let t = (hash(word) + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const DAY_MS = 86400000;
const daysBetween = (a: DayKey, b: DayKey) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / DAY_MS);

/** A metric's sample value on a day: 0 before launch and after today. */
export function dayValue(key: MetricKey, day: DayKey, today: DayKey): number {
  if (day < LAUNCH || day > today) return 0;
  const { base, growth, wave, phase } = METRICS[key];
  const t = daysBetween(LAUNCH, day);
  const season = 1 + wave * Math.sin((2 * Math.PI * t) / 365 + phase);
  const jitter = 0.7 + 0.6 * unit(`${key}:${day}`);
  return base * (1 + (growth * t) / 365) * season * jitter;
}

/** A metric's day without its day-to-day swing: what the day is worth on average. Costs paid by the
 *  month follow it, so they don't jump from one day to the next. */
export function trendValue(key: MetricKey, day: DayKey, today: DayKey): number {
  if (day < LAUNCH || day > today) return 0;
  const { base, growth, wave, phase } = METRICS[key];
  const t = daysBetween(LAUNCH, day);
  return base * (1 + (growth * t) / 365) * (1 + wave * Math.sin((2 * Math.PI * t) / 365 + phase));
}

/** The metric over a range, both days included, rounded to a whole number. */
export function sumOf(key: MetricKey, r: DayRange, today: DayKey): number {
  let total = 0;
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) total += dayValue(key, d, today);
  return Math.round(total);
}

/** Running totals from launch, one a day up to today, kept for the day they were worked out on: a
 *  figure "by a day" (everyone who had joined, the cash in the bank) is then one look, not a walk back to
 *  launch. Added in the same order sumOf adds, so the two agree to the last digit. */
const RUNNING = new Map<string, Float64Array>();

function runningOf(key: MetricKey, today: DayKey): Float64Array {
  const id = `${key}|${today}`;
  const hit = RUNNING.get(id);
  if (hit) return hit;
  const n = Math.max(0, daysBetween(LAUNCH, today) + 1);
  const out = new Float64Array(n);
  let total = 0;
  let d = LAUNCH;
  for (let i = 0; i < n; i++, d = addDays(d, 1)) out[i] = total += dayValue(key, d, today);
  if (RUNNING.size > 64) RUNNING.clear();
  RUNNING.set(id, out);
  return out;
}

/** The metric from launch to a day, both included, rounded to a whole number (sumOf from LAUNCH). */
export function sinceLaunchOf(key: MetricKey, day: DayKey, today: DayKey): number {
  if (day < LAUNCH) return 0;
  const run = runningOf(key, today);
  if (!run.length) return 0;
  return Math.round(run[Math.min(run.length - 1, daysBetween(LAUNCH, day))]);
}

// ── Periods and their buckets ────────────────────────────────────────────────

const monthStart = (k: DayKey) => dayKey(new Date(dateOf(k).getFullYear(), dateOf(k).getMonth(), 1));
const monthEnd = (k: DayKey) => dayKey(new Date(dateOf(k).getFullYear(), dateOf(k).getMonth() + 1, 0));
const yearStart = (k: DayKey) => `${dateOf(k).getFullYear()}-01-01`;
const yearEnd = (k: DayKey) => `${dateOf(k).getFullYear()}-12-31`;
const quarterStart = (k: DayKey) => dayKey(new Date(dateOf(k).getFullYear(), Math.floor(dateOf(k).getMonth() / 3) * 3, 1));
const quarterEnd = (k: DayKey) => dayKey(new Date(dateOf(k).getFullYear(), Math.floor(dateOf(k).getMonth() / 3) * 3 + 3, 0));
/** A day no earlier than launch: a span reaching back before IDEEZA opened starts the day it opened. */
const fromLaunch = (k: DayKey) => (k < LAUNCH ? LAUNCH : k);

/** The days a period covers: this week (Monday first), this month, this year, the range picked, or one
 *  of Finance's presets (a whole last week, month, quarter or year; the last 3 or 5 years up to today;
 *  everything since launch). */
export function rangeOf(p: Period, today: DayKey): DayRange {
  switch (p.span) {
    case "range":
      return p.range;
    case "week":
      return { from: weekStart(today), to: weekEnd(today) };
    case "month":
      return { from: monthStart(today), to: monthEnd(today) };
    case "year":
      return { from: yearStart(today), to: yearEnd(today) };
    case "today":
      return { from: today, to: today };
    case "last-week": {
      const from = addDays(weekStart(today), -7);
      return { from, to: addDays(from, 6) };
    }
    case "last-month": {
      const from = monthStart(addDays(monthStart(today), -1));
      return { from, to: monthEnd(from) };
    }
    case "quarter":
      return { from: quarterStart(today), to: quarterEnd(today) };
    case "last-quarter": {
      const from = quarterStart(addDays(quarterStart(today), -1));
      return { from, to: quarterEnd(from) };
    }
    case "last-year": {
      const from = yearStart(addDays(yearStart(today), -1));
      return { from, to: yearEnd(from) };
    }
    case "3-years":
      return { from: fromLaunch(addDays(yearsBack(today, 3), 1)), to: today };
    case "5-years":
      return { from: fromLaunch(addDays(yearsBack(today, 5), 1)), to: today };
    case "all":
      return { from: LAUNCH, to: today };
  }
}

/** What a card counts for the Dashboard's one period, and what its change is against. `now` is the
 *  period's days up to today (a period that has not begun counts nothing); `before` is the same days one
 *  span earlier: this week so far against the same weekdays last week, this month so far against the
 *  same days of last month, this year so far against the same dates last year, and a picked range
 *  against as many days just before it. `against` names that for the card's caption. */
export function comparedOf(p: Period, today: DayKey): { now: DayRange; before: DayRange; against: string } {
  const r = rangeOf(p, today);
  const now = { from: r.from, to: r.to < today ? r.to : today < r.from ? r.from : today };
  const extra = daysBetween(now.from, now.to);
  if (p.span === "week") return { now, before: { from: addDays(now.from, -7), to: addDays(now.to, -7) }, against: "the same days last week" };
  if (p.span === "month") {
    const from = monthStart(addDays(now.from, -1));
    const to = addDays(from, extra);
    return { now, before: { from, to: to < monthEnd(from) ? to : monthEnd(from) }, against: "the same days last month" };
  }
  if (p.span === "year") return { now, before: { from: lastYear(now.from), to: lastYear(now.to) }, against: "the same days last year" };
  if (p.span === "today") return { now, before: { from: addDays(now.from, -1), to: addDays(now.from, -1) }, against: "yesterday" };
  if (p.span === "last-week") return { now, before: { from: addDays(now.from, -7), to: addDays(now.to, -7) }, against: "the week before" };
  if (p.span === "last-month") {
    const from = monthStart(addDays(now.from, -1));
    return { now, before: { from, to: monthEnd(from) }, against: "the month before" };
  }
  if (p.span === "quarter") {
    const from = quarterStart(addDays(now.from, -1));
    const to = addDays(from, extra);
    return { now, before: { from, to: to < quarterEnd(from) ? to : quarterEnd(from) }, against: "the same days last quarter" };
  }
  if (p.span === "last-quarter") {
    const from = quarterStart(addDays(now.from, -1));
    return { now, before: { from, to: quarterEnd(from) }, against: "the quarter before" };
  }
  if (p.span === "last-year") return { now, before: { from: lastYear(now.from), to: lastYear(now.to) }, against: "the year before" };
  return {
    now,
    before: { from: addDays(now.from, -(extra + 1)), to: addDays(now.from, -1) },
    against: extra === 0 ? "the day before" : `the ${extra + 1} days before`,
  };
}

/** Whether a period has anything to be compared with: not when the days before it all come before
 *  launch (All dates, or the last 3 years while IDEEZA is younger than that). */
export const comparableOf = (p: Period, today: DayKey) => comparedOf(p, today).before.to >= LAUNCH;

/** The same date `n` years earlier (February 29 becomes the 28th). */
function yearsBack(k: DayKey, n: number): DayKey {
  const d = dateOf(k);
  const days = new Date(d.getFullYear() - n, d.getMonth() + 1, 0).getDate();
  return dayKey(new Date(d.getFullYear() - n, d.getMonth(), Math.min(d.getDate(), days)));
}
const lastYear = (k: DayKey) => yearsBack(k, 1);

const MONTH = new Intl.DateTimeFormat("en-US", { month: "short" });
const MONTH_LONG = new Intl.DateTimeFormat("en-US", { month: "long" });
const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const DAY_LONG = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const shortDay = (k: DayKey) => `${MONTH.format(dateOf(k))} ${dateOf(k).getDate()}`;
const longDay = (k: DayKey) => `${MONTH_LONG.format(dateOf(k))} ${dateOf(k).getDate()}`;

/** "December 1 – December 31, 2026", the date pill's words (the Figma's "March 12 - March 27, 2025");
 *  the year twice when the range crosses one. */
export function rangeWords(r: DayRange): string {
  const a = dateOf(r.from).getFullYear();
  const b = dateOf(r.to).getFullYear();
  if (r.from === r.to) return `${longDay(r.from)}, ${b}`;
  if (a !== b) return `${longDay(r.from)}, ${a} – ${longDay(r.to)}, ${b}`;
  return `${longDay(r.from)} – ${longDay(r.to)}, ${b}`;
}

/** One bar group or one point on the x-axis: its short label, the words a tooltip reads, its days. */
export type Bucket = { label: string; long: string; range: DayRange };

function dayBuckets(r: DayRange, label: (k: DayKey) => string): Bucket[] {
  const out: Bucket[] = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) out.push({ label: label(d), long: DAY_LONG.format(dateOf(d)), range: { from: d, to: d } });
  return out;
}

function weekBuckets(r: DayRange): Bucket[] {
  const out: Bucket[] = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 7)) {
    const to = addDays(d, 6) < r.to ? addDays(d, 6) : r.to;
    const sameMonth = dateOf(d).getMonth() === dateOf(to).getMonth();
    const label = d === to ? shortDay(d) : sameMonth ? `${shortDay(d)}–${dateOf(to).getDate()}` : `${shortDay(d)}–${shortDay(to)}`;
    out.push({ label, long: `${longDay(d)} – ${longDay(to)}, ${dateOf(to).getFullYear()}`, range: { from: d, to } });
  }
  return out;
}

function monthBuckets(r: DayRange): Bucket[] {
  const out: Bucket[] = [];
  const crossesYear = dateOf(r.from).getFullYear() !== dateOf(r.to).getFullYear();
  for (let d = r.from; d <= r.to; d = addDays(monthEnd(d), 1)) {
    const to = monthEnd(d) < r.to ? monthEnd(d) : r.to;
    const year = dateOf(d).getFullYear();
    const label = crossesYear ? `${MONTH.format(dateOf(d))} ${String(year).slice(2)}` : MONTH.format(dateOf(d));
    out.push({ label, long: `${MONTH_LONG.format(dateOf(d))} ${year}`, range: { from: d, to } });
  }
  return out;
}

/** A bar chart's groups for a period: a week by day, a month by week, a year by month, a range by
 *  day up to two weeks, by week up to fourteen, else by month. */
export function bucketsOf(p: Period, today: DayKey): Bucket[] {
  const r = rangeOf(p, today);
  if (p.span === "week") return dayBuckets(r, (k) => WEEKDAY.format(dateOf(k)));
  if (p.span === "month") return weekBuckets(r);
  if (p.span === "year") return monthBuckets(r);
  // A range, and Finance's presets, by their length.
  const days = daysBetween(r.from, r.to) + 1;
  if (days <= 14) return dayBuckets(r, shortDay);
  if (days <= 98) return weekBuckets(r);
  return monthBuckets(r);
}

/** An area chart's points: one a day up to four months, else one a week (a year's line keeps its
 *  shape, as the Figma's does); the x-axis names the bar chart's buckets. */
export function pointsOf(p: Period, today: DayKey): Bucket[] {
  const r = rangeOf(p, today);
  const days = daysBetween(r.from, r.to) + 1;
  return days <= 124 ? dayBuckets(r, shortDay) : weekBuckets(r);
}

/** A metric per bucket. */
export const valuesOf = (key: MetricKey, buckets: Bucket[], today: DayKey) => buckets.map((b) => sumOf(key, b.range, today));

/** A metric's average day over a range's days up to today, or null when none of them has come yet:
 *  an activity line ends at today (not in a drop to 0) and a week cut by today reads as a whole one. */
export function dailyAverageOf(key: MetricKey, r: DayRange, today: DayKey): number | null {
  const to = r.to < today ? r.to : today;
  if (to < r.from) return null;
  return Math.round(sumOf(key, { from: r.from, to }, today) / (daysBetween(r.from, to) + 1));
}

/** A line's points: each bucket's average day, null after today. */
export const averagesOf = (key: MetricKey, buckets: Bucket[], today: DayKey) => buckets.map((b) => dailyAverageOf(key, b.range, today));

// ── Numbers as the page writes them ─────────────────────────────────────────

const COUNT = new Intl.NumberFormat("en-US");

/** "23,251". */
export const countWords = (n: number) => COUNT.format(Math.round(n));
/** "$1,293,562": en-US grouping (the Figma's "$12,93,562" grouped by lakh); "−$3,961" below nothing
 *  (a day when more money went out than came in), the minus before the dollar sign. */
export const moneyWords = (n: number) => `${Math.round(n) < 0 ? "\u2212" : ""}$${COUNT.format(Math.abs(Math.round(n)))}`;

/** An axis tick: in full under 10,000, else compact ("100K", "2.5M"). */
export function tickWords(n: number, money = false): string {
  const sign = money ? "$" : "";
  if (n < 10000) return `${sign}${COUNT.format(n)}`;
  if (n < 1e6) return `${sign}${trim(n / 1e3)}K`;
  if (n < 1e9) return `${sign}${trim(n / 1e6)}M`;
  return `${sign}${trim(n / 1e9)}B`;
}
const trim = (n: number) => String(Math.round(n * 10) / 10);

/** A big figure written short when it runs long: "23.3M" (the Figma's "23,251 M" reels views). */
export function shortWords(n: number): string {
  return n < 1e6 ? countWords(n) : tickWords(n);
}

/** A linear axis from 0 with four even steps of a round size (1, 2, 2.5 or 5 × 10ⁿ). The Figma's
 *  axis read 0K · 10K · 100K · 200K at even spacing, which no data can sit on. */
export function axisOf(max: number): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 4, ticks: [0, 1, 2, 3, 4] };
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * p).find((s) => s >= raw) ?? 10 * p;
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) };
}

/** Whole-number shares that add up to 100 (largest remainder). */
export function sharesOf(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / total) * 100);
  const out = exact.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/** Split a whole number by weights into whole numbers that add up to it (largest remainder). */
export function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/** The change from one figure to the next, in whole percent (0 when there was nothing before). */
export const changeOf = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : 0);

// ── The cards ────────────────────────────────────────────────────────────────

export type Slice = { label: string; value: number; share: number };
export type PartsFigures = { value: number; change: number; slices: Slice[] };


export const slicesOf = (parts: [string, number][]): Slice[] => {
  const shares = sharesOf(parts.map(([, v]) => v));
  return parts.map(([label, value], i) => ({ label, value: Math.round(value), share: shares[i] }));
};

/** Everyone of a kind who had joined by the end of a range. */
export const joinedBy = (key: MetricKey, end: DayKey, today: DayKey, start = 0) => start + sinceLaunchOf(key, end, today);

export type People = "user" | "freelancer" | "manufacturer";

/** Everyone of a kind who had joined by a range's last day, each in one group: who joined in the range,
 *  who had joined before and came back in it, and who had joined before and didn't come. The Users page's
 *  User Overview reads the same groups, so the two pages agree. */
export function peopleGroupsOf(kind: People, r: DayRange, today: DayKey) {
  const key = PEOPLE_KEY[kind];
  const total = peopleBy(kind, r.to, today);
  const fresh = sumOf(key, r, today);
  const back = Math.round((total - fresh) * (0.42 + 0.16 * unit(`${kind}:${r.from}:${r.to}`)));
  return { total, fresh, back, away: total - fresh - back };
}

/** The users who had joined before the sample counts begin (the Dashboard's "Total user" counts them). */
export const USERS_AT_LAUNCH = 1200;

/** Who joins each day, and how many of each kind were there before the sample counts begin. */
const PEOPLE_KEY: Record<People, MetricKey> = { user: "newUsers", freelancer: "newFreelancers", manufacturer: "newManufacturers" };
const PEOPLE_AT_LAUNCH: Record<People, number> = { user: USERS_AT_LAUNCH, freelancer: 140, manufacturer: 24 };

/** Everyone of a kind who had joined by a day: the cards' whole, and what a demography map splits. */
export const peopleBy = (kind: People, day: DayKey, today: DayKey) => joinedBy(PEOPLE_KEY[kind], day, today, PEOPLE_AT_LAUNCH[kind]);

/** User · Freelancer · Manufacturer: everyone who had joined by the period's last day so far, split into
 *  who joined in it, who came back in it (Recurring, the Service Provider Analytics Figma's word; the
 *  Dashboard's provider cards had said Active for the same people), and who didn't come; the change is
 *  against `before`. */
export function peopleCard(kind: People, p: Period, today: DayKey): PartsFigures {
  const { now, before } = comparedOf(p, today);
  const g = peopleGroupsOf(kind, now, today);
  return {
    value: g.total,
    change: changeOf(g.total, peopleGroupsOf(kind, before, today).total),
    slices: slicesOf([["New", g.fresh], ["Recurring", g.back], ["Inactive", g.away]]),
  };
}

// IDEEZA's own people (the teams, Total Employees and the technicians) are Payroll's staff:
// lib/admin/payroll.ts staffOf / employeesCard.

/** Split a figure by sample weights that move a little from span to span: whole parts that add up to it. */
function weighted(word: string, total: number, parts: [string, number][]): Slice[] {
  const split = apportion(Math.round(total), parts.map(([, w], i) => w * (0.85 + 0.3 * unit(`${word}:${i}`))));
  return slicesOf(parts.map(([label], i) => [label, split[i]]));
}

/** Technician Activity · Employee Activity · Task Completion Rate · Report Activities, for the period.
 *  Employee Activity counts the `employees` working today (Payroll's staff). */
export function teamCard(kind: "technician" | "employee" | "tasks" | "reports", p: Period, today: DayKey, employees = 0): PartsFigures {
  const { now, before } = comparedOf(p, today);
  const word = `${kind}:${now.from}:${now.to}`;
  if (kind === "employee") {
    // Everyone is counted once: present, on leave or away, on an average working day of the span.
    return { value: employees, change: 0, slices: weighted(word, employees, [["Present", 0.82], ["On Leave", 0.11], ["Absent", 0.07]]) };
  }
  const key: MetricKey = kind === "reports" ? "reports" : "techTasks";
  const value = sumOf(key, now, today) * (kind === "tasks" ? 1.3 : 1);
  const was = sumOf(key, before, today) * (kind === "tasks" ? 1.3 : 1);
  const parts: [string, number][] =
    kind === "technician"
      ? [["Assigned", 0.3], ["In Progress", 0.25], ["Completed", 0.35], ["Overdue", 0.1]]
      : kind === "tasks"
        ? [["Completed", 0.72], ["In Progress", 0.12], ["Pending", 0.1], ["Overdue", 0.06]]
        : [["New", 0.35], ["Closed", 0.45], ["Open", 0.2]];
  return { value: Math.round(value), change: changeOf(value, was), slices: weighted(word, value, parts) };
}

const PROJECT_STATES: [string, MetricKey][] = [
  ["On Going", "projOngoing"],
  ["Pending", "projPending"],
  ["Success", "projSuccess"],
  ["Cancel", "projCancel"],
];

/** Every project created since launch (Users › Projects & Products lists samples of them). */
export const projectsCreatedOf = (today: DayKey) => PROJECT_STATES.reduce((a, [, k]) => a + sumOf(k, { from: LAUNCH, to: today }, today), 0);

export type BarCard = { value: number; change: number; bars: Slice[] };

/** Total Projects Created: the period's projects by where they stand. */
export function projectsCard(p: Period, today: DayKey): BarCard {
  const { now: last, before } = comparedOf(p, today);
  const now = PROJECT_STATES.map(([label, k]) => [label, sumOf(k, last, today)] as [string, number]);
  const total = now.reduce((a, [, v]) => a + v, 0);
  const was = PROJECT_STATES.reduce((a, [, k]) => a + sumOf(k, before, today), 0);
  return { value: total, change: changeOf(total, was), bars: slicesOf(now) };
}

/** How many days an order placed that long ago can still be waiting or being made; older ones are done. */
const ORDER_OPEN_DAYS = 14;

/** The orders freelancers and manufacturers got in a range, each where it stands today: the last two
 *  weeks' orders still pending or in progress, every order before them complete, and the rejected ones.
 *  The four add up to the total. The Dashboard's tiles and Service Provider Dynamics, User Analytics'
 *  Order Overview and Service Provider Analytics all read this, so an order never reads two ways. */
export function orderStatesIn(r: DayRange, today: DayKey) {
  const open = addDays(today, 1 - ORDER_OPEN_DAYS);
  const recent = { from: r.from > open ? r.from : open, to: r.to };
  const pending = sumOf("ordersPending", recent, today);
  const inProgress = sumOf("ordersActive", recent, today);
  const went = sumOf("ordersActive", r, today) + sumOf("ordersPending", r, today) + sumOf("ordersComplete", r, today);
  const rejected = sumOf("ordersRejected", r, today);
  return { total: went + rejected, pending, inProgress, complete: went - pending - inProgress, rejected };
}

/** Every order since launch, where it stands today. */
export const orderStatesOf = (today: DayKey) => orderStatesIn({ from: LAUNCH, to: today }, today);

/** The tiles: totals since launch, and the change of each footer total over the last month. */
export function tilesOf(today: DayKey) {
  const all = { from: LAUNCH, to: today };
  const monthAgo = { from: LAUNCH, to: addDays(today, -30) };
  const grown = (key: MetricKey, start = 0) => changeOf(start + sumOf(key, all, today), start + sumOf(key, monthAgo, today));
  const orders = orderStatesOf(today);
  return {
    orders: orders.total,
    activeOrders: orders.inProgress,
    finishedOrders: orders.complete,
    appDownloads: sumOf("appDownloads", all, today),
    activeAppUsers: Math.round(sumOf("mobileUsers", { from: addDays(today, -29), to: today }, today) / 30),
    arVideos: sumOf("arVideos", all, today),
    reelsViews: sumOf("reelsViews", all, today),
    investors: { value: 40 + sumOf("newInvestors", all, today), change: grown("newInvestors", 40) },
    funds: { value: sumOf("fundsReceived", all, today), change: grown("fundsReceived") },
    users: { value: USERS_AT_LAUNCH + sumOf("newUsers", all, today), change: grown("newUsers", USERS_AT_LAUNCH) },
  };
}

/** A chart's series over a period's buckets. */
export type Series = { label: string; key: MetricKey; values: number[] };

export function seriesOf(keys: [string, MetricKey][], buckets: Bucket[], today: DayKey): Series[] {
  return keys.map(([label, key]) => ({ label, key, values: valuesOf(key, buckets, today) }));
}

/** The whole period's total of a metric. */
export const periodTotal = (key: MetricKey, p: Period, today: DayKey) => sumOf(key, rangeOf(p, today), today);
