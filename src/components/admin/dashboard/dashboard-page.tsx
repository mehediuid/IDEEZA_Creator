"use client";

// The Super Admin Dashboard (Figma Super Admin V2 › Super Admin Dashboard › Dashboard 59:2079), every
// card in the Figma's order: the four totals and Total Projects Created beside User, Freelancer,
// Manufacturer and Total Employees; Web Application Activity; NFT Product Sales; Service Provider
// Dynamics; $IDZ Token Dynamics; Cashflow; Total Fraud Cases; the app's four totals; Mobile Application
// Activity; IDEEZA's people; the four team cards; and the investor and user totals.
//
// Prototype only: sample figures (lib/admin/dashboard-data.ts), said once under the heading. Each card
// keeps its own period, as the Figma gives each its own control.
//
// One period for the whole page (owner 2026-12-13: "a central place to control it"): the date pill in
// the header, which stays at the top while the page scrolls (from 768 px). Every card that counts days
// follows it; the totals since launch and the team's head counts don't, and say so ("Since launch",
// "Today"). The Figma's control on each card is gone for it; a card keeps only what it counts (the
// activity cards' User / Service Provider menus).
//
// The Figma gives what each card shows; the look is the panel's own (owner 2026-12-13): the page frame
// and Page Header every panel page has (O01, O02), the Earn cards' frame (radius 2xl, the border, 16 px
// then 24 px in), the totals as the panel's StatCards (one box per figure, as Freelance draws them), and the charts in
// charts.tsx (thin bars on hairlines, one hue per series in a fixed order, a whole as one bar split
// into parts with its rows under it, named counts as a list of bars). Rows of cards line up: four
// across from a 1080 px page, two from 560 px; the charts two across from 1080 px.
//
// Fixed from the Figma, nothing dropped: the axis is linear (it read 0K · 10K · 100K at even steps);
// money is grouped by thousands ($1,293,562, not $12,93,562); shares add up to 100 (Manufacturer,
// Technician and Report cards read 40 % three or four times; Task Completion Rate 105 %); Total
// Employees and Total Employee read the same 300 (100 and 300 before); Total Fraud Cases' menu names
// fraud cases (it repeated Web Application Activity's "User activity"); legends follow the bars'
// order; the two IDZ legend words are one size; a period shows the days it covers.

import * as React from "react";
import NextLink from "next/link";
import { Page, Skeleton, linkVariants } from "@/components/ideeza";
import {
  averagesOf,
  bucketsOf,
  changeOf,
  comparedOf,
  countWords,
  moneyWords,
  peopleCard,
  orderStatesIn,
  pointsOf,
  projectsCard,
  shortWords,
  slicesOf,
  sumOf,
  teamCard,
  tilesOf,
  valuesOf,
  LAUNCH,
  type MetricKey,
  type PartsFigures,
  type Period,
} from "@/lib/admin/dashboard-data";
import { revenueSinceLaunchIn } from "@/lib/admin/books";
import { investorBookOf } from "@/lib/admin/investor-contacts";
import { investorTotalsOf } from "@/lib/admin/investors-data";
import { nftsListedIn, nftsSoldIn } from "@/lib/admin/market-ledger";
import { BASE_WORLD, employeesCard, staffOf, type World } from "@/lib/admin/payroll";
import { worldOf } from "@/lib/admin/payroll-actions";
import { staffOn } from "@/lib/admin/staff";
import type { WorkStore } from "@/lib/admin/staff-edits";
import { taskStatesOf, workBookOf } from "@/lib/admin/staff-work";
import { presenceOf } from "@/lib/admin/work-day";
import { usePayroll, useWorkStore } from "@/components/admin/members/use-members";
import { addDays, type DayKey, type DayRange } from "@/lib/blog/date-range";
import { useBooks, type Books } from "../finance/journal/use-journal";
import { useInvestorContacts } from "../investors/use-investor-contacts";
import { adminHref } from "../nav";
import { CashflowCard } from "./cashflow";
import { AreaChart, BarChart, BarList, Legend, SERIES, type ChartSeries } from "./charts";
import {
  CARD,
  comparisonOf,
  DashboardHeader,
  Figure,
  Head,
  ONE_TWO,
  PAIR,
  PartsCard,
  QUAD,
  SINCE_LAUNCH,
  SINCE_LAUNCH_MONTH,
  sum,
  Totals,
} from "./parts";
import { periodSearch, usePeriodInAddress, useToday, ViewMenu } from "./period";
import { useIco, useMinute } from "../tokens/use-token-stores";
import { tokenDynamicsOf } from "@/lib/admin/token-dashboard";

