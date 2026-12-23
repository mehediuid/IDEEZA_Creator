"use client";

// Members Manage › Analytics (Figma Super Admin V2 › Members Manage › "Analytics", 1763:71347: the page
// 1763:71348, its tooltips 1763:72817 / 73291 / 73764, the date menu 1763:71815 and calendar 1763:72283).
// Every card the Figma draws, in its order and words, drawn with the Dashboard's pieces (dashboard/parts.tsx,
// dashboard/charts.tsx):
// - Header "Analytics" with ONE period for the page (the panel's PeriodPill: Weekly · Monthly · Yearly ·
//   Date Range and its calendar), in place of the Figma's date badge on each card (shared decision 9, the
//   owner's rule for analytics pages); kept in the address.
// - Four totals: Total hours (with its change against the same days before), Total Task Created, Total Task
//   Completed, Total Employee with "New n" (joined in the period).
// - Top 5 members Based on Time log · Top 5 members Based on Activity (the activity bar in its band: 60% and
//   up good, 30–59% fair, under 30% low; the five most active among those who worked half the period's
//   working days or more).
// - Employee Activity Report: a stacked column per day, week or month as shares of the office hours due (8
//   a day for everyone due at work): Active, Neutral, Idle and Inactive (= office time not tracked) — the
//   legend names every part incl. Neutral, the bubble reads each part's share and hours. One linear axis
//   (the Figma's 0 · 10 · 30 · 50 · 70 · 100% sat at even steps). Whole days: today counts once it is over.
// - Top Assigned Task: the five tasks with the most tracked hours in the period, their total, and the pie as
//   the panel's split bar with a row per task (share and hours).
// - Ongoing Task: every task in progress now, the soonest due first, in a scroll box: name (opens it in
//   Tasks), its people, "In Progress" and how much of its hours are tracked.
// - Underperforming Employee: average activity under 50% in the period, the lowest five.
// - Upcoming Increment (Payroll's increments dated after today) · Recent Joining (Payroll's latest joiners).
// Shared decisions: days as "8-Sep-2099", times "10h 26m", people as DS Avatars with initials and the
// presence dot (working now); the Figma's status colours as DS Badges; Prototype only (sample figures).
// Departures: the team wording of the Figma's frame names shows nothing on the page (one page for the
// Super Admin); "Total hr spend" → "Total hours spent"; names open the member's Profile Details and a task
// its details in Tasks (the Figma draws no click target); the bar tooltip's "112:99:00" is real hours.

import * as React from "react";
import NextLink from "next/link";
import { Clock01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Page, ProgressBar, Skeleton } from "@/components/ideeza";
import { StatCards } from "@/components/freelance/kit";
import { bucketsOf, comparedOf, countWords, sharesOf, type Period } from "@/lib/admin/dashboard-data";
import { dayWords, worldOf, EMPTY_PAYROLL } from "@/lib/admin/payroll-actions";
import type { StaffWorld } from "@/lib/admin/staff";
import { workBookOf } from "@/lib/admin/staff-work";
import { hoursOf } from "@/lib/admin/work-day";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { BarChart, Legend, SERIES, ShareBar, type ChartSeries } from "../../dashboard/charts";
import { CARD, Change, comparedWords, DashboardHeader, Figure, Head, PAIR, QUAD } from "../../dashboard/parts";
import { usePeriodInAddress } from "../../dashboard/period";
import { adminHref } from "../../nav";
import { initialsOf } from "../../finance/payroll/payroll-parts";
import { useNow, usePayroll, useStaff, useToday, useTrackingStore, useMembersStore, useWorkStore, staffStatusOf } from "../use-members";
import { ACTIVITY_BANDS, ActivityBar, MemberCell, profileHref } from "../time/parts";
import { minuteOf, peopleTotalsOf } from "../time/tracked";
import { CardTable } from "./card-table";
import {
  REPORT_PARTS,
  UNDERPERFORMING_BELOW,
  areaOf,
  headFiguresOf,
  ongoingTasksOf,
  recentJoinersOf,
  reportOf,
  roleWordOf,
  topByActivityOf,
  topByTimeOf,
  topTasksOf,
  underperformersOf,
  upcomingIncrementsOf,
  workingNow,
  type OngoingTask,
  type PersonFigure,
  type Underperformer,
} from "./figures";

