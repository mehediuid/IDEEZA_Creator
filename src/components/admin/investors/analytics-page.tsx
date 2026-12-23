"use client";

// Investor › Analytics (Figma Super Admin V2 › Investor › Analythics, 2634:60715), every part in its order:
// Quick Start in the header; the five investor totals; Referral Stats, Investment Breakdown and Top
// Investment Round; Shares valuation; Investor Demography beside Recent Join Investor.
//
// Drawn as User Analytics and Service Provider Analytics are, with the Dashboard's pieces and the same
// answers the owner gave there (plan https://claude.ai/artifact/NxyiZJcoXoMRKN6VARo86P, 2026-12-13 "all
// recommended"): one period for the page in the header (the Figma's Monthly on each card and the
// valuation's Weekly · Monthly · Yearly are that one period); the rings are a bar in parts with a row
// each; the axis is linear; the map is our own dots. Prototype only: sample figures
// (lib/admin/investors-data.ts), said once by the header's badge.

import * as React from "react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, Menu, Page, Skeleton } from "@/components/ideeza";
import { comparableOf, comparedOf, countWords, moneyWords, type Period } from "@/lib/admin/dashboard-data";
import {
  investmentBreakdownOf,
  investorDemographyOf,
  investorTotalsOf,
  ownershipWords,
  recentInvestorsOf,
  RECENT_SORTS,
  referralCardOf,
  roundsCardOf,
  valuationLineOf,
  type InvestorBook,
  type RecentInvestor,
  type RecentSort,
  type RoundsCard as Rounds,
} from "@/lib/admin/investors-data";
import { investorBookOf } from "@/lib/admin/investor-contacts";
import { dayWords } from "@/lib/admin/user-management";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { AreaChart, ShareBar } from "../dashboard/charts";
import { DemographyCard } from "../dashboard/demography";
import { CARD, comparedWords, DashboardHeader, Figure, Head, PAIR, PartsCard, SINCE_LAUNCH, SINCE_LAUNCH_MONTH, Totals, TRIO } from "../dashboard/parts";
import { usePeriodInAddress, useToday, ViewMenu } from "../dashboard/period";
import { adminHref } from "../nav";
import { useInvestorContacts } from "./use-investor-contacts";

export const INVESTORS_TITLE = "Investor Analytics";

export function InvestorAnalyticsPage() {
  const today = useToday();
  const [period, setPeriod] = usePeriodInAddress();
  const contacts = useInvestorContacts().store;
  // The samples with what the admin added, changed or deleted on Investor › Contact.
  const book = React.useMemo(() => (contacts && today ? investorBookOf(contacts, today) : null), [contacts, today]);
  return (
    <Page>
      <DashboardHeader title={INVESTORS_TITLE} period={period} onPeriod={setPeriod} today={today} actions={<QuickStart />} />
      {today && book ? <Cards today={today} period={period} book={book} /> : <Loading />}
    </Page>
  );
}

/** The Figma's Quick Start: the three things an admin starts from here, each on the Investor page it
 *  belongs to (those pages come next). */
export const QUICK_START = [
  { id: "add", label: "Add New Investor", slug: "investor/contact?add=1" },
  { id: "documents", label: "Send documents", slug: "investor/documents?send=1" },
  { id: "news", label: "Add News & updates", slug: "investor/news/new" },
] as const;

function QuickStart() {
  return (
    <Menu
      label="Quick Start"
      align="end"
      items={QUICK_START.map((q) => ({ id: q.id, label: q.label, href: adminHref(q.slug) }))}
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
    <div aria-busy="true" aria-label={`Loading ${INVESTORS_TITLE}`} className="flex flex-col gap-[var(--layout-gutter)]">
      <Skeleton className="h-[112px] w-full rounded-2xl" />
      <div className={TRIO}>
        <Skeleton className="h-[320px] w-full rounded-2xl" />
        <Skeleton className="h-[320px] w-full rounded-2xl" />
        <Skeleton className="h-[320px] w-full rounded-2xl" />
      </div>
      <Skeleton className="h-[320px] w-full rounded-2xl" />
    </div>
  );
}

type CardProps = { today: DayKey; period: Period; book: InvestorBook };

/** What a card's change is against, or nothing before launch to compare the period with. */
function againstOf(period: Period, today: DayKey): { against: string | undefined; words: string } {
  if (!comparableOf(period, today)) return { against: undefined, words: period.span === "all" ? SINCE_LAUNCH : "Nothing earlier to compare with" };
  const { against } = comparedOf(period, today);
  return { against, words: comparedWords(against) };
}

