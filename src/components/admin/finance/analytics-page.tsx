"use client";

// Finance › Analytics (Figma Super Admin V2 › Finance Analytics — States (Finance Spec), 16420:24636),
// every part in its order: Select Time and Quick Start in the header; sixteen totals in four rows; MRR
// Growth Trend beside Revenue by Source; Cashflow beside Expense Breakdown; Revenue vs Expense vs Net
// Profit; Recent Journal Entry.
//
// Drawn as the other analytics pages are, with the Dashboard's pieces and the answers the owner gave
// there (plan https://claude.ai/artifact/NxyiZJcoXoMRKN6VARo86P, 2026-12-13): one period for the page in
// the header, here with the Figma's own Select Time list; the pie is a bar in parts with a row each; the
// axis is linear; every change is against the same span before the period, and its ink says whether
// the move is good (a cost going down is). Prototype only: sample figures (lib/admin/finance-data.ts),
// said once by the header's badge.

import * as React from "react";
import NextLink from "next/link";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Menu, Page, Skeleton, linkVariants } from "@/components/ideeza";
import { comparedOf, countWords, moneyWords, slicesOf, type Period } from "@/lib/admin/dashboard-data";
import {
  changePct,
  changePoints,
  expenseSlicesOf,
  financeCardsOf,
  FINANCE_PERIODS,
  FINANCE_RANGE_LABEL,
  mrrLineOf,
  profitBarsOf,
  revenueOf,
  SOURCES,
  sourceLineOf,
  type FinanceFigures,
  type Source,
} from "@/lib/admin/finance-data";
import { dayWords } from "@/lib/admin/user-management";
import type { DayKey } from "@/lib/blog/date-range";
import { payoutsWithMoves } from "@/lib/admin/withdrawals";
import { cn } from "@/lib/utils";
import { AreaChart, BarChart, BarList, Legend, SERIES, type ChartSeries } from "../dashboard/charts";
import { CashflowCard } from "../dashboard/cashflow";
import { CARD, comparedWords, DashboardHeader, Figure, Head, PAIR, SINCE_LAUNCH, sum, Totals, type Total } from "../dashboard/parts";
import { usePeriodInAddress, useToday, ViewMenu } from "../dashboard/period";
import { adminHref } from "../nav";
import { JournalTable } from "./journal-table";
import { journalHref, newEntryHref } from "./journal/journal-page";
import { useJournal, useWithdrawals } from "./journal/use-journal";
import { recentPostedOf } from "@/lib/admin/journal";

export const FINANCE_TITLE = "Finance Analytics";

/** A chart twice the width of the card beside it, from a 1080 px page (Cashflow beside Expense Breakdown). */
const TWO_ONE = "grid grid-cols-1 gap-[var(--layout-gutter)] [@container(min-width:1080px)]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]";

export function FinanceAnalyticsPage() {
  const today = useToday();
  const [period, setPeriod] = usePeriodInAddress();
  return (
    <Page>
      <DashboardHeader
        title={FINANCE_TITLE}
        period={period}
        onPeriod={setPeriod}
        today={today}
        actions={<QuickStart />}
        periods={FINANCE_PERIODS}
        rangeLabel={FINANCE_RANGE_LABEL}
      />
      {today ? <Cards today={today} period={period} /> : <Loading />}
    </Page>
  );
}

/** The Figma's Quick Start: the three things an admin starts from here, each on the Finance page it
 *  belongs to (those pages come next). */
export const QUICK_START = [
  { id: "journal", label: "Add new journal", href: newEntryHref("journal"), built: true },
  { id: "account", label: "Add new account", href: adminHref("finance/chart-of-accounts?add=1"), built: true },
  { id: "payroll", label: "Generate payroll", href: adminHref("finance/payroll?generate=1"), built: false },
] as const;

function QuickStart() {
  return (
    <Menu
      label="Quick Start"
      align="end"
      items={QUICK_START.map((q) => ({ id: q.id, label: q.label, hint: q.built ? undefined : "Comes next", href: q.href }))}
      trigger={(props, { open }) => (
        <Button
          {...props}
          hierarchy="secondary"
          size="md"
          iconTrailing={
            <span className={cn("inline-flex transition-transform duration-fast", open && "rotate-180")}>
              <Icon icon={ArrowDown01Icon} size={18} />
            </span>
          }
        >
          Quick Start
        </Button>
      )}
    />
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label={`Loading ${FINANCE_TITLE}`} className="flex flex-col gap-[var(--layout-gutter)]">
      <Skeleton className="h-[112px] w-full rounded-2xl" />
      <Skeleton className="h-[112px] w-full rounded-2xl" />
      <div className={PAIR}>
        <Skeleton className="h-[320px] w-full rounded-2xl" />
        <Skeleton className="h-[320px] w-full rounded-2xl" />
      </div>
      <Skeleton className="h-[320px] w-full rounded-2xl" />
    </div>
  );
}

