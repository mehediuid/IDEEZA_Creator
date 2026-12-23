"use client";

// Tokens › Analytics (Figma Super Admin V2 › Token Dashboard 182:88152, the page the Figma titles "$IDZ
// Token"; titled "Token Analytics" here so it isn't the coin list's name), every part in the Figma's order:
// the four cards (Token Deployed · Total Purchase · Total Investor · Airdrop Points); Total Allocation beside
// Fund Raising Overview; Staking Overview beside Overall Airdrop; Fund Raising from Campaign; Team and
// Advisors beside Events (Today · This Week · This Month), and the Team and Advisors Details popup a row
// opens, with Edit Vesting and Add.
//
// Drawn as the other analytics pages are, with the Dashboard's pieces and the answers the owner gave there
// (plan https://claude.ai/artifact/NxyiZJcoXoMRKN6VARo86P, 2026-12-13):
// - ONE period for the page in the header: the Figma's "Yearly ▾" menu (Yearly · Monthly · Weekly ·
//   Custom) on every card is the panel's PeriodPill, kept in the address; every figure and change follows
//   it (each change against the same days one span earlier, as the Dashboard's).
// - The donuts are a whole in parts: Overall Airdrop's three kinds as the Dashboard's split bar with a row
//   each; Total Allocation's seven parts as a row each with its share and bar (seven parts are more than
//   the chart colours that stay apart for colour-blind readers). The axes are linear.
// - Staking Overview's two series (people and $IDZ) can't share one axis: a view menu picks People staking
//   or Staking amount, as the Dashboard's User card does.
// - Money in dollars, tokens as "1,000,000 $IDZ", days in the Figma's day form (lib/admin/tokens.ts words).
// Prototype only: every figure is read from the Tokens pages' records (lib/admin/token-dashboard.ts), said
// once by the header's badge.

import * as React from "react";
import { Clock01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Page, PillTabs, Skeleton } from "@/components/ideeza";
import { bucketsOf, changeOf, comparableOf, comparedOf, slicesOf, type Bucket, type Period } from "@/lib/admin/dashboard-data";
import type { DayRange } from "@/lib/blog/date-range";
import {
  allocationSlicesOf,
  campaignFundsOf,
  eventsInOf,
  fundRaisingOf,
  stakingByBucketOf,
  tokenCardsOf,
  tokenEventsOf,
  type TokenEvent,
} from "@/lib/admin/token-dashboard";
import { airdropTotalsOf, KIND_WORD } from "@/lib/admin/airdrop";
import { clockWords, countWords, dayWords, IDZ_SUPPLY, idzWords, momentOn, usdWords } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { BarChart, BarList, SERIES } from "../../dashboard/charts";
import { CARD, comparedWords, DashboardHeader, Figure, Head, PAIR, PartsCard, Totals, type Total } from "../../dashboard/parts";
import { usePeriodInAddress, ViewMenu, type PeriodChoice } from "../../dashboard/period";
import { TeamCard } from "./team-card";
import { useTokenFigures, type TokenFigures } from "./use-token-figures";

export const TOKENS_TITLE = "Token Analytics";

/** The Figma's period menu, in its order; its "Custom" opens the calendar. */
export const TOKEN_PERIODS: readonly PeriodChoice[] = [
  { span: "year", label: "Yearly" },
  { span: "month", label: "Monthly" },
  { span: "week", label: "Weekly" },
];
export const TOKEN_RANGE_LABEL = "Custom";

/** A chart beside a card two thirds its width, from a 1080 px page (Staking Overview beside Overall Airdrop). */
const WIDE_NARROW = "grid grid-cols-1 gap-[var(--layout-gutter)] [@container(min-width:1080px)]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";

const startMs = (r: DayRange) => momentOn(r.from, 0);
const endMs = (r: DayRange) => momentOn(r.to, 23, 59) + 59_999;