function Cards({ today, period, book }: CardProps) {
  const t = React.useMemo(() => investorTotalsOf(today, book), [today, book]);
  const places = React.useMemo(() => investorDemographyOf(today, book), [today, book]);
  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      {/* Raised is the Dashboard's Fund Receive and Total Investor its Total Investor; active and inactive add up to it. */}
      <Totals
        label="Investors"
        items={[
          { label: "Total Raised (USD)", value: moneyWords(t.raised.value), change: t.raised.change, note: SINCE_LAUNCH_MONTH },
          { label: "Average Investment", value: moneyWords(t.average.value), change: t.average.change, note: SINCE_LAUNCH_MONTH },
          { label: "Total Investor", value: countWords(t.total), note: SINCE_LAUNCH },
          { label: "Active Investor", value: countWords(t.active), note: "Now · holding shares" },
          { label: "Inactive Investors", value: countWords(t.inactive), note: "Now · sold every share" },
        ]}
      />
      <div className={TRIO}>
        <ReferralCard today={today} period={period} />
        <BreakdownCard today={today} period={period} book={book} />
        <RoundsCard today={today} period={period} book={book} />
      </div>
      <ValuationCard today={today} period={period} book={book} />
      <div className={PAIR}>
        <DemographyCard
          title="Investor Demography"
          note={`Every investor in IDEEZA, by country. ${SINCE_LAUNCH}.`}
          data={places}
          unit="investors"
        />
        <RecentCard today={today} period={period} book={book} />
      </div>
    </div>
  );
}

// ── Money in the period ──────────────────────────────────────────────────────

/** Who came through an invitation in the period, who of them invested, and how much they put in. */
function ReferralCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const card = React.useMemo(() => referralCardOf(period, today), [period, today]);
  const { against, words } = againstOf(period, today);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Referral Stats" />
      <Figure value={moneyWords(card.money)} change={card.change ?? undefined} against={against} note={`Invested through referrals. ${words}`} />
      <div className="flex flex-col gap-6">
        <p className="m-0 text-md leading-md text-text-secondary">
          <span className="font-medium tabular-nums text-text-primary">{countWords(card.referred)}</span> direct referrals ·{" "}
          <span className="font-medium tabular-nums text-text-primary">{card.conversion}%</span> conversion rate
        </p>
        <ShareBar
          label="Referral Stats: who invested"
          slices={[
            { label: "Invested", value: card.invested, share: card.conversion },
            { label: "Haven't invested yet", value: card.referred - card.invested, share: card.referred ? 100 - card.conversion : 0 },
          ]}
          unit="people"
        />
      </div>
    </section>
  );
}

/** The period's money by who invested it. */
function BreakdownCard({ today, period, book }: CardProps) {
  const id = React.useId();
  const card = React.useMemo(() => investmentBreakdownOf(period, today, book), [period, today, book]);
  const { against, words } = againstOf(period, today);
  return <PartsCard id={id} title="Investment Breakdown" card={{ ...card, change: card.change ?? 0 }} hideChange={card.change === null} against={against} note={`Invested in the period. ${words}`} unit="invested" money />;
}

/** The period's money by the round it went to; the rounds it didn't touch in one line of words. */
function RoundsCard({ today, period, book }: CardProps) {
  const id = React.useId();
  const card = React.useMemo(() => roundsCardOf(period, today, book), [period, today, book]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Top Investment Round" />
      <Figure value={moneyWords(card.top?.value ?? 0)} note={card.top ? `${card.top.name} raised the most in the period` : "Nothing was raised in the period"} />
      <div className="flex flex-col gap-6">
        {card.slices.length > 0 && <ShareBar label="Top Investment Round: money by round" slices={card.slices} unit="raised" money />}
        {card.others.length > 0 && <p className="m-0 text-sm leading-sm text-text-tertiary">{othersWords(card.others)}</p>}
      </div>
    </section>
  );
}

/** "Pre-seed closed on 31 Mar 2025. Series B and IPO haven't opened yet." */
export function othersWords(others: Rounds["others"]): string {
  const later = others.filter((o) => o.state === "later").map((o) => o.name);
  const said = others
    .filter((o) => o.state !== "later")
    .map((o) => (o.state === "closed" && o.to ? `${o.name} closed on ${dayWords(o.to)}.` : `${o.name} is open now.`));
  if (later.length) said.push(`${later.join(" and ")} ${later.length === 1 ? "hasn't" : "haven't"} opened yet.`);
  return said.join(" ");
}