export function DashboardPage() {
  const today = useToday();
  const [period, setPeriod] = usePeriodInAddress();
  const books = useBooks();
  return (
    <Page>
      <DashboardHeader title="Dashboard" period={period} onPeriod={setPeriod} today={today} />
      {today && books ? <Cards today={today} period={period} books={books} /> : <Loading />}
    </Page>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the Dashboard" className="flex flex-col gap-[var(--layout-gutter)]">
      <Skeleton className="h-[112px] w-full rounded-2xl" />
      <div className={QUAD}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[280px] w-full rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-[360px] w-full rounded-2xl" />
    </div>
  );
}

function Cards({ today, period, books }: { today: DayKey; period: Period; books: Books }) {
  // IDEEZA's team is Payroll's staff: everyone working today (Finance › Payroll › Employee Salaries), with
  // anyone Members Manage hired or removed; the teams are Members Manage › Teams'.
  const payroll = usePayroll();
  const work = useWorkStore();
  const world = React.useMemo(() => (payroll.store ? worldOf(payroll.store) : BASE_WORLD), [payroll.store]);
  const staff = React.useMemo(() => staffOf(today, world), [today, world]);
  const teams = React.useMemo(() => {
    const gone = new Set(work.store?.teams.deleted ?? []);
    const sample = staffOn(today, world).teams.filter((x) => !gone.has(x.id)).length;
    return sample + (work.store?.teams.added ?? []).filter((x) => !gone.has(x.id)).length;
  }, [today, world, work.store]);
  const t = React.useMemo(() => tilesOf(today), [today]);
  // Everything IDEEZA has earned since launch: Finance Analytics' revenue, so the two pages agree.
  const revenue = React.useMemo(() => revenueSinceLaunchIn(books), [books]);
  // Investor › Analytics' totals, with the investors added or changed on Investor › Contact.
  const contacts = useInvestorContacts().store;
  const investors = React.useMemo(() => investorTotalsOf(today, contacts ? investorBookOf(contacts, today) : undefined), [today, contacts]);
  // Every NFT put on the Marketplace: NFT Marketplace's Total Listings.
  const nfts = React.useMemo(() => {
    const value = nftsListedIn({ from: LAUNCH, to: today }, today);
    return { value, change: changeOf(value, nftsListedIn({ from: LAUNCH, to: addDays(today, -30) }, today)) };
  }, [today]);
  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      <Totals
        label="Orders"
        items={[
          { label: "Total Revenue", value: moneyWords(revenue), note: SINCE_LAUNCH },
          { label: "Total Orders", value: countWords(t.orders), note: SINCE_LAUNCH },
          { label: "Active Orders", value: countWords(t.activeOrders), note: "Now" },
          { label: "Total Finished Orders", value: countWords(t.finishedOrders), note: SINCE_LAUNCH },
        ]}
      />
      <div className={QUAD}>
        <PeopleCard title="User" kind="user" today={today} period={period} />
        <PeopleCard title="Freelancer" kind="freelancer" today={today} period={period} />
        <PeopleCard title="Manufacturer" kind="manufacturer" today={today} period={period} />
        <EmployeesCard today={today} world={world} />
      </div>
      <div className={ONE_TWO}>
        <ProjectsCard today={today} period={period} />
        <ActivityCard
          title="Web Application Activity"
          today={today}
          period={period}
          views={[
            { id: "users", label: "User Activity", key: "webUsers", series: "users a day" },
            { id: "providers", label: "Service Provider Activity", key: "webProviders", series: "service providers a day" },
          ]}
        />
      </div>
      <div className={PAIR}>
        <BarsCard title="NFT Product Sales" today={today} period={period} series={NFT_SERIES} />
        <BarsCard
          title="Service Provider Dynamics"
          today={today}
          period={period}
          totalLabel="Total Orders"
          stacked
          series={ORDER_SERIES}
        />
        <TokenDynamicsCard today={today} period={period} />
        <CashflowCard books={books} period={period} />
      </div>

      <Totals
        label="Mobile app"
        items={[
          { label: "Total App Download", value: countWords(t.appDownloads), note: SINCE_LAUNCH },
          { label: "Total Active App User", value: countWords(t.activeAppUsers), note: "A day, over the last 30 days" },
          { label: "Total AR Video Generated", value: countWords(t.arVideos), note: SINCE_LAUNCH },
          { label: "Total Reels Views", value: shortWords(t.reelsViews), note: SINCE_LAUNCH },
        ]}
      />
      <div className={PAIR}>
        <ActivityCard title="Mobile Application Activity" today={today} period={period} views={[{ id: "app", label: "App Activity", key: "mobileUsers", series: "app users a day" }]} />
        <ActivityCard
          title="Total Fraud Cases"
          today={today}
          period={period}
          views={[
            { id: "users", label: "User Fraud Cases", key: "fraudUsers", series: "user fraud cases a day" },
            { id: "providers", label: "Service Provider Fraud Cases", key: "fraudProviders", series: "service provider fraud cases a day" },
          ]}
        />
      </div>

      <Totals
        label="IDEEZA's team"
        items={[
          { label: "Total Team", value: countWords(teams), note: "Today" },
          { label: "Total Employee", value: countWords(staff.employees), note: "Today" },
          { label: "Total Super Technician", value: countWords(staff.superTechnicians), note: "Today" },
          { label: "Total Technician", value: countWords(staff.technicians), note: "Today" },
        ]}
      />
      <div className={QUAD}>
        <TeamCard world={world} work={work.store} title="Technician Activity" kind="technician" today={today} period={period} unit="tasks" />
        <TeamCard world={world} work={work.store} title="Employee Activity" kind="employee" today={today} period={period} unit="employees" employees={staff.employees} />
        <TeamCard world={world} work={work.store} title="Task Completion Rate" kind="tasks" today={today} period={period} unit="tasks" />
        <TeamCard world={world} work={work.store} title="Report Activities" kind="reports" today={today} period={period} unit="reports" />
      </div>

      <Totals
        label="Investors and users"
        items={[
          { label: "Total Investor", value: countWords(investors.total), change: investors.totalChange, note: SINCE_LAUNCH_MONTH },
          { label: "Fund Receive", value: moneyWords(investors.raised.value), change: investors.raised.change, note: SINCE_LAUNCH_MONTH },
          { label: "Total NFT asset", value: countWords(nfts.value), change: nfts.change, note: SINCE_LAUNCH_MONTH },
          { label: "Total user", value: countWords(t.users.value), change: t.users.change, note: SINCE_LAUNCH_MONTH },
        ]}
      />
    </div>
  );
}

