"use client";

// Time & Activity's member view (Figma 11611:20058, the hover 11611:20308): "Members Name" on the left, the
// member's Activity, Used Apps & Website and Clock In & Summary on the right, for the days the toolbar
// shows. See time-page.tsx for the decisions.

import * as React from "react";
import NextLink from "next/link";
import { ArrowLeft01Icon, UserIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, StateCard, linkVariants } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { bucketsOf, rangeWords, sharesOf, type Bucket } from "@/lib/admin/dashboard-data";
import { dayWords } from "@/lib/admin/payroll-actions";
import { ROLE_TYPE_WORD, workAreaOf, type StaffWorld } from "@/lib/admin/staff";
import type { TrackingStore } from "@/lib/admin/staff-tracking";
import { clockOf, hoursOf, isWorkingAt, workDayOf, type WorkDay } from "@/lib/admin/work-day";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { BarChart, Legend, SERIES, ShareBar, type ChartSeries } from "../../dashboard/charts";
import { CARD, Head } from "../../dashboard/parts";
import { ViewMenu } from "../../dashboard/period";
import { initialsOf } from "../../finance/payroll/payroll-parts";
import { workingNow } from "../analytics/figures";
import { IdleBadge, MemberCell, profileHref } from "./parts";
import { PEOPLE_A_PAGE, peopleIn, type TimeRow } from "./rows";
import { appsAndSitesOf, cutAt, lastWorkedDaysOf, personTotalsOf } from "./tracked";

type View = "daily" | "weekly" | "monthly" | "yearly";
const VIEWS: { id: View; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];

export function MemberView({
  id,
  staff,
  rows,
  range,
  today,
  now,
  tracking,
  hrefWith,
}: {
  id: string;
  staff: StaffWorld;
  rows: TimeRow[];
  range: DayRange;
  today: DayKey;
  now: number;
  tracking: TrackingStore | null;
  hrefWith: (member: string | null) => string;
}) {
  const m = staff.byId.get(id);
  const people = React.useMemo(() => peopleIn(rows), [rows]);
  const back = (
    <NextLink href={hrefWith(null)} className={cn(linkVariants({ size: "sm" }), "inline-flex items-center gap-2 self-start")}>
      <Icon icon={ArrowLeft01Icon} size={16} aria-hidden />
      All members
    </NextLink>
  );
  if (!m)
    return (
      <div className="flex flex-col gap-8">
        {back}
        <div className="flex justify-center py-24">
          <StateCard tone="empty" icon={<Icon icon={UserIcon} size={32} />} title="This member isn't on the staff list" body={`No one has the ID ${id}. Pick someone from the list.`} />
        </div>
      </div>
    );
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {back}
        <span className="text-md leading-md text-text-secondary tabular-nums">{range.from === range.to ? dayWords(range.from) : `${dayWords(range.from)} – ${dayWords(range.to)}`}</span>
      </div>
      <div className="grid grid-cols-1 gap-[var(--layout-gutter)] xl:grid-cols-[296px_minmax(0,1fr)]">
        <PeopleList staff={staff} tracking={tracking} people={people} selected={id} today={today} now={now} hrefWith={hrefWith} />
        <div className="flex min-w-0 flex-col gap-[var(--layout-gutter)]">
          <section aria-label={m.name} className={cn(CARD, "flex-row flex-wrap items-center justify-between gap-6")}>
            <span className="flex min-w-0 items-center gap-6">
              <Avatar initials={initialsOf(m.name)} size="md" />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="truncate text-lg font-semibold leading-lg text-text-primary">
                  {m.name}
                  {workingNow(m.id, today, now, staff, tracking) && <span className="sr-only">, working now</span>}
                </span>
                <span className="truncate text-sm leading-sm text-text-secondary">
                  {ROLE_TYPE_WORD[m.roleType]} · {workAreaOf(m)} · {m.id}
                  {m.left && m.left < today ? ` · Left IDEEZA on ${dayWords(m.left)}` : ""}
                </span>
              </span>
            </span>
            <NextLink href={profileHref(m.id)} className={linkVariants({ size: "md" })}>
              View Profile
            </NextLink>
          </section>
          <ActivityCard staff={staff} id={m.id} name={m.name} joined={m.joined} range={range} today={today} now={now} tracking={tracking} />
          <AppsCard staff={staff} m={m} range={range} today={today} now={now} tracking={tracking} />
          <SummaryCard staff={staff} id={m.id} left={m.left} range={range} today={today} now={now} tracking={tracking} />
        </div>
      </div>
    </div>
  );
}

// ── Members Name ─────────────────────────────────────────────────────────────

