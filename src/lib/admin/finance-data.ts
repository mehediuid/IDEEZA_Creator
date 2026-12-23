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
//   • Money is the books': this file says what the books record each day (bookedOn), and every revenue,
//     cost, profit and cash figure, here and on the Dashboard and User Analytics, is added up from the
//     Journal's postings (lib/admin/books.ts), as Profit & Loss and the Balance Sheet are.
//   • GMV is User Analytics' Users' sales; Freelance fee is Service Provider Analytics' IDEEZA fees.
//   • Active Subscribers are User Analytics' Tinkerer, Builder and Disruptor users; MRR is their plans'
//     prices (Plan & pricing's), some paid by the year at its 20% off.
//   • Withdrawal Fees are what payout providers charge IDEEZA for the creators' withdrawals: Get paid
//     tells a creator the fee is $0.00, so IDEEZA pays it.
//   • Payroll expenses are Payroll's payslips (lib/admin/payroll.ts), booked on the month's last day, or on
//     the day the admin generated them.
// Parts add up: the payouts asked for are the cancelled, the ones on their way and the sent.
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, type DayKey, type DayRange } from "../blog/date-range";
import { priceOf, type PlanTier } from "../create/plans";
import { IDEEZA_FEE_BPS } from "../market/fee";
import { BASE_WORLD, monthKeyOf, monthTotalsOf, type World } from "./payroll";
import {
  bucketsOf,
  comparableOf,
  comparedOf,
  dayValue,
  LAUNCH,
  moneyWords,
  pointsOf,
  trendValue,
  unit,
  type Bucket,
  type Period,
  type Preset,
  type Span,
} from "./dashboard-data";
import { sumsIn, YEARLY_SHARE, type IncomeSource } from "./income";
import { salesDollarsIn } from "./market-ledger";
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

/** What the sources brought in over a range, in dollars to the cent (Income Sources' rows added up), before
 *  any refund the admin made; the total is their sum. The books record it day by day. */
export function revenueOf(r: DayRange, today: DayKey): { total: number; parts: Record<Source, number> } {
  const cents = SOURCES.map((s) => sumsIn(INCOME_OF[s], r, today).earning);
  const parts = Object.fromEntries(SOURCES.map((s, i) => [s, cents[i] / 100])) as Record<Source, number>;
  return { total: cents.reduce((a, c) => a + c, 0) / 100, parts };
}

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

/** Of every dollar IDEEZA earns on an average day, what it spends on the costs above. */
const SPEND = 0.4;

/** What a day is worth on average: the plans' day and the other sources without their day-to-day swing.
 *  Costs follow it, so a month's rent doesn't jump with one day's sales. */
function revenueTrendDay(d: DayKey, today: DayKey): number {
  return (
    subscriptionDay(d, today) +
    trendValue("creditSales", d, today) +
    trendValue("partSales", d, today) +
    trendValue("marketTarget", d, today) * FEE_SHARE +
    (trendValue("freelanceEarning", d, today) * 10) / 100
  );
}

/** The costs billed to IDEEZA (all but payroll), each a share of the day's spending, moving a little month
 *  to month. */
const BILLED = EXPENSES.map(([name, w], i) => ({ name, w, i })).slice(1);
function billedDays(d: DayKey, today: DayKey): number[] {
  const spend = SPEND * revenueTrendDay(d, today);
  const month = d.slice(0, 7);
  return BILLED.map(({ w, i }) => spend * w * (0.92 + 0.16 * unit(`expense:${i}:${month}`)));
}

export type Payouts = { requested: number; cancelled: number; inProgress: number; complete: number; fees: number };

/** Withdrawals take three days: the ones asked for three days before a day are sent on it. */
export const PAYOUT_SENT_AFTER = 3;
const SENT_AFTER = PAYOUT_SENT_AFTER;

/** A day's withdrawals: the ones asked for that day, a few cancelled, the last three days' still on their
 *  way, the rest sent; and what the payout providers charged for the sent ones ($6 to $12 each). */