// ── The totals ───────────────────────────────────────────────────────────────

type Words = {
  /** A total over the period's days: "Compared with the same days last month", or since launch. */
  flow: string;
  /** A figure on the period's last day so far: "Today, compared with 18 Nov 2026". */
  at: string;
  /** What a change is against, for a screen reader: the span before, or the day before for a figure on a day. */
  against: string;
  atAgainst: string;
};

function wordsOf(c: ReturnType<typeof financeCardsOf>, today: DayKey): Words {
  const on = c.at >= today ? "Today" : `On ${dayWords(c.at)}`;
  return {
    flow: c.before ? comparedWords(c.against) : SINCE_LAUNCH,
    at: c.before ? `${on}, compared with ${dayWords(c.beforeAt)}` : on,
    against: c.before ? c.against : "",
    atAgainst: c.before ? dayWords(c.beforeAt) : "",
  };
}

/** The sixteen totals in the Figma's four rows of four, each row one StatCards strip. */
function TotalsRows({ now, before, words }: { now: FinanceFigures; before: FinanceFigures | null; words: Words }) {
  /** A total and, when there is a before, its change; `kind` says how it reads. */
  const total = (
    label: string,
    value: string,
    pick: (f: FinanceFigures) => number,
    kind: { at?: boolean; cost?: boolean; rate?: boolean; noChange?: boolean } = {},
  ): Total => ({
    label,
    value,
    note: kind.at ? words.at : words.flow,
    change: before && !kind.noChange ? (kind.rate ? changePoints(pick(now), pick(before)) : changePct(pick(now), pick(before))) : undefined,
    against: kind.at ? words.atAgainst : words.against,
    goodWhenDown: kind.cost,
    points: kind.rate,
  });
  const p = now.payouts;
  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      <Totals
        label="Revenue and costs"
        items={[
          total("Total Revenue", moneyWords(now.revenue), (f) => f.revenue),
          total("Total Expense", moneyWords(now.expense), (f) => f.expense, { cost: true }),
          total("Net Income", moneyWords(now.netIncome), (f) => f.netIncome),
          total("Cash Balance", moneyWords(now.cash), (f) => f.cash, { at: true }),
        ]}
      />
      <Totals
        label="Subscriptions and sales"
        items={[
          total("MRR", moneyWords(now.mrr), (f) => f.mrr, { at: true }),
          total("Churn Rate", `${now.churn}%`, (f) => f.churn, { cost: true, rate: true }),
          total("Active Subscribers", countWords(now.subscribers), (f) => f.subscribers, { at: true }),
          total("GMV", moneyWords(now.gmv), (f) => f.gmv),
        ]}
      />
      <Totals
        label="Margins and fees"
        items={[
          total("Gross Margin", `${now.grossMargin}%`, (f) => f.grossMargin, { rate: true }),
          total("Failed Charges", countWords(now.failedCharges), (f) => f.failedCharges, { cost: true }),
          total("Net Margin", `${now.netMargin}%`, (f) => f.netMargin, { rate: true }),
          total("Withdrawal Fees", moneyWords(now.withdrawalFees), (f) => f.withdrawalFees, { cost: true }),
        ]}
      />
      <Totals
        label="Payouts"
        items={[
          total("Payouts Requested", countWords(p.requested), (f) => f.payouts.requested),
          total("Payouts Cancelled", countWords(p.cancelled), (f) => f.payouts.cancelled, { cost: true }),
          // The ones asked for in the period that are still on their way today: the days before have none.
          { label: "Payouts In Progress", value: countWords(p.inProgress), note: "Asked for in the period, not sent yet" },
          total("Payouts Complete", countWords(p.complete), (f) => f.payouts.complete),
        ]}
      />
    </div>
  );
}

function Cards({ today, period }: { today: DayKey; period: Period }) {
  const cards = React.useMemo(() => financeCardsOf(period, today), [period, today]);
  const words = wordsOf(cards, today);
  // The payouts with Withdraw Request's moves on them (a request the admin sent or cancelled there).
  const { store: moves } = useWithdrawals();
  const now = moves ? { ...cards.now, payouts: payoutsWithMoves(cards.now.payouts, moves, cards.range) } : cards.now;
  const before =
    moves && cards.before && cards.beforeRange ? { ...cards.before, payouts: payoutsWithMoves(cards.before.payouts, moves, cards.beforeRange) } : cards.before;
  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      <TotalsRows now={now} before={before} words={words} />
      <div className={PAIR}>
        <MrrCard today={today} period={period} />
        <SourcesCard today={today} period={period} />
      </div>
      <div className={TWO_ONE}>
        <CashflowCard today={today} period={period} />
        <ExpenseCard cards={cards} words={words} today={today} period={period} />
      </div>
      <ProfitCard cards={cards} words={words} today={today} period={period} />
      <JournalCard />
    </div>
  );
}