// ── Cards ────────────────────────────────────────────────────────────────────

function ProjectsCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const card = React.useMemo(() => projectsCard(period, today), [period, today]);
  const c = React.useMemo(() => comparisonOf(period, today), [period, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Total Projects Created" />
      <Figure value={countWords(card.value)} change={c.hideChange ? undefined : card.change} against={c.against} note={c.words} />
      <BarList label="Projects created in the period, by status" rows={card.bars} unit="projects" />
    </section>
  );
}

function PeopleCard({ title, kind, today, period }: { title: string; kind: "user" | "freelancer" | "manufacturer"; today: DayKey; period: Period }) {
  const id = React.useId();
  const card = React.useMemo(() => peopleCard(kind, period, today), [kind, period, today]);
  const c = React.useMemo(() => comparisonOf(period, today), [period, today]);
  // The User card opens Users › User Analytics, which reads the same people deeper (D10), in the same period.
  const head =
    kind === "user" ? (
      <NextLink href={`${adminHref("users")}${periodSearch(period)}`} className={linkVariants({ size: "sm" })}>
        User Analytics
      </NextLink>
    ) : undefined;
  return (
    <PartsCard id={id} title={title} card={card} against={c.against} hideChange={c.hideChange} note={c.words} unit={kind === "user" ? "users" : `${kind}s`} head={head} />
  );
}

