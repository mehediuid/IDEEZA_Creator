"use client";

// Service Provider › Analytics (Figma Super Admin V2 › Service Provider › Analythics, 396:69746), every part
// in its order: the five order totals; Service Provider Cashflow beside the Manufacturer and Freelancer
// cards; Manufacturer and Freelancer Demography; the top manufacturers and freelancers.
//
// Drawn as User Analytics is, with the Dashboard's pieces and the same answers the owner gave there
// (plan https://claude.ai/artifact/NxyiZJcoXoMRKN6VARo86P, 2026-12-13 "all recommended"): one period for the
// page in the header (the Figma's Monthly and Weekly on each card are gone); the pies are a bar in parts
// with a row each; the bars have no tracks and a linear axis; the maps are our own dots. Each row reads
// Manufacturer then Freelancer, as the Figma's first two rows do (its tables had flipped them).
// Prototype only: sample figures (lib/admin/providers-data.ts), said once by the header's badge.

import * as React from "react";
import NextLink from "next/link";
import { AvatarLabelGroup, Page, Skeleton, linkVariants } from "@/components/ideeza";
import { Rating } from "@/components/freelance/kit";
import { countWords, moneyWords, peopleCard, type Period } from "@/lib/admin/dashboard-data";
import { providerCashflowOf, providerDemographyOf, providerTotalsOf, topProvidersOf, type ProviderKind, type TopProvider } from "@/lib/admin/providers-data";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { BarChart, Legend, SERIES, type ChartSeries } from "../dashboard/charts";
import { DemographyCard } from "../dashboard/demography";
import { CARD, comparisonOf, DashboardHeader, Head, PAIR, PartsCard, QUAD, SINCE_LAUNCH, Totals } from "../dashboard/parts";
import { useAdminProviders } from "./use-admin-providers";
import { usePeriodInAddress, useToday } from "../dashboard/period";
import { adminHref } from "../nav";

export const PROVIDERS_TITLE = "Service Provider Analytics";

export function ProvidersAnalyticsPage() {
  const today = useToday();
  const [period, setPeriod] = usePeriodInAddress();
  return (
    <Page>
      <DashboardHeader title={PROVIDERS_TITLE} period={period} onPeriod={setPeriod} today={today} />
      {today ? <Cards today={today} period={period} /> : <Loading />}
    </Page>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label={`Loading ${PROVIDERS_TITLE}`} className="flex flex-col gap-[var(--layout-gutter)]">
      <Skeleton className="h-[112px] w-full rounded-2xl" />
      <div className={QUAD}>
        <Skeleton className="h-[320px] w-full rounded-2xl [@container(min-width:560px)]:col-span-2" />
        <Skeleton className="h-[320px] w-full rounded-2xl" />
        <Skeleton className="h-[320px] w-full rounded-2xl" />
      </div>
      <Skeleton className="h-[420px] w-full rounded-2xl" />
    </div>
  );
}

function Cards({ today, period }: { today: DayKey; period: Period }) {
  const t = React.useMemo(() => providerTotalsOf(today), [today]);
  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      {/* Every order service providers got and where it stands: the four add up to the total. */}
      <Totals
        label="Service provider orders"
        items={[
          { label: "Total Orders", value: countWords(t.total), note: SINCE_LAUNCH },
          { label: "Pending Orders", value: countWords(t.pending), note: "Now" },
          { label: "In Progress Orders", value: countWords(t.inProgress), note: "Now" },
          { label: "Complete Orders", value: countWords(t.complete), note: SINCE_LAUNCH },
          { label: "Rejected Orders", value: countWords(t.rejected), note: SINCE_LAUNCH },
        ]}
      />
      {/* The cashflow takes half the row from a 1080 px page, as the Figma's; the two cards a quarter each. */}
      <div className={QUAD}>
        <CashflowCard today={today} period={period} />
        <ProviderCard kind="manufacturer" today={today} period={period} />
        <ProviderCard kind="freelancer" today={today} period={period} />
      </div>
      <div className={PAIR}>
        <ProviderDemography kind="manufacturer" today={today} />
        <ProviderDemography kind="freelancer" today={today} />
      </div>
      <div className={PAIR}>
        <TopCard kind="manufacturer" today={today} period={period} />
        <TopCard kind="freelancer" today={today} period={period} />
      </div>
    </div>
  );
}

const TITLE: Record<ProviderKind, string> = { manufacturer: "Manufacturer", freelancer: "Freelancer" };
const PEOPLE: Record<ProviderKind, string> = { manufacturer: "manufacturers", freelancer: "freelancers" };

// ── Money ────────────────────────────────────────────────────────────────────

