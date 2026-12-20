// Finance › Analytics's figures (Figma Super Admin V2 › Finance Analytics — States (Finance Spec),
// 16420:24636).
//
// Prototype only, worked out the Dashboard's way (lib/admin/dashboard-data.ts): from the calendar day,
// never at random, so the page reads the same on every visit. What IDEEZA earns is what the creator side
// charges for: plans (Subscription), AI credit packs, premium parts and Agile Modules, the 2.5% marketplace
// fee and the 10% freelance fee. Each is the sum of Income Sources' rows (lib/admin/income.ts), one a
// payment, so a day's revenue there and here is the same money. Send to Manufacture takes no fee, so
// manufacturing earns IDEEZA nothing.
//
// The same figure reads the same on every page:
//   • Total Revenue since launch is the Dashboard's Total Revenue.
//   • Subscription + AI Credit + Marketplace fee is Users Cashflow's IDEEZA earning, and GMV its Users'
//     sales; Freelance fee is Service Provider Analytics' IDEEZA fees.
//   • Active Subscribers are User Analytics' Tinkerer, Builder and Disruptor users; MRR is their plans'
//     prices (Plan & pricing's), some paid by the year at its 20% off.
//   • Cashflow is the Dashboard's Money in and Money out, and the cash in the bank follows them.
//   • Withdrawal Fees are what payout providers charge IDEEZA for the creators' withdrawals: Get paid
//     tells a creator the fee is $0.00, so IDEEZA pays it.
//   • Payroll expenses are Payroll's payslips (lib/admin/payroll.ts): a month's salaries spread over its
//     days here, and paid on its last day in the books.
// Parts add up: Total Revenue is its five sources, Total Expense its nine costs, Net Income the one less
// the other, and the payouts asked for are the cancelled, the ones on their way and the sent.
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, type DayKey, type DayRange } from "../blog/date-range";
import { priceOf, type PlanTier } from "../create/plans";
import { IDEEZA_FEE_BPS } from "../market/fee";
import { monthKeyOf, monthTotalsOf, payrollDayOf } from "./payroll";
import {
  bucketsOf,
  comparableOf,
  comparedOf,
  dayValue,
  LAUNCH,
  moneyWords,
  pointsOf,
  slicesOf,
  sumOf,
  trendValue,
  unit,
  type Bucket,
  type Period,
  type Preset,
  type Slice,
  type Span,
} from "./dashboard-data";
import { sumsIn, YEARLY_SHARE, type IncomeSource } from "./income";
import { planCountsOn } from "./users-data";

// ── Select Time ──────────────────────────────────────────────────────────────

/** The Figma's Select Time list (16402:16819), in its order and one casing; its Custom Date Range is the
 *  calendar every admin page has. This week, This month and This year are the Dashboard's spans. */
export const FINANCE_PERIODS: readonly { span: Span | Preset; label: string }[] = [
  { span: "all", label: "All dates" },
  { span: "today", label: "Today" },
  { span: "week", label: "This week" },
  { span: "last-week", label: "Last week" },
  { span: "month", label: "This month" },
  { span: "last-month", label: "Last month" },
  { span: "quarter", label: "This quarter" },
  { span: "last-quarter", label: "Last quarter" },
  { span: "year", label: "This year" },
  { span: "last-year", label: "Last year" },
  { span: "3-years", label: "Last 3 years" },
  { span: "5-years", label: "Last 5 years" },
];
export const FINANCE_RANGE_LABEL = "Custom date range";

// ── A day's money ────────────────────────────────────────────────────────────

const inside = (d: DayKey, today: DayKey) => d >= LAUNCH && d <= today;

function sumDays(r: DayRange, today: DayKey, f: (d: DayKey) => number): number {
  let total = 0;
  const to = r.to < today ? r.to : today;
  for (let d = r.from < LAUNCH ? LAUNCH : r.from; d <= to; d = addDays(d, 1)) total += f(d);
  return total;
}

/** The paid plans, in User Analytics' order after Free. */
const PAID: readonly PlanTier[] = ["tinkerer", "builder", "disruptor"];

export { YEARLY_SHARE };