/** The head count today, against a month ago: the period doesn't change it. */
function EmployeesCard({ today, world }: { today: DayKey; world: World }) {
  const id = React.useId();
  const card = React.useMemo(() => employeesCard(today, world), [today, world]);
  return <PartsCard id={id} title="Total Employees" card={card} against="a month ago" note="Today, compared with a month ago" unit="employees" />;
}

/** IDEEZA's team cards from Members Manage's own records, so the Dashboard and Members Manage agree:
 *  Technician Activity and Task Completion Rate count the tasks (Members Manage › Tasks) by where they stood
 *  at the end of the period; Employee Activity splits everyone's working days in it into Present, On Leave
 *  (paid leave) and Absent (unpaid leave), as Finance › Payroll's payslips have them. Report Activities
 *  stays the Dashboard's own. */
function teamFiguresOf(kind: "technician" | "employee" | "tasks" | "reports", period: Period, today: DayKey, employees: number, world: World, work: WorkStore | null): PartsFigures {
  if (kind === "reports") return teamCard(kind, period, today, employees);
  const { now, before } = comparedOf(period, today);
  if (kind === "employee") {
    const p = presenceOf(now.from, now.to > today ? today : now.to, world);
    return { value: employees, change: 0, slices: slicesOf([["Present", p.present], ["On Leave", p.leave], ["Absent", p.absent]]) };
  }
  const book = workBookOf(today, world);
  const states = (r: { from: DayKey; to: DayKey }) => taskStatesOf(book, r.from, r.to, kind === "technician", work);
  const n = states(now);
  const b = states(before);
  const total = (x: typeof n) => x.done + x.progress + x.overdue + x.waiting;
  const parts: [string, number][] =
    kind === "technician"
      ? [["Assigned", n.waiting], ["In Progress", n.progress], ["Completed", n.done], ["Overdue", n.overdue]]
      : [["Completed", n.done], ["In Progress", n.progress], ["Pending", n.waiting], ["Overdue", n.overdue]];
  return { value: total(n), change: changeOf(total(n), total(b)), slices: slicesOf(parts) };
}

function TeamCard({
  world,
  work,
  title,
  kind,
  today,
  period,
  unit,
  employees = 0,
}: {
  world: World;
  work: WorkStore | null;
  title: string;
  kind: "technician" | "employee" | "tasks" | "reports";
  today: DayKey;
  period: Period;
  unit: string;
  employees?: number;
}) {
  const id = React.useId();
  const card = React.useMemo(() => teamFiguresOf(kind, period, today, employees, world, work), [kind, period, today, employees, world, work]);
  const c = React.useMemo(() => comparisonOf(period, today), [period, today]);
  // Employee Activity is everyone on an average working day: there is no change to show.
  return kind === "employee" ? (
    <PartsCard id={id} title={title} card={card} hideChange note="On an average working day" unit={unit} />
  ) : (
    <PartsCard id={id} title={title} card={card} against={c.against} hideChange={c.hideChange} note={c.words} unit={unit} />
  );
}