function payoutDay(d: DayKey, today: DayKey): Payouts {
  // Nobody had a sale's money to take out in the first two days.
  if (!inside(d, today) || d < addDays(LAUNCH, 2)) return { requested: 0, cancelled: 0, inProgress: 0, complete: 0, fees: 0 };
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

/** What a range's days cost, by billed cost, each a whole dollar: what the suppliers' and the AI model
 *  providers' bills for those days come to. */
function billedOf(r: DayRange, today: DayKey): [Exclude<ExpenseName, "Withdrawal fees">, number][] {
  const days = BILLED.map(() => 0);
  sumDays(r, today, (d) => {
    billedDays(d, today).forEach((v, i) => (days[i] += v));
    return 0;
  });
  return BILLED.map(({ name }, i) => [name, Math.round(days[i])]);
}
const aiBillOf = (r: DayRange, today: DayKey) => billedOf(r, today).find(([n]) => n === "AI services")?.[1] ?? 0;

// ── The other figures ────────────────────────────────────────────────────────

/** Cash in the bank when IDEEZA opened. */
export const OPENING_CASH = 250_000;
/** The office equipment IDEEZA opened with, in dollars, and the months it is used up over. */
export const EQUIPMENT = 21_000;
const EQUIPMENT_MONTHS = 36;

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

/** The figures that aren't money in the books: plans, users' sales, charges and payouts. */
export type PlatformFigures = {
  mrr: number;
  /** Percent, one place. */
  churn: number;
  subscribers: number;
  gmv: number;
  failedCharges: number;
  payouts: Payouts;
};

export function platformOf(r: DayRange, today: DayKey): PlatformFigures {
  const end = r.to < today ? r.to : today;
  return {
    mrr: Math.round(mrrOn(end, today)),
    churn: churnRateOf(r, today),
    subscribers: subscribersOn(end, today),
    gmv: Math.round(salesDollarsIn(r, today)),
    failedCharges: failedChargesOf(r, today),
    payouts: payoutsOf(r, today),
  };
}

/** A period and, when there is anything before it to compare with, the same span's before it: `of` worked
 *  out on each; the days a figure "on a day" is on, and the words for what it is against. */
export function cardsOf<T>(p: Period, today: DayKey, of: (r: DayRange) => T) {
  const { now, before, against } = comparedOf(p, today);
  const comparable = comparableOf(p, today);
  return {
    now: of(now),
    before: comparable ? of(before) : null,
    /** The days `now` and `before` cover (Withdraw Request's moves are counted on them). */
    range: now,
    beforeRange: comparable ? before : null,
    against,
    at: now.to,
    beforeAt: before.to,
  };
}
export const platformCardsOf = (p: Period, today: DayKey) => cardsOf(p, today, (r) => platformOf(r, today));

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
/** What IDEEZA owes on payslips generated and not paid yet. */
export const SALARIES_PAYABLE = "Salaries payable";
const cents = (dollars: number) => Math.round(dollars * 100);

const DAY_SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const MONTH_LONG = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const short = (k: DayKey) => DAY_SHORT.format(dateOf(k));

const monthStartOf = (k: DayKey) => `${k.slice(0, 7)}-01`;
const isMonthEnd = (k: DayKey) => addDays(k, 1).slice(0, 7) !== k.slice(0, 7);

type Lines = [account: string, description: string, dollars: number][];

/** Money in from someone: the lines credited, and the cash they bring debited on top. */
export function moneyIn(type: JournalType, name: string, lines: Lines, cashWords: string): BookedEntry {
  const credited = lines.filter(([, , dollars]) => dollars > 0).map(([account, description, dollars]) => ({ account, description, counterparty: name, debit: 0, credit: cents(dollars) }));
  return { type, name, lines: [{ account: CASH, description: cashWords, counterparty: "", debit: credited.reduce((a, l) => a + l.credit, 0), credit: 0 }, ...credited] };
}

/** Money out to someone: the costs debited, and the cash paid for them credited under them. */
function moneyOut(type: JournalType, name: string, lines: Lines, cashWords: string): BookedEntry {
  const debited = lines.map(([account, description, dollars]) => ({ account, description, counterparty: name, debit: cents(dollars), credit: 0 }));
  return { type, name, lines: [...debited, { account: CASH, description: cashWords, counterparty: "", debit: 0, credit: debited.reduce((a, l) => a + l.debit, 0) }] };
}

/** Payroll's payslips for a month, paid gross on its last day: the net to the staff, the income tax and
 *  provident fund taken off it to the tax office and the PF trust. */
export const payrollEntryOf = (d: DayKey, t: { count: number; gross: number; net: number }): BookedEntry =>
  moneyOut(
    "Expense",
    PAYROLL_PAYEE,
    [["Payroll expenses", `Salaries, ${MONTH_LONG.format(dateOf(d))}: ${t.count} payslips, ${moneyWords(t.net / 100)} net`, t.gross / 100]],
    "Paid by bank transfer",
  );

/** A payroll the admin generated: its cost on the day it was generated, owed to the staff until each payslip
 *  is paid (Payroll's payments clear it). */
export function payrollDueOf(d: DayKey, t: { count: number; gross: number; net: number }): BookedEntry {
  const words = `Salaries, ${MONTH_LONG.format(dateOf(d))}: ${t.count} payslips, ${moneyWords(t.net / 100)} net`;
  return {
    type: "Journal",
    name: PAYROLL_PAYEE,
    lines: [
      { account: "Payroll expenses", description: words, counterparty: PAYROLL_PAYEE, debit: t.gross, credit: 0 },
      { account: SALARIES_PAYABLE, description: "Owed until each payslip is paid", counterparty: PAYROLL_PAYEE, debit: 0, credit: t.gross },
    ],
  };
}

/** A month of the equipment's life, on the month's last day (null once it is all used up). */
function depreciationOf(d: DayKey): BookedEntry | null {
  const months = (Number(d.slice(0, 4)) - Number(LAUNCH.slice(0, 4))) * 12 + Number(d.slice(5, 7)) - Number(LAUNCH.slice(5, 7)) + 1;
  if (months < 1 || months > EQUIPMENT_MONTHS) return null;
  const month = Math.round((EQUIPMENT * 100) / EQUIPMENT_MONTHS);
  const amount = months < EQUIPMENT_MONTHS ? month : EQUIPMENT * 100 - month * (EQUIPMENT_MONTHS - 1);
  const words = `Office equipment, ${MONTH_LONG.format(dateOf(d))}`;
  return {
    type: "Journal",
    name: "",
    lines: [
      { account: "Depreciation", description: words, counterparty: "", debit: amount, credit: 0 },
      { account: "Accumulated Depreciation on PPE", description: words, counterparty: "", debit: 0, credit: amount },
    ],
  };
}

/** A day's entries in the order they were booked: the day's plan and credit payments, the fees kept
 *  from sales and hires, the payout providers' fees on the withdrawals sent that day; on a Monday the
 *  AI model providers' bill for the last week; on the 1st the suppliers' bill for last month's running
 *  costs; on a month's last day its payroll and the equipment's depreciation. (What investors and token
 *  buyers paid that day comes from their own pages: lib/admin/funding.ts.) `w` is Payroll's world with the
 *  admin's changes (left out: the samples). */
export function bookedOn(d: DayKey, today: DayKey, w: World = BASE_WORLD): BookedEntry[] {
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
        ["Marketplace fee revenue", `2.5% of ${moneyWords(salesDollarsIn(day, today))} sold`, rev["Marketplace fee"]],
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
    const ai = aiBillOf(week, today);
    if (ai > 0) out.push(moneyOut("Bill", "AI model providers", [["AI services", `AI for builds, ${short(week.from)} – ${short(week.to)}`, ai]], "Paid by bank transfer"));
  }
  if (d === monthStartOf(d) && d > LAUNCH) {
    const lastMonth: DayRange = { from: monthStartOf(addDays(d, -1)), to: addDays(d, -1) };
    const running = billedOf(lastMonth, today)
      .filter(([name]) => name !== "AI services")
      .map(([name, dollars]) => [name, `${name}, ${MONTH_LONG.format(dateOf(lastMonth.from))}`, dollars] as [string, string, number]);
    out.push(moneyOut("Bill", "Suppliers", running, "Paid by bank transfer"));
  }
  if (isMonthEnd(d)) {
    out.push(payrollEntryOf(d, monthTotalsOf(monthKeyOf(d), w)));
    const used = depreciationOf(d);
    if (used) out.push(used);
  }
  return out;
}

/** An entry's debits and credits, in cents: a posted one's always agree. */
export const entryTotalOf = (e: { lines: readonly JournalLine[] }) => ({
  debit: e.lines.reduce((a, l) => a + l.debit, 0),
  credit: e.lines.reduce((a, l) => a + l.credit, 0),
});

const CENTS = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$1,234.50" (the Figma's "$2,00.00" and "$2000.00" in one form). */
export const centsWords = (c: number) => `$${CENTS.format(c / 100)}`;