/** What a plan brings in a month, the yearly payers at their price a month. */
const monthOf = (tier: PlanTier) => (1 - YEARLY_SHARE) * priceOf(tier, "monthly").perMonth + YEARLY_SHARE * priceOf(tier, "yearly").perMonth;

/** Subscribers on a paid plan by a day: User Analytics' Tinkerer + Builder + Disruptor. */
export function subscribersOn(day: DayKey, today: DayKey): number {
  const [, ...paid] = planCountsOn(day, today);
  return paid.reduce((a, n) => a + n, 0);
}

const MRR = new Map<string, number>();

/** Monthly recurring revenue on a day: every paid subscriber at their plan's price a month. */
export function mrrOn(day: DayKey, today: DayKey): number {
  if (day < LAUNCH) return 0;
  const at = day > today ? today : day;
  const id = `${today}|${at}`;
  const hit = MRR.get(id);
  if (hit !== undefined) return hit;
  const [, ...paid] = planCountsOn(at, today);
  const mrr = paid.reduce((a, n, i) => a + n * monthOf(PAID[i]), 0);
  if (MRR.size > 4000) MRR.clear();
  MRR.set(id, mrr);
  return mrr;
}

/** A day's plan revenue: a thirtieth of the day's MRR. */
const subscriptionDay = (d: DayKey, today: DayKey) => (inside(d, today) ? mrrOn(d, today) / 30 : 0);

const FEE_SHARE = IDEEZA_FEE_BPS / 10000;

// ── Revenue ──────────────────────────────────────────────────────────────────

export const SOURCES = ["Subscription", "AI Credit", "Premium parts", "Marketplace fee", "Freelance fee"] as const;
export type Source = (typeof SOURCES)[number];
/** Each source's rows on Income Sources. */
export const INCOME_OF: Record<Source, IncomeSource> = {
  Subscription: "subscription",
  "AI Credit": "credits",
  "Premium parts": "parts",
  "Marketplace fee": "marketplace",
  "Freelance fee": "providers",
};

/** What IDEEZA earned in a range, by source, in dollars to the cent (Income Sources' rows added up); the
 *  total is their sum. */
export function revenueOf(r: DayRange, today: DayKey): { total: number; parts: Record<Source, number> } {
  const cents = SOURCES.map((s) => sumsIn(INCOME_OF[s], r, today).earning);
  const parts = Object.fromEntries(SOURCES.map((s, i) => [s, cents[i] / 100])) as Record<Source, number>;
  return { total: cents.reduce((a, c) => a + c, 0) / 100, parts };
}

/** What users paid IDEEZA in a range (Users Cashflow's IDEEZA earning): plans, credits, premium parts
 *  and the marketplace fee. */
export function ideezaEarningOf(r: DayRange, today: DayKey): number {
  const { parts } = revenueOf(r, today);
  return Math.round((parts.Subscription + parts["AI Credit"] + parts["Premium parts"] + parts["Marketplace fee"]) * 100) / 100;
}

/** Everything IDEEZA has earned since launch (the Dashboard's Total Revenue). */
export const revenueSinceLaunchOf = (today: DayKey) => revenueOf({ from: LAUNCH, to: today }, today).total;

// ── Costs ────────────────────────────────────────────────────────────────────

/** The Figma's seven costs in its order, then the AI services IDEEZA pays for every build (the cost of
 *  what it sells, with the withdrawal fees). Each is a share of what IDEEZA spends, except Payroll
 *  expenses: those are Payroll's payslips (its share here is only what the others are measured against). */
export const EXPENSES = [
  ["Payroll expenses", 0.28],
  ["Advertising/Promotional", 0.09],
  ["Rent or lease of buildings", 0.05],
  ["Utilities", 0.02],
  ["Office/General admin", 0.04],
  ["Legal & professional fees", 0.04],
  ["Repair & maintenance", 0.02],
  ["AI services", 0.46],
] as const;
export type ExpenseName = (typeof EXPENSES)[number][0] | "Withdrawal fees";
const AI_SERVICES = EXPENSES.length - 1;

/** Of every dollar IDEEZA earns on an average day, what it spends on the costs above. */
const SPEND = 0.4;

/** What a day is worth on average: the plans' day and the other sources without their day-to-day swing.
 *  Costs follow it, so a month's rent doesn't jump with one day's sales. */
