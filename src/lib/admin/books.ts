// What IDEEZA's books say over any days: revenue by source, costs, profit, and the cash in the bank. Finance ›
// Analytics, the Dashboard (Total Revenue, Cashflow) and User Analytics (IDEEZA earning) read their money
// here, from the same postings as Profit & Loss and the Balance Sheet (lib/admin/ledger.ts), so an entry the
// admin posts, a refund or a payroll moves every page at once.
//
//   • Revenue is every income account, less what was handed back (Discounts / refunds given); expense every
//     cost account. Net income is the one less the other: Profit & Loss' last line.
//   • A source's revenue is its account, less the refunds of its own payments (a refund made on Income
//     Sources names the payment). Income with no source (Other income, a cash back) is in the total only.
//   • Money in and out are Cash in Bank's debits and credits, so they always add up to the change in the
//     cash balance. The opening balance is neither.
//
// Each day is added up once for a set of postings. Relative imports only (node:test loads this).

import { addDays, dateOf, type DayKey, type DayRange } from "../blog/date-range";
import { CASHBACK_ACCOUNT, CLASS_OF_KIND, type Account } from "./accounts";
import { bucketsOf, comparedOf, LAUNCH, pointsOf, slicesOf, type Bucket, type Period, type Slice } from "./dashboard-data";
import { CASH, cardsOf, platformOf, SOURCES, type Line, type PlatformFigures, type Source } from "./finance-data";
import type { Entry } from "./journal";
import type { Posting } from "./ledger";

/** The books as a page has them (useBooks): the postings, the accounts, and today. */
export type BooksOf = { postings: readonly Posting[]; chart: readonly Account[]; today: DayKey };

const ACCOUNT_OF: Record<Source, string> = {
  Subscription: "Subscription revenue",
  "AI Credit": "AI credit revenue",
  "Premium parts": "Premium parts revenue",
  "Marketplace fee": "Marketplace fee revenue",
  "Freelance fee": "Freelance fee revenue",
};
const SOURCE_OF_ACCOUNT = new Map(SOURCES.map((s) => [ACCOUNT_OF[s], s] as const));
/** The letter a payment's ID carries (income.ts: "TXN-261220-S12"). */
const SOURCE_OF_LETTER: Record<string, Source> = { S: "Subscription", C: "AI Credit", P: "Premium parts", F: "Freelance fee", M: "Marketplace fee" };

/** A day in cents. */
type Day = { revenue: number; expense: number; costOfRevenue: number; sources: Partial<Record<Source, number>>; costs: Map<string, number>; cashIn: number; cashOut: number };
type Days = { days: Map<DayKey, Day>; cash: Map<DayKey, number> };

const cache = new WeakMap<readonly Posting[], Days>();

/** The payment a refund's entry names, or its reversing entry's. */
function refundOf(e: Entry | null, byId: ReadonlyMap<string, Entry>): Source | null {
  const form = e?.form ?? (e?.reverses ? byId.get(e.reverses.id)?.form : null);
  const letter = form?.kind === "expense" ? /^TXN-\d{6}-([SCPFM])/.exec(form.ref)?.[1] : undefined;
  return letter ? SOURCE_OF_LETTER[letter] : null;
}

