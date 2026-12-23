"use client";

// Users › User Analytics (Figma Super Admin V2 › Analythics, 1156:8017), every part
// in its order: the five totals; User, Order and Subscription Overview; Users Cashflow; User
// Demography; Top Active User. Built to the plan https://claude.ai/artifact/NxyiZJcoXoMRKN6VARo86P with
// every recommended answer (owner 2026-12-13).
//
// Drawn as the Dashboard is, with its pieces (dashboard/parts.tsx, dashboard/charts.tsx): one period for
// the page in the header (D1: the Figma's Monthly / Weekly on each card are gone); the pies are a bar in
// parts with a row each; the bars have no tracks and a linear axis; the map is our own dots (D6).
// Prototype only: sample figures (lib/admin/users-data.ts), said once by the header's badge.

import * as React from "react";
import NextLink from "next/link";
import { AvatarLabelGroup, Badge, Page, Skeleton, linkVariants } from "@/components/ideeza";
import { bucketsOf, comparedOf, countWords, moneyWords, rangeOf, type Period } from "@/lib/admin/dashboard-data";
import { ideezaEarningIn } from "@/lib/admin/books";
import { salesDollarsIn } from "@/lib/admin/market-ledger";
import { storiesPublishedIn } from "@/lib/admin/success-stories";
import {
  demographyOf,
  orderOverview,
  subscriptionOverview,
  userOverview,
  userTotalsOf,
} from "@/lib/admin/users-data";
import { blogPostsOf } from "@/lib/admin/blog";
import { topActiveUsers, type ActiveUser } from "@/lib/admin/user-management";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { BarChart, Legend, SERIES, type ChartSeries } from "../dashboard/charts";
import { DemographyCard } from "../dashboard/demography";
import { CARD, comparisonOf, DashboardHeader, Head, PAIR, PartsCard, SINCE_LAUNCH, SINCE_LAUNCH_MONTH, Totals, TRIO } from "../dashboard/parts";
import { periodSearch, usePeriodInAddress, useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { useProjectRows } from "../stories/story-parts";
import { useStories } from "../stories/use-stories";
import { useBlogCountSources } from "../blog/use-blog-count";
import { useBooks, type Books } from "../finance/journal/use-journal";
import { useAdminUsers } from "./use-admin-users";

export function UsersPage() {
  const today = useToday();
  const [period, setPeriod] = usePeriodInAddress();
  const books = useBooks();
  return (
    <Page>
      <DashboardHeader title="User Analytics" period={period} onPeriod={setPeriod} today={today} />
      {today && books ? <Cards today={today} period={period} books={books} /> : <Loading />}
    </Page>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading User Analytics" className="flex flex-col gap-[var(--layout-gutter)]">
      <Skeleton className="h-[112px] w-full rounded-2xl" />
      <div className={TRIO}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[280px] w-full rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-[420px] w-full rounded-2xl" />
    </div>
  );
}

/** A link to a Users page that keeps the period you picked. */
const usersHref = (page: string, period: Period) => `${adminHref(page ? `users/${page}` : "users")}${periodSearch(period)}`;

function Cards({ today, period, books }: { today: DayKey; period: Period; books: Books }) {
  const t = React.useMemo(() => userTotalsOf(today), [today]);
  // Success stories: the stories on Success Story › Manage Stories published in the period.
  const { store: stories } = useStories();
  const projects = useProjectRows();
  const range = React.useMemo(() => rangeOf(period, today), [period, today]);
  // Blog posts: the live blogs on the Blog page.
  const blogs = useBlogCountSources();
  const posts = React.useMemo(() => (blogs ? blogPostsOf(today, {}, blogs) : null), [blogs, today]);
  const published = React.useMemo(() => (stories ? storiesPublishedIn(range.from, range.to, stories, projects) : null), [stories, projects, range]);
  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      <Totals
        label="Users"
        items={[
          { label: "Total users", value: countWords(t.users.value), change: t.users.change, note: SINCE_LAUNCH_MONTH },
          { label: "On the waitlist", value: countWords(t.waitlist), note: "Now" },
          { label: "Success stories", value: published === null ? "–" : countWords(published), note: "Published in the period" },
          { label: "Reports", value: countWords(t.reports), note: SINCE_LAUNCH },
          { label: "Blog posts", value: posts === null ? "–" : countWords(posts), note: SINCE_LAUNCH },
        ]}
      />
      <div className={TRIO}>
        <UserOverviewCard today={today} period={period} />
        <OrderOverviewCard today={today} period={period} />
        <SubscriptionCard today={today} />
      </div>
      <div className={PAIR}>
        <CashflowCard today={today} period={period} books={books} />
        <UsersDemography today={today} />
      </div>
      <TopUsersCard today={today} period={period} />
    </div>
  );
}