function revenueTrendDay(d: DayKey, today: DayKey): number {
  return (
    subscriptionDay(d, today) +
    trendValue("creditSales", d, today) +
    trendValue("partSales", d, today) +
    trendValue("userSales", d, today) * FEE_SHARE +
    (trendValue("freelanceEarning", d, today) * 10) / 100
  );
}

/** Each cost's day, in EXPENSES' order: its share of the day's spending, moving a little month to month. */
function expenseDays(d: DayKey, today: DayKey): number[] {
  const spend = SPEND * revenueTrendDay(d, today);
  const month = d.slice(0, 7);
  return EXPENSES.map(([, w], i) => (i === 0 ? (spend > 0 ? payrollDayOf(d) : 0) : spend * w * (0.92 + 0.16 * unit(`expense:${i}:${month}`))));
}

export type Payouts = { requested: number; cancelled: number; inProgress: number; complete: number; fees: number };

/** Withdrawals take three days: the ones asked for three days before a day are sent on it. */
export const PAYOUT_SENT_AFTER = 3;
const SENT_AFTER = PAYOUT_SENT_AFTER;

/** A day's withdrawals: the ones asked for that day, a few cancelled, the last three days' still on their
 *  way, the rest sent; and what the payout providers charged for the sent ones ($6 to $12 each). */
function payoutDay(d: DayKey, today: DayKey): Payouts {
  if (!inside(d, today)) return { requested: 0, cancelled: 0, inProgress: 0, complete: 0, fees: 0 };
  const requested = Math.round(dayValue("payoutRequests", d, today));
  const cancelled = Math.round(requested * (0.05 + 0.08 * unit(`payout-cancel:${d}`)));
  const inProgress = d > addDays(today, -SENT_AFTER) ? requested - cancelled : 0;
  const complete = requested - cancelled - inProgress;
  return { requested, cancelled, inProgress, complete, fees: complete * (6 + 6 * unit(`payout-fee:${d}`)) };
}

/** One day's withdrawals (Finance › Withdraw Request lists each of them: lib/admin/withdrawals.ts). */
export const payoutsOn = payoutDay;

/** Withdrawals asked for in a range, where each stands today, and the fees on the sent ones. */
export function payoutsOf(r: DayRange, today: DayKey): Payouts {
  const out = { requested: 0, cancelled: 0, inProgress: 0, complete: 0, fees: 0 };
  sumDays(r, today, (d) => {
    const p = payoutDay(d, today);
    out.requested += p.requested;
    out.cancelled += p.cancelled;
    out.inProgress += p.inProgress;
    out.complete += p.complete;
    out.fees += p.fees;
    return 0;
  });
  return { ...out, fees: Math.round(out.fees) };
}

/** What IDEEZA spent in a range, by cost, each a whole dollar; the total is their sum. */
export function expensesOf(r: DayRange, today: DayKey): { total: number; parts: [ExpenseName, number][] } {
  const days = EXPENSES.map(() => 0);
  sumDays(r, today, (d) => {
    expenseDays(d, today).forEach((v, i) => (days[i] += v));
    return 0;
  });
  const parts: [ExpenseName, number][] = [
    ...EXPENSES.map(([name], i) => [name, Math.round(days[i])] as [ExpenseName, number]),
    ["Withdrawal fees", payoutsOf(r, today).fees],
  ];
  return { total: parts.reduce((a, [, v]) => a + v, 0), parts };
}

// ── The other figures ────────────────────────────────────────────────────────

/** Cash in the bank when IDEEZA opened. */
export const OPENING_CASH = 250_000;

let bookedCash: { today: DayKey; through: Map<DayKey, number> } | null = null;

/** Cash in the bank at the end of a day: what it opened with, plus what the books took in, less what they
 *  paid out, since launch (the books' own entries, so it matches the Balance Sheet's Cash in Bank before
 *  any hand-made entry). The Dashboard's money in and out is all the money moving through IDEEZA, users'
 *  payments included, not IDEEZA's own cash. */