// ── The charts ───────────────────────────────────────────────────────────────

/** MRR at the end of each day or week, a line ending at today. */
function MrrCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const line = React.useMemo(() => mrrLineOf(period, today), [period, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="MRR Growth Trend" />
        <span className="text-sm leading-sm text-text-tertiary">Monthly recurring revenue: every paid plan at its price a month, at the end of each day or week.</span>
      </div>
      <AreaChart label="MRR Growth Trend" seriesLabel="MRR" points={line.points} values={line.values} axis={line.axis} money />
    </section>
  );
}

const SOURCE_OPTIONS = SOURCES.map((s) => ({ id: s, label: s }));

/** One source's revenue each day or week: the source picked on the card, its period total over it. */
function SourcesCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const [source, setSource] = React.useState<Source>("Subscription");
  const line = React.useMemo(() => sourceLineOf(source, period, today), [source, period, today]);
  const share = React.useMemo(() => {
    const all = revenueOf(comparedOf(period, today).now, today);
    return { value: all.parts[source], pct: slicesOf(SOURCES.map((s) => [s, all.parts[s]])).find((x) => x.label === source)?.share ?? 0 };
  }, [source, period, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Revenue by Source" wrap>
        <ViewMenu label="Revenue by Source" value={source} options={SOURCE_OPTIONS} onChange={setSource} />
      </Head>
      <Figure value={moneyWords(share.value)} note={`${share.pct}% of the period's revenue. The line is an average day.`} />
      <AreaChart label={`Revenue by Source: ${source}`} seriesLabel={`${source} a day`} points={line.points} values={line.values} axis={line.axis} money />
    </section>
  );
}

/** The period's nine costs, a row each with its share and a bar against the largest (the Figma's pie;
 *  nine parts are more than one split bar can tell apart). */
function ExpenseCard({ cards, words, today, period }: { cards: ReturnType<typeof financeCardsOf>; words: Words; today: DayKey; period: Period }) {
  const id = React.useId();
  const rows = React.useMemo(() => expenseSlicesOf(period, today), [period, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Expense Breakdown" />
      <Figure
        value={moneyWords(cards.now.expense)}
        change={cards.before ? changePct(cards.now.expense, cards.before.expense) : undefined}
        against={words.against}
        note={words.flow}
        goodWhenDown
      />
      <BarList label="Expense Breakdown" rows={rows} unit="spent" money />
    </section>
  );
}

/** Revenue, expense and net profit side by side in each bucket; net profit is the figure. */
function ProfitCard({ cards, words, today, period }: { cards: ReturnType<typeof financeCardsOf>; words: Words; today: DayKey; period: Period }) {
  const id = React.useId();
  const bars = React.useMemo(() => profitBarsOf(period, today), [period, today]);
  const series: ChartSeries[] = [
    { label: "Revenue", color: SERIES[0], values: bars.revenue },
    { label: "Expense", color: SERIES[1], values: bars.expense },
    { label: "Net Profit", color: SERIES[2], values: bars.profit },
  ];
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Revenue vs Expense vs Net Profit" />
      <Figure
        value={moneyWords(cards.now.netIncome)}
        change={cards.before ? changePct(cards.now.netIncome, cards.before.netIncome) : undefined}
        against={words.against}
        note={`Net profit: revenue less expense. ${words.flow}.`}
      />
      <Legend items={series.map((s) => ({ label: s.label, color: s.color, value: moneyWords(sum(s.values)) }))} />
      <BarChart label="Revenue vs Expense vs Net Profit" buckets={bars.buckets} series={series} money />
    </section>
  );
}

// ── Recent Journal Entry ─────────────────────────────────────────────────────

function JournalCard() {
  const id = React.useId();
  const { entries: all } = useJournal();
  const entries = React.useMemo(() => (all ? recentPostedOf(all, 4) : []), [all]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="Recent Journal Entry">
          <NextLink href={adminHref("finance/journal")} className={linkVariants({ size: "sm" })}>
            View all<span className="sr-only">: Finance › Journal</span>
          </NextLink>
        </Head>
        <span className="text-sm leading-sm text-text-tertiary">The last entries posted in IDEEZA&apos;s books, newest first. Every entry&apos;s debits and credits agree.</span>
      </div>
      <JournalTable caption="Recent Journal Entry" entries={entries} hrefOf={(e) => journalHref(e.id)} />
    </section>
  );
}