// ── Shares valuation ─────────────────────────────────────────────────────────

function ValuationCard({ today, period, book }: CardProps) {
  const id = React.useId();
  const line = React.useMemo(() => valuationLineOf(period, today, book), [period, today, book]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="Shares valuation" />
        <span className="text-sm leading-sm text-text-tertiary">What every investor&apos;s shares are worth at the open round&apos;s price, at the end of each day or week.</span>
      </div>
      <AreaChart label="Shares valuation" seriesLabel="Shares valuation" points={line.points} values={line.values} axis={line.axis} money />
    </section>
  );
}

// ── Recent Join Investor ─────────────────────────────────────────────────────

/** Who invested in the period, newest first or the largest part first. A table from a 480 px card;
 *  under it each one is two lines. */
function RecentCard({ today, period, book }: CardProps) {
  const id = React.useId();
  const [sort, setSort] = React.useState<RecentSort>("newest");
  const rows = React.useMemo(() => recentInvestorsOf(period, today, sort, 6, book), [period, today, sort, book]);
  const title = "Recent Join Investor";
  return (
    // The card is its own size container: the table shows from a 480 px card.
    <section aria-labelledby={id} className={cn(CARD, "[container-type:inline-size]")}>
      <div className="flex flex-col gap-1">
        <Head id={id} title={title}>
          <ViewMenu label={`${title}: order`} value={sort} options={RECENT_SORTS} onChange={setSort} />
        </Head>
        <span className="text-sm leading-sm text-text-tertiary">Who invested in the period, up to six. Ownership is their part of every share IDEEZA has issued.</span>
      </div>
      {rows.length ? (
        <>
          <RecentTable title={title} rows={rows} />
          <RecentList title={title} rows={rows} />
        </>
      ) : (
        <p className="m-0 text-md leading-md text-text-secondary">No investor joined in this period.</p>
      )}
    </section>
  );
}

/** Under the name: who they are and what they put in (the Figma's line read "Menufetuerar"). */
const captionOf = (r: RecentInvestor) => `${r.type} · ${moneyWords(r.invested)}`;

const TH = "whitespace-nowrap px-6 pb-4 text-left text-sm font-medium leading-sm text-text-tertiary";
const TD = "border-0 border-t border-solid border-border-subtle px-6 py-5 text-md leading-md text-text-primary";

function RecentTable({ title, rows }: { title: string; rows: RecentInvestor[] }) {
  return (
    <div className="hidden overflow-x-auto [@container(min-width:480px)]:block">
      <table className="w-full border-collapse">
        <caption className="sr-only">{title} in the period</caption>
        <thead>
          <tr>
            <th scope="col" className={cn(TH, "pl-0")}>
              Name
            </th>
            <th scope="col" className={TH}>
              Date
            </th>
            <th scope="col" className={cn(TH, "text-right")}>
              Ownership
            </th>
            <th scope="col" className={cn(TH, "pr-0")}>
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row" className={cn(TD, "pl-0 text-left font-regular")}>
                <AvatarLabelGroup name={r.name} supporting={captionOf(r)} initials={r.initials} color={r.color} />
              </th>
              <td className={cn(TD, "whitespace-nowrap")}>{dayWords(r.joinedOn)}</td>
              <td className={cn(TD, "whitespace-nowrap text-right tabular-nums")}>{ownershipWords(r.ownership)}</td>
              <td className={cn(TD, "pr-0")}>
                <Badge tone={r.status === "Active" ? "success" : "neutral"}>{r.status}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RecentList({ title, rows }: { title: string; rows: RecentInvestor[] }) {
  return (
    <ol aria-label={`${title} in the period`} className="m-0 flex list-none flex-col p-0 [@container(min-width:480px)]:hidden">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-3 border-0 border-t border-solid border-border-subtle py-5 first:border-t-0 first:pt-0">
          <AvatarLabelGroup name={r.name} supporting={captionOf(r)} initials={r.initials} color={r.color} />
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm leading-sm text-text-secondary">
            <span>Joined {dayWords(r.joinedOn)}</span>
            <span className="tabular-nums">
              <span className="font-medium text-text-primary">{ownershipWords(r.ownership)}</span> ownership
            </span>
            <Badge tone={r.status === "Active" ? "success" : "neutral"}>{r.status}</Badge>
          </span>
        </li>
      ))}
    </ol>
  );
}