/** What service providers were paid beside IDEEZA's fee on it, per day, week or month. */
function CashflowCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const flow = React.useMemo(() => providerCashflowOf(period, today), [period, today]);
  const series: ChartSeries[] = React.useMemo(
    () => [
      { label: "Service provider earning", values: flow.earning, color: SERIES[0] },
      { label: "IDEEZA fees", values: flow.fees, color: SERIES[1] },
    ],
    [flow],
  );
  return (
    <section aria-labelledby={id} className={cn(CARD, "[@container(min-width:560px)]:col-span-2")}>
      <Head id={id} title="Service Provider Cashflow" />
      <div className="flex flex-col gap-3">
        <Legend items={series.map((s, i) => ({ label: s.label, color: s.color, value: moneyWords(i === 0 ? flow.totals.freelance + flow.totals.manufacturing : flow.totals.fees) }))} />
        <p className="m-0 text-sm leading-sm text-text-tertiary">
          Service provider earning: what freelancers and manufacturers were paid. IDEEZA fees: the 10% fee on freelance work; manufacturing has no fee.
        </p>
      </div>
      <BarChart label="Service Provider Cashflow" buckets={flow.buckets} series={series} money />
    </section>
  );
}

// ── People ───────────────────────────────────────────────────────────────────

/** The Dashboard's Manufacturer and Freelancer cards: everyone who had joined by the period's last day so
 *  far, by who joined in it, who came back in it and who didn't come. */
function ProviderCard({ kind, today, period }: { kind: ProviderKind; today: DayKey; period: Period }) {
  const id = React.useId();
  const card = React.useMemo(() => peopleCard(kind, period, today), [kind, period, today]);
  const c = React.useMemo(() => comparisonOf(period, today), [period, today]);
  return <PartsCard id={id} title={TITLE[kind]} card={card} against={c.against} hideChange={c.hideChange} note={c.words} unit={PEOPLE[kind]} />;
}

/** Where every manufacturer or freelancer on IDEEZA is: the map and the first five countries. */
function ProviderDemography({ kind, today }: { kind: ProviderKind; today: DayKey }) {
  const data = React.useMemo(() => providerDemographyOf(kind, today), [kind, today]);
  const who = PEOPLE[kind];
  return (
    <DemographyCard
      title={`${TITLE[kind]} Demography`}
      note={`Every ${kind} on IDEEZA, by country. ${SINCE_LAUNCH}.`}
      data={data}
      unit={who}
    />
  );
}

// ── The top tables ───────────────────────────────────────────────────────────

/** The five who earned the most in the period, then finished the most orders. A table from a 480 px card;
 *  under it each one is two lines. */
function TopCard({ kind, today, period }: { kind: ProviderKind; today: DayKey; period: Period }) {
  const id = React.useId();
  const { store } = useAdminProviders();
  const rows = React.useMemo(() => (store ? topProvidersOf(kind, period, today, store) : []), [kind, period, today, store]);
  const title = `Top ${TITLE[kind]}`;
  return (
    // The card is its own size container: the table shows from a 480 px card.
    <section aria-labelledby={id} className={cn(CARD, "[container-type:inline-size]")}>
      <div className="flex flex-col gap-1">
        <Head id={id} title={title} />
        <span className="text-sm leading-sm text-text-tertiary">Most earned in the period, then most orders completed.</span>
      </div>
      <TopTable title={title} rows={rows} />
      <TopList title={title} rows={rows} />
      <div className="flex justify-end">
        <NextLink href={adminHref("service-provider/providers")} className={linkVariants({ size: "sm" })}>
          See all service providers<span className="sr-only">: Service Provider › Service Providers</span>
        </NextLink>
      </div>
    </section>
  );
}

const TH = "whitespace-nowrap px-4 pb-4 text-left text-sm font-medium leading-sm text-text-tertiary";
const TD = "border-0 border-t border-solid border-border-subtle px-4 py-5 text-md leading-md text-text-primary";

function TopTable({ title, rows }: { title: string; rows: TopProvider[] }) {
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
              Rating
            </th>
            <th scope="col" className={cn(TH, "text-right")}>
              Earning
            </th>
            <th scope="col" className={cn(TH, "pr-0 text-right")}>
              Complete Orders
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row" className={cn(TD, "pl-0 text-left font-regular")}>
                <AvatarLabelGroup name={r.name} supporting={r.caption} initials={r.initials} color={r.color} />
              </th>
              <td className={TD}>
                <Rating f={r} compact />
              </td>
              <td className={cn(TD, "text-right tabular-nums")}>{moneyWords(r.earning)}</td>
              <td className={cn(TD, "pr-0 text-right tabular-nums")}>{countWords(r.completed)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TopList({ title, rows }: { title: string; rows: TopProvider[] }) {
  return (
    <ol aria-label={`${title} in the period`} className="m-0 flex list-none flex-col p-0 [@container(min-width:480px)]:hidden">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-3 border-0 border-t border-solid border-border-subtle py-5 first:border-t-0 first:pt-0">
          <AvatarLabelGroup name={r.name} supporting={r.caption} initials={r.initials} color={r.color} />
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm leading-sm text-text-secondary">
            <Rating f={r} compact />
            <span className="tabular-nums">
              <span className="font-medium text-text-primary">{moneyWords(r.earning)}</span> earned
            </span>
            <span className="tabular-nums">
              <span className="font-medium text-text-primary">{countWords(r.completed)}</span> {r.completed === 1 ? "order" : "orders"} completed
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