export function cashOn(day: DayKey, today: DayKey): number {
  if (bookedCash?.today !== today) {
    const through = new Map<DayKey, number>();
    let cents = 0;
    for (let d = LAUNCH; d <= today; d = addDays(d, 1)) {
      for (const e of bookedOn(d, today)) for (const l of e.lines) if (l.account === CASH) cents += l.debit - l.credit;
      through.set(d, cents);
    }
    bookedCash = { today, through };
  }
  const end = day > today ? today : day;
  return OPENING_CASH + (end < LAUNCH ? 0 : (bookedCash.through.get(end) ?? 0)) / 100;
}

/** A month's churn, in percent: the paid subscribers who cancel in a month, out of all of them. */
const churnOfMonth = (month: string) => 2.1 + 1.3 * unit(`churn:${month}`);

/** The range's churn rate (a month's, averaged over its days), in percent to one place. */
export function churnRateOf(r: DayRange, today: DayKey): number {
  let total = 0;
  let days = 0;
  sumDays(r, today, (d) => {
    total += churnOfMonth(d.slice(0, 7));
    days += 1;
    return 0;
  });
  return days ? Math.round((total / days) * 10) / 10 : 0;
}

/** Plan payments that failed (Income Sources › Subscriptions' Failed Payments). */
export function failedChargesOf(r: DayRange, today: DayKey): number {
  return sumsIn("subscription", r, today).failed;
}

// ── The cards ────────────────────────────────────────────────────────────────

export type FinanceFigures = {
  revenue: number;
  expense: number;
  netIncome: number;
  /** Cash in the bank on the range's last day so far. */
  cash: number;
  mrr: number;
  /** Percent, one place. */
  churn: number;
  subscribers: number;
  gmv: number;
  /** Percent, whole. */
  grossMargin: number;
  failedCharges: number;
  netMargin: number;
  withdrawalFees: number;
  payouts: Payouts;
};

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Every card's figure for a range. */
export function financeOf(r: DayRange, today: DayKey): FinanceFigures {
  const end = r.to < today ? r.to : today;
  const revenue = revenueOf(r, today).total;
  const expenses = expensesOf(r, today);
  const payouts = payoutsOf(r, today);
  const cost = (name: ExpenseName) => expenses.parts.find(([n]) => n === name)?.[1] ?? 0;
  const netIncome = revenue - expenses.total;
  return {
    revenue,
    expense: expenses.total,
    netIncome,
    cash: cashOn(end, today),
    mrr: Math.round(mrrOn(end, today)),
    churn: churnRateOf(r, today),
    subscribers: subscribersOn(end, today),
    gmv: sumOf("userSales", r, today),
    grossMargin: pct(revenue - cost("AI services") - cost("Withdrawal fees"), revenue),
    failedCharges: failedChargesOf(r, today),
    netMargin: pct(netIncome, revenue),
    withdrawalFees: payouts.fees,
    payouts,
  };
}

/** The period's figures and, when there is anything before it to compare with, the same span's before
 *  it; the days each card's figure is "on" (its last day so far) and the words for what it is against. */
export function financeCardsOf(p: Period, today: DayKey) {
  const { now, before, against } = comparedOf(p, today);
  const comparable = comparableOf(p, today);
  return {
    now: financeOf(now, today),
    before: comparable ? financeOf(before, today) : null,
    /** The days `now` and `before` cover (Withdraw Request's moves are counted on them). */
    range: now,
    beforeRange: comparable ? before : null,
    against,
    at: now.to,
    beforeAt: before.to,
  };
}

/** A whole number's change in percent, 0 when there was nothing before. */
export const changePct = (now: number, was: number) => (was > 0 ? Math.round(((now - was) / was) * 100) : 0);
/** A rate's change in points, to one place. */
export const changePoints = (now: number, was: number) => Math.round((now - was) * 10) / 10;

// ── The charts ───────────────────────────────────────────────────────────────

export type Line = { points: Bucket[]; values: (number | null)[]; axis: Bucket[] };

/** MRR at the end of each day or week, ending at today. */
export function mrrLineOf(p: Period, today: DayKey): Line {
  const points = pointsOf(p, today);
  return {
    points,
    axis: bucketsOf(p, today),
    values: points.map((b) => (b.range.from > today ? null : Math.round(mrrOn(b.range.to, today)))),
  };
}

/** One source's revenue as an average day, each day or week, ending at today: a week cut by today
 *  reads as a whole one instead of dropping. */