export function TokenAnalyticsPage() {
  const [period, setPeriod] = usePeriodInAddress();
  const f = useTokenFigures();
  return (
    <Page>
      <DashboardHeader
        title={TOKENS_TITLE}
        period={period}
        onPeriod={setPeriod}
        today={f?.today ?? null}
        periods={TOKEN_PERIODS}
        rangeLabel={TOKEN_RANGE_LABEL}
      />
      {f ? <Cards f={f} period={period} /> : <Loading />}
    </Page>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label={`Loading ${TOKENS_TITLE}`} className="flex flex-col gap-[var(--layout-gutter)]">
      <Skeleton className="h-[112px] w-full rounded-2xl" />
      <div className={PAIR}>
        <Skeleton className="h-[360px] w-full rounded-2xl" />
        <Skeleton className="h-[360px] w-full rounded-2xl" />
      </div>
      <Skeleton className="h-[360px] w-full rounded-2xl" />
    </div>
  );
}

type Span = { now: DayRange; before: DayRange; against: string; comparable: boolean };

/** A figure's change against the days before, or none when there is nothing to compare with (the days
 *  before come before launch, or counted nothing: "↗ 0%" from nothing would mislead). */
const changeIn = (span: Span, now: number, before: number) => (span.comparable && before > 0 ? changeOf(now, before) : undefined);

function Cards({ f, period }: { f: TokenFigures; period: Period }) {
  const span: Span = React.useMemo(() => ({ ...comparedOf(period, f.today), comparable: comparableOf(period, f.today) }), [period, f.today]);
  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      <TokenTotals f={f} span={span} />
      <div className={PAIR}>
        <AllocationCard />
        <FundRaisingCard f={f} span={span} />
      </div>
      <div className={WIDE_NARROW}>
        <StakingCard f={f} span={span} period={period} />
        <AirdropCard f={f} span={span} />
      </div>
      <CampaignFundsCard f={f} span={span} />
      <div className={PAIR}>
        <TeamCard vestings={f.vestings} now={f.now} />
        <EventsCard f={f} />
      </div>
    </div>
  );
}

// ── The four cards ───────────────────────────────────────────────────────────

/** Token Deployed, Total Purchase, Total Investor, Airdrop Points for the period, each against the same
 *  days one span earlier. */
function TokenTotals({ f, span }: { f: TokenFigures; span: Span }) {
  const ctx = { ico: f.ico, sales: f.sales, airdrops: f.airdrops, now: f.now, today: f.today };
  const now = tokenCardsOf(span.now, ctx);
  const before = tokenCardsOf(span.before, ctx);
  const change = (a: number, b: number) => changeIn(span, a, b);
  const items: Total[] = [
    { label: "Token Deployed", value: idzWords(now.deployed), change: change(now.deployed, before.deployed), against: span.against, note: "Put into the ICO contracts" },
    { label: "Total Purchase", value: idzWords(now.purchased), change: change(now.purchased, before.purchased), against: span.against, note: "Bought in the ICO" },
    { label: "Total Investor", value: countWords(now.investors), change: change(now.investors, before.investors), against: span.against, note: "Bought in the ICO or a private sale" },
    { label: "Airdrop Points", value: `${countWords(now.airdropPoints)} Points`, change: change(now.airdropPoints, before.airdropPoints), against: span.against, note: "Given in airdrops" },
  ];
  return <Totals label="$IDZ in the period" items={items} />;
}

// ── Total Allocation ─────────────────────────────────────────────────────────

/** The supply shared out: a row per part with its share and its bar (the plan; the period doesn't move it). */
function AllocationCard() {
  const id = React.useId();
  const rows = allocationSlicesOf().map((a) => ({ label: a.label, value: (a.pct * IDZ_SUPPLY) / 100, share: a.pct }));
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Total Allocation" />
      <Figure value={idzWords(IDZ_SUPPLY)} note="Every $IDZ there will ever be, and how it is shared out. The period doesn't change it." />
      <BarList label="Total Allocation, by part" rows={rows} unit="$IDZ" />
    </section>
  );
}

// ── Fund Raising Overview ────────────────────────────────────────────────────

const FUND_PARTS = [
  { key: "ico", label: "ICO" },
  { key: "ieo", label: "IEO" },
  { key: "campaign", label: "Total Campaign" },
  { key: "privateSale", label: "Private Sale" },
] as const;