// ── The overview cards ───────────────────────────────────────────────────────

/** Everyone in one group for the period (D2); the figure is the active ones, New + Recurring. */
function UserOverviewCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const card = React.useMemo(() => userOverview(period, today), [period, today]);
  const c = React.useMemo(() => comparisonOf(period, today), [period, today]);
  return (
    <PartsCard
      id={id}
      title="User Overview"
      card={card}
      against={c.against}
      hideChange={c.hideChange}
      note={`Active: new and recurring users. ${c.words}.`}
      unit="users"
    />
  );
}

/** The orders users placed in the period with a manufacturer or a freelancer (D4). */
function OrderOverviewCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const card = React.useMemo(() => orderOverview(period, today), [period, today]);
  const c = React.useMemo(() => comparisonOf(period, today), [period, today]);
  return (
    <PartsCard
      id={id}
      title="Order Overview"
      card={card}
      against={c.against}
      hideChange={c.hideChange}
      note={`Orders placed. ${c.words}.`}
      unit="orders"
      head={
        <NextLink href={usersHref("orders", period)} className={linkVariants({ size: "sm" })}>
          Orders<span className="sr-only">: Users › Orders</span>
        </NextLink>
      }
    />
  );
}

/** Everyone today by plan (D3: IDEEZA's own plans); the period doesn't change it. */
function SubscriptionCard({ today }: { today: DayKey }) {
  const id = React.useId();
  const card = React.useMemo(() => subscriptionOverview(today), [today]);
  return <PartsCard id={id} title="Subscription Overview" card={card} against="a month ago" note="Today, by plan. Compared with a month ago." unit="users" />;
}

// ── Money and places ─────────────────────────────────────────────────────────

/** Users' sales on the marketplace beside what users paid IDEEZA (D5), per day, week or month. */
function CashflowCard({ today, period, books }: { today: DayKey; period: Period; books: Books }) {
  const id = React.useId();
  const buckets = React.useMemo(() => bucketsOf(period, today), [period, today]);
  // IDEEZA earning is Finance Analytics' Subscription + AI Credit + Premium parts + Marketplace fee for the same days.
  const series: ChartSeries[] = React.useMemo(
    () => [
      { label: "Users' sales", color: SERIES[0], values: buckets.map((b) => salesDollarsIn(b.range, today)) },
      { label: "IDEEZA earning", color: SERIES[1], values: buckets.map((b) => ideezaEarningIn(books, b.range)) },
    ],
    [buckets, today, books],
  );
  // The whole period's own figures, not its rounded bars added up.
  const totals = React.useMemo(() => {
    const { now } = comparedOf(period, today);
    return [salesDollarsIn(now, today), ideezaEarningIn(books, now)];
  }, [period, today, books]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Users Cashflow" />
      <div className="flex flex-col gap-3">
        <Legend items={series.map((s, i) => ({ label: s.label, color: s.color, value: moneyWords(totals[i]) }))} />
        <p className="m-0 text-sm leading-sm text-text-tertiary">
          Users&apos; sales: what users sold on the marketplace. IDEEZA earning: what users paid IDEEZA for plans, credits, premium parts and the 2.5% marketplace fee.
        </p>
      </div>
      <BarChart label="Users Cashflow" buckets={buckets} series={series} money />
    </section>
  );
}