const TITLE = "Analytics";
/** "431,915h 19m": hoursOf with the hours grouped, for a period's long totals. */
const longHoursOf = (min: number) => `${countWords(Math.floor(min / 60))}h ${String(Math.round(min % 60)).padStart(2, "0")}m`;
const taskHref = (id: string) => `${adminHref("members/tasks")}?task=${encodeURIComponent(id)}`;

export function AnalyticsPage() {
  const today = useToday();
  const at = useNow();
  const [period, setPeriod] = usePeriodInAddress();
  const staff = useStaff(today);
  return (
    <Page>
      <DashboardHeader title={TITLE} period={period} onPeriod={setPeriod} today={today} />
      {today && at !== null && staff ? <Cards today={today} now={minuteOf(at)} period={period} staff={staff} /> : <Loading />}
    </Page>
  );
}

function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading Analytics" className="flex flex-col gap-[var(--layout-gutter)]">
      <div className={QUAD}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[96px] w-full rounded-xl" />
        ))}
      </div>
      <div className={PAIR}>
        <Skeleton className="h-[320px] w-full rounded-2xl" />
        <Skeleton className="h-[320px] w-full rounded-2xl" />
      </div>
      <Skeleton className="h-[360px] w-full rounded-2xl" />
    </div>
  );
}

function Cards({ today, now, period, staff }: { today: DayKey; now: number; period: Period; staff: StaffWorld }) {
  const tracking = useTrackingStore().store;
  const work = useWorkStore().store;
  const book = React.useMemo(() => workBookOf(today, staff.world), [today, staff]);
  const range = React.useMemo(() => comparedOf(period, today).now, [period, today]);
  const people = React.useMemo(() => peopleTotalsOf(staff, range, today, now, tracking), [staff, range, today, now, tracking]);
  const head = React.useMemo(() => headFiguresOf(staff, book, work, period, today, now, tracking, people), [staff, book, work, period, today, now, tracking, people]);

  return (
    <div className="flex flex-col gap-[var(--layout-gutter)]">
      <section aria-label="Totals" className="min-w-0">
        <StatCards
          items={[
            {
              label: "Total hours",
              note: head.comparable ? comparedWords(head.against) : "In the period",
              value: (
                <span className="inline-flex flex-wrap items-baseline gap-x-4">
                  {longHoursOf(head.worked)}
                  {head.comparable && <Change value={head.change} against={head.against} />}
                </span>
              ),
            },
            { label: "Total Task Created", note: "In the period", value: countWords(head.created) },
            { label: "Total Task Completed", note: "In the period", value: countWords(head.completed) },
            {
              label: "Total Employee",
              note: "New: joined in the period",
              value: (
                <span className="inline-flex flex-wrap items-center gap-x-4">
                  {countWords(head.employees)}
                  <Badge tone="success">New {countWords(head.newEmployees)}</Badge>
                </span>
              ),
            },
          ]}
        />
      </section>
      <div className={PAIR}>
        <TopTimeCard staff={staff} people={people} today={today} now={now} />
        <TopActivityCard staff={staff} people={people} range={range} today={today} now={now} />
      </div>
      <ReportCard staff={staff} period={period} today={today} />
      <div className={PAIR}>
        <TopTasksCard staff={staff} period={period} today={today} now={now} />
        <OngoingCard staff={staff} today={today} />
      </div>
      <UnderperformingCard staff={staff} people={people} range={range} today={today} now={now} />
      <div className={PAIR}>
        <UpcomingCard today={today} staff={staff} now={now} />
        <RecentCard today={today} staff={staff} now={now} />
      </div>
    </div>
  );
}

/** A person, their name opening their Profile Details. */
function PersonLink({ id, name, line, working }: { id: string; name: string; line?: React.ReactNode; working?: boolean }) {
  return (
    <NextLink href={profileHref(id)} className="min-w-0 rounded-md text-inherit no-underline outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus">
      <MemberCell name={name} line={line} working={working} />
    </NextLink>
  );
}

const NOTHING = "text-md leading-md text-text-secondary m-0";

// ── Top 5 ────────────────────────────────────────────────────────────────────