function daysOf(b: BooksOf): Days {
  const hit = cache.get(b.postings);
  if (hit) return hit;
  const accounts = new Map(b.chart.map((a) => [a.name, a] as const));
  const byId = new Map<string, Entry>();
  for (const p of b.postings) if (p.entry) byId.set(p.entry.id, p.entry);
  const days = new Map<DayKey, Day>();
  const moved = new Map<DayKey, number>();
  let before = 0;
  for (const p of b.postings) {
    if (p.account === CASH) {
      if (p.day < LAUNCH) before += p.debit - p.credit;
      else moved.set(p.day, (moved.get(p.day) ?? 0) + p.debit - p.credit);
    }
    if (!p.entry) continue;
    let d = days.get(p.day);
    if (!d) days.set(p.day, (d = { revenue: 0, expense: 0, costOfRevenue: 0, sources: {}, costs: new Map(), cashIn: 0, cashOut: 0 }));
    if (p.account === CASH) {
      d.cashIn += p.debit;
      d.cashOut += p.credit;
    }
    const a = accounts.get(p.account);
    const cls = a ? CLASS_OF_KIND[a.kind] : null;
    if (a && cls === "income") {
      const v = p.credit - p.debit;
      d.revenue += v;
      const source = SOURCE_OF_ACCOUNT.get(a.name) ?? (a.name === CASHBACK_ACCOUNT ? refundOf(p.entry, byId) : null);
      if (source) d.sources[source] = (d.sources[source] ?? 0) + v;
    } else if (a && cls === "expense") {
      const v = p.debit - p.credit;
      d.expense += v;
      if (a.kind === "Cost of revenue") d.costOfRevenue += v;
      d.costs.set(a.name, (d.costs.get(a.name) ?? 0) + v);
    }
  }
  const cash = new Map<DayKey, number>();
  let held = before;
  for (let d = LAUNCH; d <= b.today; d = addDays(d, 1)) cash.set(d, (held += moved.get(d) ?? 0));
  const out = { days, cash };
  cache.set(b.postings, out);
  return out;
}

function each(b: BooksOf, r: DayRange, f: (d: Day) => void) {
  const { days } = daysOf(b);
  const to = r.to < b.today ? r.to : b.today;
  for (let d = r.from < LAUNCH ? LAUNCH : r.from; d <= to; d = addDays(d, 1)) {
    const x = days.get(d);
    if (x) f(x);
  }
}

/** What IDEEZA earned in a range, less refunds, in dollars to the cent: in all, and by source. */
export function revenueIn(b: BooksOf, r: DayRange): { total: number; parts: Record<Source, number> } {
  let total = 0;
  const cents = Object.fromEntries(SOURCES.map((s) => [s, 0])) as Record<Source, number>;
  each(b, r, (d) => {
    total += d.revenue;
    for (const s of SOURCES) cents[s] += d.sources[s] ?? 0;
  });
  return { total: total / 100, parts: Object.fromEntries(SOURCES.map((s) => [s, cents[s] / 100])) as Record<Source, number> };
}

/** What users paid IDEEZA in a range (Users Cashflow's IDEEZA earning): plans, credits, premium parts
 *  and the marketplace fee. */
export function ideezaEarningIn(b: BooksOf, r: DayRange): number {
  const { parts } = revenueIn(b, r);
  return Math.round((parts.Subscription + parts["AI Credit"] + parts["Premium parts"] + parts["Marketplace fee"]) * 100) / 100;
}

/** Everything IDEEZA has earned since launch (the Dashboard's Total Revenue). */
export const revenueSinceLaunchIn = (b: BooksOf) => revenueIn(b, { from: LAUNCH, to: b.today }).total;

/** What IDEEZA spent in a range, by cost account, in dollars to the cent. */
export function expensesIn(b: BooksOf, r: DayRange): { total: number; costOfRevenue: number; parts: [string, number][] } {
  let total = 0;
  let costOfRevenue = 0;
  const costs = new Map<string, number>();
  each(b, r, (d) => {
    total += d.expense;
    costOfRevenue += d.costOfRevenue;
    d.costs.forEach((v, name) => costs.set(name, (costs.get(name) ?? 0) + v));
  });
  return { total: total / 100, costOfRevenue: costOfRevenue / 100, parts: [...costs].filter(([, v]) => v !== 0).map(([name, v]) => [name, v / 100]) };
}

/** Money into and out of Cash in Bank in a range, in dollars. */
export function cashflowIn(b: BooksOf, r: DayRange): { in: number; out: number } {
  let cashIn = 0;
  let cashOut = 0;
  each(b, r, (d) => {
    cashIn += d.cashIn;
    cashOut += d.cashOut;
  });
  return { in: cashIn / 100, out: cashOut / 100 };
}