function PeopleList({
  staff,
  tracking,
  people,
  selected,
  today,
  now,
  hrefWith,
}: {
  staff: StaffWorld;
  tracking: TrackingStore | null;
  people: ReturnType<typeof peopleIn>;
  selected: string;
  today: DayKey;
  now: number;
  hrefWith: (member: string | null) => string;
}) {
  const headId = React.useId();
  const at = Math.max(0, people.findIndex((p) => p.id === selected));
  const [page, setPage] = React.useState(() => Math.floor(at / PEOPLE_A_PAGE) + 1);
  const pageCount = Math.max(1, Math.ceil(people.length / PEOPLE_A_PAGE));
  const p = Math.min(page, pageCount);
  const shown = people.slice((p - 1) * PEOPLE_A_PAGE, p * PEOPLE_A_PAGE);
  return (
    <nav aria-labelledby={headId} className="flex min-w-0 flex-col gap-4 self-start">
      <div className="rounded-xl border border-solid border-border-subtle bg-bg-surface">
        <h2 id={headId} className="m-0 rounded-t-xl bg-bg-subtle px-6 py-5 text-md font-medium leading-md text-text-primary">
          Members Name
        </h2>
        {people.length ? (
          <ul className="ds-scroll relative m-0 flex max-h-[320px] list-none flex-col overflow-y-auto p-2 xl:max-h-none xl:overflow-visible">
            {shown.map((x) => {
              const on = x.id === selected;
              const working = workingNow(x.id, today, now, staff, tracking);
              return (
                <li key={x.id} className="group relative">
                  <NextLink
                    href={hrefWith(x.id)}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "flex min-h-[48px] items-center rounded-lg px-4 py-2 no-underline outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
                      on && "bg-bg-brand-subtle hover:bg-bg-brand-subtle",
                    )}
                  >
                    <MemberCell name={x.name} line={x.role} working={working} size="xs" />
                  </NextLink>
                  {/* The Figma's hover card (pointer only, from a 1280 px screen; the same link sits beside the
                      member's name for a keyboard, a screen reader and a phone). */}
                  <div
                    aria-hidden
                    className="absolute left-full top-0 z-dropdown ml-2 hidden w-[240px] flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface p-6 shadow-2 xl:group-hover:flex"
                  >
                    <span className="flex items-center gap-4">
                      <Avatar initials={initialsOf(x.name)} size="md" />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-md font-medium leading-md text-text-primary">{x.name}</span>
                        <span className="truncate text-sm leading-sm text-text-secondary">{x.role}</span>
                      </span>
                    </span>
                    <NextLink href={profileHref(x.id)} tabIndex={-1} className={cn(linkVariants({ size: "sm" }), "self-start")}>
                      View Profile
                    </NextLink>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 px-6 py-5 text-md leading-md text-text-secondary">No one tracked time in these days.</p>
        )}
      </div>
      <Pager page={p} pageCount={pageCount} onChange={setPage} />
    </nav>
  );
}

// ── Activity ─────────────────────────────────────────────────────────────────

const YEAR = new Intl.DateTimeFormat("en-US", { year: "numeric" });

/** The bars' days, weeks, months or years, around the last day shown. */
function bucketsFor(view: View, end: DayKey, joined: DayKey): Bucket[] {
  if (view === "daily") return bucketsOf({ span: "week" }, end);
  if (view === "weekly") return bucketsOf({ span: "month" }, end);
  if (view === "monthly") return bucketsOf({ span: "year" }, end);
  const first = Math.max(2025, Number(joined.slice(0, 4)));
  const last = Number(end.slice(0, 4));
  const out: Bucket[] = [];
  for (let y = first; y <= last; y += 1) {
    const words = YEAR.format(new Date(y, 0, 1));
    out.push({ label: words, long: words, range: { from: `${y}-01-01`, to: `${y}-12-31` } });
  }
  return out;
}

const ACTIVITY_PARTS = ["Active Time", "Neutral Time", "Idle Time"] as const;

function ActivityCard({
  staff,
  id,
  name,
  joined,
  range,
  today,
  now,
  tracking,
}: {
  staff: StaffWorld;
  id: string;
  name: string;
  joined: DayKey;
  range: DayRange;
  today: DayKey;
  now: number;
  tracking: TrackingStore | null;
}) {
  const headId = React.useId();
  const [view, setView] = React.useState<View>("daily");
  const end = range.to < today ? range.to : today;
  const buckets = React.useMemo(() => bucketsFor(view, end, joined), [view, end, joined]);
  const totals = React.useMemo(() => buckets.map((b) => personTotalsOf(id, b.range, today, now, tracking, staff.world)), [buckets, id, today, now, tracking, staff]);
  const minutes = (k: number, i: number) => (k === 0 ? totals[i].active : k === 1 ? totals[i].neutral : totals[i].idle);
  const series: ChartSeries[] = ACTIVITY_PARTS.map((label, k) => ({ label, color: SERIES[k], values: totals.map((_, i) => Math.round((minutes(k, i) / 60) * 100) / 100) }));
  const sum = (k: number) => totals.reduce((a, _, i) => a + minutes(k, i), 0);
  return (
    <section aria-labelledby={headId} className={CARD}>
      <Head id={headId} title="Activity">
        <ViewMenu label="Activity" value={view} options={VIEWS} onChange={setView} />
      </Head>
      <Legend items={series.map((s, k) => ({ label: s.label, color: s.color, value: hoursOf(sum(k)) }))} />
      <BarChart
        label={`${name}'s activity`}
        buckets={buckets}
        series={series}
        stacked
        tick={(n) => `${n} Hours`}
        tip={(s, i) => hoursOf(minutes(ACTIVITY_PARTS.indexOf(s.label as (typeof ACTIVITY_PARTS)[number]), i))}
        height={240}
      />
    </section>
  );
}

// ── Used Apps & Website ──────────────────────────────────────────────────────

function AppsCard({ staff, m, range, today, now, tracking }: { staff: StaffWorld; m: StaffWorld["members"][number]; range: DayRange; today: DayKey; now: number; tracking: TrackingStore | null }) {
  const headId = React.useId();
  const used = React.useMemo(() => appsAndSitesOf(m, range, today, now, tracking, staff.world), [m, range, today, now, tracking, staff]);
  const top = used.slice(0, 4);
  const rest = used.slice(4).reduce((a, x) => a + x.minutes, 0);
  const parts = rest > 0 ? [...top, { name: "Other apps and websites", minutes: rest }] : top;
  const shares = sharesOf(parts.map((x) => x.minutes));
  const cut = cutAt(range, today);
  return (
    <section aria-labelledby={headId} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={headId} title="Used Apps & Website" />
        {cut && <span className="text-sm leading-sm text-text-tertiary">{rangeWords(cut)}. Websites are the time in the browser, site by site.</span>}
      </div>
      {parts.length ? (
        <ShareBar label="Used Apps & Website" unit="used" slices={parts.map((x, i) => ({ label: x.name, value: x.minutes, share: shares[i] }))} format={hoursOf} />
      ) : (
        <p className="m-0 text-md leading-md text-text-secondary">No apps or websites were tracked in these days.</p>
      )}
    </section>
  );
}

// ── Clock In & Summary ───────────────────────────────────────────────────────

/** Clock In & Summary's columns; today's Check Out says "Working now" or "On a break" until they clock out. */
const summaryOf = (today: DayKey, now: number, staff: StaffWorld): readonly Column<WorkDay>[] => [
  { key: "date", label: "Date", cell: (d) => <span className="whitespace-nowrap tabular-nums">{dayWords(d.day)}</span> },
  { key: "worked", label: "Time Worked", cell: (d) => <span className="whitespace-nowrap tabular-nums">{hoursOf(d.worked)}</span> },
  { key: "in", label: "Check In", cell: (d) => <span className="whitespace-nowrap tabular-nums">{clockOf(d.clockIn)}</span> },
  {
    key: "out",
    label: "Check Out",
    cell: (d) => {
      const full = d.day === today ? workDayOf(d.id, d.day, staff.world) : null;
      if (full && now < full.clockOut)
        return <span className="whitespace-nowrap text-text-secondary">{isWorkingAt(full, now) ? "Working now" : "On a break"}</span>;
      return <span className="whitespace-nowrap tabular-nums">{clockOf(d.clockOut)}</span>;
    },
  },
  { key: "idle", label: "Idle Time", cell: (d) => <IdleBadge minutes={d.idle} /> },
  { key: "active", label: "Active Time", cell: (d) => <span className="whitespace-nowrap tabular-nums">{hoursOf(d.active)}</span> },
];

function SummaryCard({ staff, id, left, range, today, now, tracking }: { staff: StaffWorld; id: string; left: DayKey | null; range: DayRange; today: DayKey; now: number; tracking: TrackingStore | null }) {
  const headId = React.useId();
  // Someone who left: their last days at IDEEZA.
  const shown = range.to < today ? range.to : today;
  const end = left && left < shown ? left : shown;
  const days = React.useMemo(() => lastWorkedDaysOf(id, end, today, now, tracking, staff.world, 7), [id, end, today, now, tracking, staff]);
  return (
    <section aria-labelledby={headId} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={headId} title="Clock In & Summary" />
        <span className="text-sm leading-sm text-text-tertiary">Their last 7 worked days up to {dayWords(end)}{end === today ? ", today so far" : ""}.</span>
      </div>
      {days.length ? (
        <DataTable<WorkDay> caption="Clock In & Summary" columns={summaryOf(today, now, staff)} rows={days} rowKey={(d) => d.day} />
      ) : (
        <p className="m-0 text-md leading-md text-text-secondary">No worked days in the year before.</p>
      )}
    </section>
  );
}