export function sourceLineOf(source: Source, p: Period, today: DayKey): Line {
  const points = pointsOf(p, today);
  return {
    points,
    axis: bucketsOf(p, today),
    values: points.map((b) => {
      if (b.range.from > today) return null;
      const to = b.range.to < today ? b.range.to : today;
      const days = Math.round((dateOf(to).getTime() - dateOf(b.range.from).getTime()) / 86400000) + 1;
      return Math.round(revenueOf({ from: b.range.from, to }, today).parts[source] / days);
    }),
  };
}

/** Revenue, expense and net profit per bucket. */
export function profitBarsOf(p: Period, today: DayKey) {
  const buckets = bucketsOf(p, today);
  const revenue = buckets.map((b) => revenueOf(b.range, today).total);
  const expense = buckets.map((b) => expensesOf(b.range, today).total);
  return { buckets, revenue, expense, profit: revenue.map((v, i) => v - expense[i]) };
}

/** Expense Breakdown: the period's costs, a share each, the largest first. */
export function expenseSlicesOf(p: Period, today: DayKey): Slice[] {
  return slicesOf(expensesOf(comparedOf(p, today).now, today).parts).sort((a, b) => b.value - a.value);
}

// ── The books' own entries ───────────────────────────────────────────────────
// What IDEEZA's books record by themselves each day (Finance › Journal lists them with the entries an
// admin makes by hand, lib/admin/journal.ts, which numbers them all).

/** One line of an entry: the account it moves, what it is for, who it is with, and its debit or credit
 *  in cents (one of them, the other 0). */
export type JournalLine = { account: string; description: string; counterparty: string; debit: number; credit: number };
/** The Figma's transaction types: money in (Receive), money out (Expense), a supplier's bill paid (Bill)
 *  and an entry an accountant writes line by line (Journal). The books book the first three. */
export type JournalType = "Journal" | "Receive" | "Expense" | "Bill";
/** One entry the books record on a day, before it is numbered. */
export type BookedEntry = { type: JournalType; name: string; lines: JournalLine[] };

/** The bank account every payment goes through (the Figma's "Cash in Bank - IOTG"). */
export const CASH = "Cash in Bank";
/** Who pays for plans, AI credits and premium parts, as the books name them. */
export const BUYERS = "Subscribers and buyers";
/** Who the books pay salaries to. */
export const PAYROLL_PAYEE = "IDEEZA staff";
const cents = (dollars: number) => Math.round(dollars * 100);

const DAY_SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const MONTH_LONG = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const short = (k: DayKey) => DAY_SHORT.format(dateOf(k));

const monthStartOf = (k: DayKey) => `${k.slice(0, 7)}-01`;
const isMonthEnd = (k: DayKey) => addDays(k, 1).slice(0, 7) !== k.slice(0, 7);

type Lines = [account: string, description: string, dollars: number][];

/** Money in from someone: the lines credited, and the cash they bring debited on top. */
function moneyIn(type: JournalType, name: string, lines: Lines, cashWords: string): BookedEntry {
  const credited = lines.filter(([, , dollars]) => dollars > 0).map(([account, description, dollars]) => ({ account, description, counterparty: name, debit: 0, credit: cents(dollars) }));
  return { type, name, lines: [{ account: CASH, description: cashWords, counterparty: "", debit: credited.reduce((a, l) => a + l.credit, 0), credit: 0 }, ...credited] };
}

/** Money out to someone: the costs debited, and the cash paid for them credited under them. */
function moneyOut(type: JournalType, name: string, lines: Lines, cashWords: string): BookedEntry {
  const debited = lines.map(([account, description, dollars]) => ({ account, description, counterparty: name, debit: cents(dollars), credit: 0 }));
  return { type, name, lines: [...debited, { account: CASH, description: cashWords, counterparty: "", debit: 0, credit: debited.reduce((a, l) => a + l.debit, 0) }] };
}

/** A day's entries in the order they were booked: the day's plan and credit payments, the fees kept
 *  from sales and hires, the payout providers' fees on the withdrawals sent that day; on a Monday the
 *  AI model providers' bill for the last week; on the 1st the suppliers' bill for last month's running
 *  costs; on a month's last day its payroll. */