/** What each way of selling $IDZ raised in the period, in dollars: one column each. */
function FundRaisingCard({ f, span }: { f: TokenFigures; span: Span }) {
  const id = React.useId();
  const ctx = { ico: f.ico, sales: f.sales, campaigns: f.campaigns, now: f.now, today: f.today };
  const now = fundRaisingOf(span.now, ctx);
  const before = fundRaisingOf(span.before, ctx);
  const total = FUND_PARTS.reduce((n, p) => n + now[p.key], 0);
  const totalBefore = FUND_PARTS.reduce((n, p) => n + before[p.key], 0);
  // Each column is a kind of sale, not a stretch of days: the chart's x-axis names them.
  const buckets: Bucket[] = FUND_PARTS.map((p) => ({ label: p.label, long: p.label, range: span.now }));
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Fund Raising Overview" />
      <Figure
        value={usdWords(total)}
        change={changeIn(span, total, totalBefore)}
        against={span.against}
        note={`Raised in the period. ${comparedWords(span.against)}`}
      />
      <BarChart label="Fund Raising Overview" buckets={buckets} series={[{ label: "Raised", values: FUND_PARTS.map((p) => now[p.key]), color: SERIES[0] }]} money />
    </section>
  );
}


// ── Staking Overview ─────────────────────────────────────────────────────────

type StakeView = "people" | "amount";
const STAKE_VIEWS: { id: StakeView; label: string }[] = [
  { id: "people", label: "People staking" },
  { id: "amount", label: "Staking amount" },
];

/** People who staked, or $IDZ staked, per day, week or month of the period. */
function StakingCard({ f, span, period }: { f: TokenFigures; span: Span; period: Period }) {
  const id = React.useId();
  const [view, setView] = React.useState<StakeView>("people");
  const buckets = React.useMemo(() => bucketsOf(period, f.today), [period, f.today]);
  const by = React.useMemo(() => stakingByBucketOf(buckets, f.now, f.stake), [buckets, f.now, f.stake]);
  // The whole period as one stretch: someone who staked twice counts once.
  const whole = (r: DayRange) => stakingByBucketOf([{ label: "", long: "", range: r }], f.now, f.stake);
  const now = whole(span.now);
  const before = whole(span.before);
  const people = view === "people";
  const value = people ? now.people[0] : now.amount[0];
  const prior = people ? before.people[0] : before.amount[0];
  const title = "Staking Overview";
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title={title}>
        <ViewMenu label={`${title}: what it counts`} value={view} options={STAKE_VIEWS} onChange={setView} />
      </Head>
      <Figure
        value={people ? countWords(value) : idzWords(value)}
        change={changeIn(span, value, prior)}
        against={span.against}
        note={`${people ? "People who staked $IDZ" : "$IDZ staked"} in the period. ${comparedWords(span.against)}`}
      />
      <BarChart
        label={people ? "People staking" : "Staking amount, in $IDZ"}
        buckets={buckets}
        series={[{ label: people ? "People staking" : "Staking amount ($IDZ)", values: people ? by.people : by.amount, color: SERIES[0] }]}
      />
    </section>
  );
}

// ── Overall Airdrop ──────────────────────────────────────────────────────────

/** The points given in the period by kind of airdrop. */
function AirdropCard({ f, span }: { f: TokenFigures; span: Span }) {
  const id = React.useId();
  const now = airdropTotalsOf(f.airdrops, startMs(span.now), endMs(span.now));
  const before = airdropTotalsOf(f.airdrops, startMs(span.before), endMs(span.before));
  const card = {
    value: now.all,
    change: changeIn(span, now.all, before.all) ?? 0,
    slices: slicesOf([
      [KIND_WORD.referral, now.referral],
      [KIND_WORD.direct, now.direct],
      [KIND_WORD.campaign, now.campaign],
    ]),
  };
  return (
    <PartsCard
      id={id}
      title="Overall Airdrop"
      card={card}
      hideChange={changeIn(span, now.all, before.all) === undefined}
      against={span.against}
      note={`Points given in the period. ${comparedWords(span.against)}`}
      unit="points"
    />
  );
}