/** A bar's figure: a sample metric, or a count from another page's records. */
type BarSource = MetricKey | ((r: DayRange, today: DayKey) => number);
/** NFTs sold: Purchase History's own sales. */
const NFT_SERIES: [string, BarSource][] = [["NFTs sold", nftsSoldIn]];
/** Service providers' orders by the day they came, each where it stands today: the tiles' own states. */
const ORDER_SERIES: [string, BarSource][] = [
  ["Active Order", (r, today) => orderStatesIn(r, today).inProgress],
  ["Pending Order", (r, today) => orderStatesIn(r, today).pending],
  ["Complete Order", (r, today) => orderStatesIn(r, today).complete],
  ["Rejected Order", (r, today) => orderStatesIn(r, today).rejected],
];
const barIn = (source: BarSource, r: DayRange, today: DayKey) => (typeof source === "function" ? source(r, today) : sumOf(source, r, today));

function BarsCard({
  title,
  today,
  period,
  series,
  stacked,
  totalLabel,
}: {
  title: string;
  today: DayKey;
  period: Period;
  series: [string, BarSource][];
  stacked?: boolean;
  totalLabel?: string;
}) {
  const id = React.useId();
  const buckets = React.useMemo(() => bucketsOf(period, today), [period, today]);
  const data: ChartSeries[] = React.useMemo(
    () =>
      series.map(([label, source], i) => ({
        label,
        values: typeof source === "function" ? buckets.map((b) => source(b.range, today)) : valuesOf(source, buckets, today),
        color: SERIES[i],
      })),
    [series, buckets, today],
  );
  // The whole period's own figures, not its rounded bars added up.
  const totals = React.useMemo(() => series.map(([, source]) => barIn(source, comparedOf(period, today).now, today)), [series, period, today]);
  const total = totalLabel ? sum(totals) : null;
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title={title} />
      {total !== null && totalLabel && <Figure value={countWords(total)} note={totalLabel} />}
      {data.length > 1 && <Legend items={data.map((s, i) => ({ label: s.label, color: s.color, value: countWords(totals[i]) }))} />}
      <BarChart label={title} buckets={buckets} series={data} stacked={stacked} />
    </section>
  );
}

/** "$IDZ Token Dynamics": what IDEEZA put into the ICO contracts and what was bought there, from Tokens ›
 *  ICO's own records (so Token Analytics and ICO show the same numbers). */
function TokenDynamicsCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const { store } = useIco();
  const now = useMinute();
  const buckets = React.useMemo(() => bucketsOf(period, today), [period, today]);
  const data: ChartSeries[] | null = React.useMemo(() => {
    if (!store || now === null) return null;
    const t = tokenDynamicsOf(buckets, { ico: store, now, today });
    return [
      { label: "Deployed", values: t.deployed, color: SERIES[0] },
      { label: "Purchased", values: t.purchased, color: SERIES[1] },
    ];
  }, [store, now, buckets, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="$IDZ Token Dynamics" />
      {data ? (
        <>
          <Legend items={data.map((s) => ({ label: s.label, color: s.color, value: countWords(sum(s.values)) }))} />
          <BarChart label="$IDZ Token Dynamics" buckets={buckets} series={data} />
        </>
      ) : (
        <Skeleton className="h-[240px] w-full" />
      )}
    </section>
  );
}

type View = { id: string; label: string; key: MetricKey; series: string };

function ActivityCard({ title, today, period, views }: { title: string; today: DayKey; period: Period; views: View[] }) {
  const id = React.useId();
  const [viewId, setViewId] = React.useState(views[0].id);
  const view = views.find((v) => v.id === viewId) ?? views[0];
  const points = React.useMemo(() => pointsOf(period, today), [period, today]);
  const axis = React.useMemo(() => bucketsOf(period, today), [period, today]);
  // Each point is its day or week's average day, so a week cut by today reads as a whole one.
  const values = React.useMemo(() => averagesOf(view.key, points, today), [view.key, points, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title={title} wrap>
        {views.length > 1 && <ViewMenu value={viewId} options={views.map((v) => ({ id: v.id, label: v.label }))} onChange={setViewId} label={title} />}
      </Head>
      <AreaChart label={`${title}: ${view.label}`} seriesLabel={view.series} points={points} values={values} axis={axis} />
    </section>
  );
}