export function bookedOn(d: DayKey, today: DayKey): BookedEntry[] {
  if (!inside(d, today)) return [];
  const day: DayRange = { from: d, to: d };
  const rev = revenueOf(day, today).parts;
  const out: BookedEntry[] = [
    moneyIn(
      "Receive",
      BUYERS,
      [
        ["Subscription revenue", `Plan payments, ${short(d)}`, rev.Subscription],
        ["AI credit revenue", `AI credit packs, ${short(d)}`, rev["AI Credit"]],
        ["Premium parts revenue", `Premium parts and Agile Modules, ${short(d)}`, rev["Premium parts"]],
      ],
      "Paid at checkout",
    ),
    moneyIn(
      "Receive",
      "Sellers and clients",
      [
        ["Marketplace fee revenue", `2.5% of ${moneyWords(sumOf("userSales", day, today))} sold`, rev["Marketplace fee"]],
        ["Freelance fee revenue", `10% on ${moneyWords(rev["Freelance fee"] * 10)} of freelance work`, rev["Freelance fee"]],
      ],
      "Fees kept from escrow",
    ),
  ];
  const sent = payoutDay(addDays(d, -SENT_AFTER), today);
  if (sent.complete > 0)
    out.push(moneyOut("Expense", "Payout providers", [["Withdrawal fees", `Fees on ${sent.complete} withdrawals sent`, sent.fees]], "Paid to the payout providers"));
  if (dateOf(d).getDay() === 1) {
    const week: DayRange = { from: addDays(d, -7), to: addDays(d, -1) };
    const ai = expensesOf(week, today).parts[AI_SERVICES][1];
    if (ai > 0) out.push(moneyOut("Bill", "AI model providers", [["AI services", `AI for builds, ${short(week.from)} – ${short(week.to)}`, ai]], "Paid by bank transfer"));
  }
  if (d === monthStartOf(d) && d > LAUNCH) {
    const lastMonth: DayRange = { from: monthStartOf(addDays(d, -1)), to: addDays(d, -1) };
    const parts = expensesOf(lastMonth, today).parts;
    const running = ([1, 2, 3, 4, 5, 6] as const).map((i) => [parts[i][0], `${parts[i][0]}, ${MONTH_LONG.format(dateOf(lastMonth.from))}`, parts[i][1]] as [string, string, number]);
    out.push(moneyOut("Bill", "Suppliers", running, "Paid by bank transfer"));
  }
  if (isMonthEnd(d)) {
    // Payroll's payslips for the month, paid gross: the net to the staff, the income tax and provident
    // fund taken off it to the tax office and the PF trust.
    const t = monthTotalsOf(monthKeyOf(d));
    out.push(
      moneyOut(
        "Expense",
        PAYROLL_PAYEE,
        [["Payroll expenses", `Salaries, ${MONTH_LONG.format(dateOf(d))}: ${t.count} payslips, ${moneyWords(t.net / 100)} net`, t.gross / 100]],
        "Paid by bank transfer",
      ),
    );
  }
  return out;
}

/** How many entries of each type a day books, without working out their amounts (the numbering counts
 *  them for a whole year). */
export function bookedCountOn(d: DayKey, today: DayKey): Record<JournalType, number> {
  if (!inside(d, today)) return { Journal: 0, Receive: 0, Expense: 0, Bill: 0 };
  const sent = payoutDay(addDays(d, -SENT_AFTER), today).complete > 0 ? 1 : 0;
  const monday = dateOf(d).getDay() === 1 && expensesOf({ from: addDays(d, -7), to: addDays(d, -1) }, today).parts[AI_SERVICES][1] > 0 ? 1 : 0;
  const first = d === monthStartOf(d) && d > LAUNCH ? 1 : 0;
  return { Journal: 0, Receive: 2, Expense: sent + (isMonthEnd(d) ? 1 : 0), Bill: monday + first };
}

/** An entry's debits and credits, in cents: a posted one's always agree. */
export const entryTotalOf = (e: { lines: readonly JournalLine[] }) => ({
  debit: e.lines.reduce((a, l) => a + l.debit, 0),
  credit: e.lines.reduce((a, l) => a + l.credit, 0),
});

const CENTS = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$1,234.50" (the Figma's "$2,00.00" and "$2000.00" in one form). */
export const centsWords = (c: number) => `$${CENTS.format(c / 100)}`;