/** Where everyone with an account is (D7: since launch): the map and the first five countries. */
function UsersDemography({ today }: { today: DayKey }) {
  const data = React.useMemo(() => demographyOf(today), [today]);
  return <DemographyCard title="User Demography" note={`Everyone with an account, by country. ${SINCE_LAUNCH}.`} data={data} unit="users" />;
}

// ── Top Active User ──────────────────────────────────────────────────────────

/** The five who made the most in the period (D9): products created, then blog posts. A table from a
 *  640 px card; under it each person is two lines. */
function TopUsersCard({ today, period }: { today: DayKey; period: Period }) {
  const id = React.useId();
  const { store } = useAdminUsers();
  const blogs = useBlogCountSources();
  const rows = React.useMemo(() => (store && blogs ? topActiveUsers(period, today, store, blogs) : []), [period, today, store, blogs]);
  return (
    // The card is its own size container: the table shows from a 640 px card.
    <section aria-labelledby={id} className={cn(CARD, "[container-type:inline-size]")}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="Top Active User" />
        <span className="text-sm leading-sm text-text-tertiary">Most products created in the period, then most blog posts.</span>
      </div>
      <TopTable rows={rows} />
      <TopList rows={rows} />
      <div className="flex justify-end">
        <NextLink href={usersHref("management", period)} className={linkVariants({ size: "sm" })}>
          See all users<span className="sr-only">: Users › User Management</span>
        </NextLink>
      </div>
    </section>
  );
}

const TH = "px-6 pb-4 text-left text-sm font-medium leading-sm text-text-tertiary";
const TD = "border-0 border-t border-solid border-border-subtle px-6 py-5 text-md leading-md text-text-primary";

function TopTable({ rows }: { rows: ActiveUser[] }) {
  return (
    <div className="hidden overflow-x-auto [@container(min-width:640px)]:block">
      <table className="w-full border-collapse">
        <caption className="sr-only">Top active users in the period</caption>
        <thead>
          <tr>
            <th scope="col" className={cn(TH, "pl-0")}>
              User
            </th>
            <th scope="col" className={cn(TH, "text-right")}>
              Products created
            </th>
            <th scope="col" className={TH}>
              Plan
            </th>
            <th scope="col" className={cn(TH, "pr-0 text-right")}>
              Blog posts
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row" className={cn(TD, "pl-0 text-left font-regular")}>
                <AvatarLabelGroup name={r.name} supporting={r.headline} initials={r.initials} color={r.color} />
              </th>
              <td className={cn(TD, "text-right tabular-nums")}>{countWords(r.products)}</td>
              <td className={TD}>
                <Badge tone="neutral">{r.plan}</Badge>
              </td>
              <td className={cn(TD, "pr-0 text-right tabular-nums")}>{countWords(r.blogPosts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TopList({ rows }: { rows: ActiveUser[] }) {
  return (
    <ol aria-label="Top active users in the period" className="m-0 flex list-none flex-col p-0 [@container(min-width:640px)]:hidden">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-3 border-0 border-t border-solid border-border-subtle py-5 first:border-t-0 first:pt-0">
          <AvatarLabelGroup name={r.name} supporting={r.headline} initials={r.initials} color={r.color} />
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm leading-sm text-text-secondary">
            <span className="tabular-nums">
              <span className="font-medium text-text-primary">{countWords(r.products)}</span> {r.products === 1 ? "product" : "products"}
            </span>
            <span className="tabular-nums">
              <span className="font-medium text-text-primary">{countWords(r.blogPosts)}</span> {r.blogPosts === 1 ? "blog post" : "blog posts"}
            </span>
            <Badge tone="neutral">{r.plan}</Badge>
          </span>
        </li>
      ))}
    </ol>
  );
}