// ── Fund Raising from Campaign ───────────────────────────────────────────────

/** Each presell campaign that took money in the period (Products › Campaign), named, largest first. */
function CampaignFundsCard({ f, span }: { f: TokenFigures; span: Span }) {
  const id = React.useId();
  const rows = campaignFundsOf(span.now, f.now, f.campaigns);
  const total = rows.reduce((n, r) => n + r.usd, 0);
  const before = campaignFundsOf(span.before, f.now, f.campaigns).reduce((n, r) => n + r.usd, 0);
  const shares = slicesOf(rows.map((r) => [r.name, r.usd]));
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Fund Raising from Campaign" />
      <Figure
        value={usdWords(total)}
        change={changeIn(span, total, before)}
        against={span.against}
        note={`Raised by presell campaigns in the period. ${comparedWords(span.against)}`}
      />
      {rows.length ? (
        <BarList label="Fund Raising from Campaign, by campaign" rows={shares} unit="raised" money />
      ) : (
        <p className="m-0 text-md leading-md text-text-secondary">No presell campaign took money in this period.</p>
      )}
    </section>
  );
}

// ── Events ───────────────────────────────────────────────────────────────────

type EventTab = "today" | "week" | "month";
const EVENT_TABS: { value: EventTab; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
];
const EVENT_EMPTY: Record<EventTab, string> = {
  today: "No token events today.",
  week: "No token events this week.",
  month: "No token events this month.",
};
/** The Figma's five events a tab; the rest are counted under them. */
const EVENTS_SHOWN = 5;

/** What happens on the token side today, this week or this month (sales opening and ending, lock-ups,
 *  stake configs, team releases, the IEO, campaign drops), from the records. */
function EventsCard({ f }: { f: TokenFigures }) {
  const id = React.useId();
  const panelId = React.useId();
  const [tab, setTab] = React.useState<EventTab>("today");
  const all = React.useMemo(
    () => tokenEventsOf({ ico: f.ico, stake: f.stake, vestings: f.vestings, campaigns: f.campaigns, networkName: f.networkName, now: f.now }),
    [f.ico, f.stake, f.vestings, f.campaigns, f.networkName, f.now],
  );
  const shown = eventsInOf(all, tab, f.today);
  const rest = shown.length - EVENTS_SHOWN;
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 id={id} className="m-0 text-md font-semibold leading-md text-text-primary">
          Events
        </h2>
        <PillTabs label="Events in" items={EVENT_TABS} value={tab} onChange={setTab} panelId={panelId} idOf={(v) => `${panelId}-${v}`} />
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${tab}`} className="flex flex-col gap-6">
        {shown.length === 0 ? (
          <p className="m-0 text-md leading-md text-text-secondary">{EVENT_EMPTY[tab]}</p>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-6 p-0">
            {shown.slice(0, EVENTS_SHOWN).map((e) => (
              <EventRow key={e.id} e={e} past={e.at < f.now} />
            ))}
          </ol>
        )}
        {rest > 0 && (
          <p className="m-0 text-sm leading-sm text-text-tertiary">
            {countWords(rest)} more {rest === 1 ? "event" : "events"} {tab === "week" ? "this week" : tab === "month" ? "this month" : "today"}.
          </p>
        )}
      </div>
    </section>
  );
}

/** The Figma's event: a bar at its left, the title, then who or what it is with and when. */
function EventRow({ e, past }: { e: TokenEvent; past: boolean }) {
  return (
    <li className={cn("flex flex-col gap-2 border-0 border-l-2 border-solid py-1 pl-6", past ? "border-border-strong" : "border-border-brand")}>
      <span className="text-md font-medium leading-md text-text-primary">{e.title}</span>
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm leading-sm text-text-secondary">
        <span>{e.with}</span>
        <span className="inline-flex items-center gap-2 tabular-nums">
          <Icon icon={Clock01Icon} size={14} className="text-[color:var(--color-icon-secondary)]" />
          <time dateTime={new Date(e.at).toISOString()}>
            {clockWords(e.at)} | {dayWords(e.at)}
          </time>
        </span>
      </span>
    </li>
  );
}