/** Cash in the bank at the end of a day: the Balance Sheet's Cash in Bank. */
export function cashOn(b: BooksOf, day: DayKey): number {
  const end = day > b.today ? b.today : day;
  return (daysOf(b).cash.get(end) ?? 0) / 100;
}

// ── Finance › Analytics ──────────────────────────────────────────────────────

export type FinanceFigures = PlatformFigures & {
  revenue: number;
  expense: number;
  netIncome: number;
  /** Cash in the bank on the range's last day so far. */
  cash: number;
  /** Percent, whole. */
  grossMargin: number;
  netMargin: number;
  withdrawalFees: number;
};

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Every card's figure for a range. */
export function financeOf(b: BooksOf, r: DayRange): FinanceFigures {
  const revenue = revenueIn(b, r).total;
  const cost = expensesIn(b, r);
  const netIncome = Math.round((revenue - cost.total) * 100) / 100;
  return {
    ...platformOf(r, b.today),
    revenue,
    expense: cost.total,
    netIncome,
    cash: cashOn(b, r.to),
    grossMargin: pct(revenue - cost.costOfRevenue, revenue),
    netMargin: pct(netIncome, revenue),
    withdrawalFees: cost.parts.find(([name]) => name === "Withdrawal fees")?.[1] ?? 0,
  };
}

export const financeCardsOf = (b: BooksOf, p: Period) => cardsOf(p, b.today, (r) => financeOf(b, r));

/** One source's revenue as an average day, each day or week, ending at today: a week cut by today
 *  reads as a whole one instead of dropping. */
export function sourceLineOf(b: BooksOf, source: Source, p: Period): Line {
  const points = pointsOf(p, b.today);
  return {
    points,
    axis: bucketsOf(p, b.today),
    values: points.map((x) => {
      if (x.range.from > b.today) return null;
      const to = x.range.to < b.today ? x.range.to : b.today;
      const days = Math.round((dateOf(to).getTime() - dateOf(x.range.from).getTime()) / 86400000) + 1;
      return Math.round(revenueIn(b, { from: x.range.from, to }).parts[source] / days);
    }),
  };
}

/** A source's revenue in the period, and its share of all of it in percent. */
export function sourceShareOf(b: BooksOf, source: Source, p: Period): { value: number; pct: number } {
  const all = revenueIn(b, comparedOf(p, b.today).now);
  const known = SOURCES.reduce((a, s) => a + all.parts[s], 0);
  const slices = slicesOf([...SOURCES.map((s) => [s, Math.max(0, all.parts[s])] as [string, number]), ["Other", Math.max(0, all.total - known)]]);
  return { value: all.parts[source], pct: slices.find((x) => x.label === source)?.share ?? 0 };
}

/** Revenue, expense and net profit per bucket. */
export function profitBarsOf(b: BooksOf, p: Period): { buckets: Bucket[]; revenue: number[]; expense: number[]; profit: number[] } {
  const buckets = bucketsOf(p, b.today);
  const revenue = buckets.map((x) => revenueIn(b, x.range).total);
  const expense = buckets.map((x) => expensesIn(b, x.range).total);
  return { buckets, revenue, expense, profit: revenue.map((v, i) => Math.round((v - expense[i]) * 100) / 100) };
}

/** Expense Breakdown: the period's costs, a share each, the largest first. */
export function expenseSlicesOf(b: BooksOf, p: Period): Slice[] {
  return slicesOf(expensesIn(b, comparedOf(p, b.today).now).parts).sort((x, y) => y.value - x.value);
}

/** The Cashflow card: money in and out per bucket. */
export function cashflowBarsOf(b: BooksOf, p: Period) {
  const buckets = bucketsOf(p, b.today);
  const flows = buckets.map((x) => cashflowIn(b, x.range));
  const total = cashflowIn(b, comparedOf(p, b.today).now);
  return { buckets, moneyIn: flows.map((f) => f.in), moneyOut: flows.map((f) => f.out), total };
}