function TopTimeCard({ staff, people, today, now }: { staff: StaffWorld; people: ReturnType<typeof peopleTotalsOf>; today: DayKey; now: number }) {
  const tracking = useTrackingStore().store;
  const id = React.useId();
  const rows = React.useMemo(() => topByTimeOf(staff, people), [staff, people]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Top 5 members Based on Time log" />
      {rows.length ? (
        <ol aria-labelledby={id} className="m-0 flex list-none flex-col p-0">
          {rows.map((p) => (
            <li key={p.m.id} className="flex items-center justify-between gap-6 border-0 border-t border-solid border-border-subtle py-5 first:border-t-0 first:pt-0">
              <PersonLink id={p.m.id} name={p.m.name} line={roleWordOf(p.m)} working={workingNow(p.m.id, today, now, staff, tracking)} />
              <span className="inline-flex shrink-0 items-center gap-3 text-md leading-md tabular-nums text-text-primary">
                <Icon icon={Clock01Icon} size={20} className="text-[color:var(--color-icon-secondary)]" aria-hidden />
                {longHoursOf(p.t.worked)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className={NOTHING}>No time was tracked in this period.</p>
      )}
    </section>
  );
}

function TopActivityCard({
  staff,
  people,
  range,
  today,
  now,
}: {
  staff: StaffWorld;
  people: ReturnType<typeof peopleTotalsOf>;
  range: { from: DayKey; to: DayKey };
  today: DayKey;
  now: number;
}) {
  const tracking = useTrackingStore().store;
  const id = React.useId();
  const rows: PersonFigure[] = React.useMemo(() => topByActivityOf(staff, people, range, today), [staff, people, range, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="Top 5 members Based on Activity" />
        <span className="text-sm leading-sm text-text-tertiary">Among those who worked at least half of the period&apos;s working days. {ACTIVITY_BANDS}</span>
      </div>
      {rows.length ? (
        <ol aria-labelledby={id} className="m-0 flex list-none flex-col p-0">
          {rows.map((p) => (
            <li key={p.m.id} className="flex items-center justify-between gap-6 border-0 border-t border-solid border-border-subtle py-5 first:border-t-0 first:pt-0">
              <PersonLink id={p.m.id} name={p.m.name} line={roleWordOf(p.m)} working={workingNow(p.m.id, today, now, staff, tracking)} />
              <ActivityBar value={p.activity} className="w-[132px] shrink-0 md:w-[180px]" />
            </li>
          ))}
        </ol>
      ) : (
        <p className={NOTHING}>No time was tracked in this period.</p>
      )}
    </section>
  );
}

// ── Employee Activity Report ─────────────────────────────────────────────────

/** Active the brand, then the series colours in order (the Figma's green, yellow and red are status inks:
 *  the panel's charts never use them for series). */
const PART_COLORS = [SERIES[0], SERIES[1], SERIES[2], SERIES[3]] as const;

function ReportCard({ staff, period, today }: { staff: StaffWorld; period: Period; today: DayKey }) {
  const id = React.useId();
  const tracking = useTrackingStore().store;
  const buckets = React.useMemo(() => bucketsOf(period, today), [period, today]);
  const report = React.useMemo(() => reportOf(staff, buckets, today, tracking), [staff, buckets, today, tracking]);
  const total = React.useMemo(() => {
    const minutes = [0, 1, 2, 3].map((k) => report.reduce((a, b) => a + b.minutes[k], 0));
    const office = report.reduce((a, b) => a + b.office, 0);
    return { minutes, office };
  }, [report]);
  const series: ChartSeries[] = REPORT_PARTS.map((label, k) => ({ label, color: PART_COLORS[k], values: report.map((b) => b.shares[k]) }));
  const tip = (s: ChartSeries, i: number) => {
    const k = REPORT_PARTS.indexOf(s.label as (typeof REPORT_PARTS)[number]);
    const b = report[i];
    return b.office > 0 ? `${b.shares[k]}% · ${hoursOf(b.minutes[k])}` : "No office hours";
  };
  const shareOf = (k: number) => (total.office > 0 ? Math.round((total.minutes[k] / total.office) * 100) : 0);
  const includesToday = buckets.some((b) => b.range.from <= today && b.range.to >= today);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Employee Activity Report" />
      <div className="flex flex-col gap-3">
        <Legend items={series.map((s, k) => ({ label: s.label, color: s.color, value: `${shareOf(k)}%` }))} />
        <p className="m-0 text-sm leading-sm text-text-tertiary">
          Shares of the office hours due: 8 a day for everyone due at work. Inactive Time is office time with nothing tracked (late and half days,
          leave).{includesToday ? " Today counts once it is over." : ""}
        </p>
      </div>
      <BarChart label="Employee Activity Report" buckets={buckets} series={series} stacked tick={(n) => `${n}%`} tip={tip} height={240} />
    </section>
  );
}

// ── Tasks ────────────────────────────────────────────────────────────────────

function TopTasksCard({ staff, period, today, now }: { staff: StaffWorld; period: Period; today: DayKey; now: number }) {
  const id = React.useId();
  const tracking = useTrackingStore().store;
  const work = useWorkStore().store;
  const book = React.useMemo(() => workBookOf(today, staff.world), [today, staff]);
  const rows = React.useMemo(() => topTasksOf(book, work, period, today, now, tracking), [book, work, period, today, now, tracking]);
  const total = rows.reduce((a, r) => a + r.minutes, 0);
  const shares = React.useMemo(() => sharesOf(rows.map((r) => r.minutes)), [rows]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <Head id={id} title="Top Assigned Task" />
      {rows.length ? (
        <>
          <Figure value={hoursOf(total)} note="Total hours spent on these five tasks in the period" />
          <ShareBar
            label="Top Assigned Task, by task"
            unit="tracked"
            slices={rows.map((r, i) => ({ label: `${r.name} · ${staff.byId.get(r.owner)?.name ?? r.id}`, value: r.minutes, share: shares[i] }))}
            format={hoursOf}
          />
        </>
      ) : (
        <p className={NOTHING}>No time was tracked on tasks in this period.</p>
      )}
    </section>
  );
}

function AvatarStack({ ids, staff }: { ids: string[]; staff: StaffWorld }) {
  const shown = ids.slice(0, 3);
  const more = ids.length - shown.length;
  const names = ids.map((x) => staff.byId.get(x)?.name ?? x);
  return (
    <span className="flex items-center">
      <span className="sr-only">{names.join(", ")}</span>
      {shown.map((x, i) => (
        <Avatar key={x} initials={initialsOf(staff.byId.get(x)?.name ?? "?")} size="xs" className={cn("ring-2 ring-[color:var(--color-bg-surface)]", i > 0 && "-ml-2")} />
      ))}
      {more > 0 && (
        <Badge tone="brand" className="-ml-1 tabular-nums">
          {more}+
        </Badge>
      )}
    </span>
  );
}

function OngoingCard({ staff, today }: { staff: StaffWorld; today: DayKey }) {
  const id = React.useId();
  const work = useWorkStore().store;
  const book = React.useMemo(() => workBookOf(today, staff.world), [today, staff]);
  const rows: OngoingTask[] = React.useMemo(() => ongoingTasksOf(book, work), [book, work]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="Ongoing Task" />
        <span className="text-sm leading-sm text-text-tertiary">{countWords(rows.length)} in progress now, the soonest due first.</span>
      </div>
      {rows.length ? (
        <ul aria-labelledby={id} tabIndex={0} className="ds-scroll relative m-0 flex max-h-[392px] list-none flex-col gap-4 overflow-y-auto rounded-lg p-0 outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
          {rows.map((t) => (
            <li key={t.id} className="flex flex-col gap-4 rounded-xl border border-solid border-border-subtle px-6 py-5">
              <div className="flex items-start justify-between gap-4">
                <NextLink href={taskHref(t.id)} className="min-w-0 text-lg font-medium leading-lg text-text-primary no-underline outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus rounded-md">
                  {t.name}
                  <span className="sr-only">, {t.id}</span>
                </NextLink>
                <Badge tone="warning">In Progress</Badge>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <AvatarStack ids={t.assignees} staff={staff} />
                {t.progress !== null ? (
                  <span className="flex min-w-[160px] max-w-[240px] flex-1 items-center gap-4">
                    <span className="min-w-0 flex-1">
                      <ProgressBar value={t.progress} label={`${t.name}: ${t.progress}% of its hours tracked`} />
                    </span>
                    <span className="shrink-0 text-sm leading-sm tabular-nums text-text-secondary">{t.progress}%</span>
                  </span>
                ) : (
                  <span className="text-sm leading-sm text-text-tertiary">Made here: no time tracked yet</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={NOTHING}>No task is in progress right now.</p>
      )}
    </section>
  );
}

// ── People tables ────────────────────────────────────────────────────────────

function UnderperformingCard({
  staff,
  people,
  range,
  today,
  now,
}: {
  staff: StaffWorld;
  people: ReturnType<typeof peopleTotalsOf>;
  range: { from: DayKey; to: DayKey };
  today: DayKey;
  now: number;
}) {
  const tracking = useTrackingStore().store;
  const id = React.useId();
  const members = useMembersStore().store;
  const all: Underperformer[] = React.useMemo(() => underperformersOf(staff, people, range, today), [staff, people, range, today]);
  const rows = all.slice(0, 5);
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="Underperforming Employee" />
        <span className="text-sm leading-sm text-text-tertiary">
          {all.length
            ? `${countWords(all.length)} ${all.length === 1 ? "member's" : "members'"} average activity was under ${UNDERPERFORMING_BELOW}% in the period; the lowest five.`
            : `No one's average activity was under ${UNDERPERFORMING_BELOW}% in the period.`}{" "}
          Monthly: the daily hours over the month&apos;s working days.
        </span>
      </div>
      {rows.length > 0 && (
        <CardTable<Underperformer>
          caption="Underperforming Employee"
          wide={800}
          rows={rows}
          rowKey={(r) => r.m.id}
          columns={[
            { key: "name", label: "Name", cell: (r) => <PersonLink id={r.m.id} name={r.m.name} line={roleWordOf(r.m)} working={workingNow(r.m.id, today, now, staff, tracking)} /> },
            { key: "department", label: "Department", cell: (r) => areaOf(r.m) },
            { key: "daily", label: "Avg. Daily Hr. Working", cell: (r) => hoursOf(Math.round(r.daily)) },
            { key: "monthly", label: "Avg. Monthly Hr. Working", cell: (r) => hoursOf(Math.round(r.monthly)) },
            {
              key: "status",
              label: "Status",
              cell: (r) => (staffStatusOf(members, r.m, today) === "active" ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">In Active</Badge>),
            },
            { key: "activity", label: "Activity", cell: (r) => <ActivityBar value={r.activity} className="w-[160px]" /> },
          ]}
        />
      )}
    </section>
  );
}

function UpcomingCard({ today, staff, now }: { today: DayKey; staff: StaffWorld; now: number }) {
  const tracking = useTrackingStore().store;
  const id = React.useId();
  const payroll = usePayroll().store;
  const rows = React.useMemo(() => upcomingIncrementsOf(worldOf(payroll ?? EMPTY_PAYROLL), today), [payroll, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="Upcoming Increment" />
        <span className="text-sm leading-sm text-text-tertiary">From Finance › Payroll › Incr &amp; Promotion, the soonest first.</span>
      </div>
      {rows.length ? (
        <CardTable
          caption="Upcoming Increment"
          wide={480}
          rows={rows}
          rowKey={(r) => `${r.id}:${r.date}`}
          columns={[
            { key: "name", label: "Name", cell: (r) => <PersonLink id={r.id} name={r.name} line={staff.byId.get(r.id) ? roleWordOf(staff.byId.get(r.id)!) : undefined} working={workingNow(r.id, today, now, staff, tracking)} /> },
            { key: "joined", label: "Join Date", cell: (r) => <span className="whitespace-nowrap tabular-nums">{dayWords(r.joined)}</span> },
            { key: "date", label: "Upcoming Increment", cell: (r) => <span className="whitespace-nowrap tabular-nums">{dayWords(r.date)}</span> },
          ]}
        />
      ) : (
        <p className={NOTHING}>No increment is dated after today.</p>
      )}
    </section>
  );
}

function RecentCard({ today, staff, now }: { today: DayKey; staff: StaffWorld; now: number }) {
  const tracking = useTrackingStore().store;
  const id = React.useId();
  const payroll = usePayroll().store;
  const rows = React.useMemo(() => recentJoinersOf(worldOf(payroll ?? EMPTY_PAYROLL), today), [payroll, today]);
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title="Recent Joining" />
        <span className="text-sm leading-sm text-text-tertiary">Finance › Payroll&apos;s latest joiners.</span>
      </div>
      <CardTable
        caption="Recent Joining"
        wide={480}
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          { key: "name", label: "Name", cell: (r) => <PersonLink id={r.id} name={r.name} line={staff.byId.get(r.id) ? roleWordOf(staff.byId.get(r.id)!) : undefined} working={workingNow(r.id, today, now, staff, tracking)} /> },
          { key: "joined", label: "Join Date", cell: (r) => <span className="whitespace-nowrap tabular-nums">{dayWords(r.joined)}</span> },
        ]}
      />
    </section>
  );
}
