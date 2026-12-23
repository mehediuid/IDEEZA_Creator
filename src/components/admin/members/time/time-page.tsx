"use client";

// Members Manage › Time & Activity (Figma Super Admin V2 › Members Manage › "Time & Activity", 11611:19731):
// - The list (11611:19732): "Time & Activity", search "Search by employee name", then ‹ date › (one day),
//   the period menu (11611:20569: Weekly · Monthly · Yearly · Date Range, the panel's PeriodPill and its
//   calendar, 11611:20893), "Sort By" (New to Old · Old to New, 11611:21316) and "Active Time" (All · High to
//   Low · Low to High, 11611:21630). Under them a heading per day and its table: Members · Time Worked ·
//   Check In · Check Out · Idle Time · Average Activity · Active Time · Neutral Time; a period of several
//   days is one table per day, newest first (11611:20893); 15 rows a page. One day opens on today; ‹ ›
//   step a day (the arrows only show for one day, as the Figma's Date Range frame drops them).
// - A row opens the member view (11611:20058, ?member=<id>): the toolbar stays; on the left "Members Name"
//   (the people in the list, 16 a page, a hover card with "View Profile", 11611:20308); on the right their
//   Activity (bars by Daily · Weekly · Monthly · Yearly, the Figma's off-canvas menu), Used Apps & Website
//   (the donut as the panel's split bar with a row each, share and time) and Clock In & Summary (their last
//   7 worked days).
// Shared decisions: days "8-Sep-2099", clock times "09:56 AM", durations "10h 26m"; people as DS Avatars with
// initials and the presence dot (clocked in right now); today shows only what has been tracked so far; the
// idle chip as a DS Badge; activity bars in their band (60% and up good, 30–59% fair, under 30% low, said in
// the bar's tooltip). Prototype only (sample figures from lib/admin/work-day.ts).
// Departures: one name "Neutral Time" (the Figma's "Neutral time"); every day has its heading, one day too
// (the Figma drops it once on a picked day); every day's table has its column heads (the Figma draws them on
// the first only); Check In / Check Out are always clock times and Check Out says "Working now" while
// someone is still clocked in ("On a break" during their break; the Figma filled durations in); a duplicated person is one row a day; the
// member view has "‹ All members" back to the list and "View Profile" beside the member's name (the Figma
// draws no way back, and a hover card a keyboard or a phone can't reach); the Figma's app logos are left out
// (the rows name each app and site).

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft01Icon, ArrowRight01Icon, Clock01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { LAUNCH, rangeOf, rangeWords, type Period } from "@/lib/admin/dashboard-data";
import { dayWords } from "@/lib/admin/payroll-actions";
import { addDays, type DayKey, type DayRange } from "@/lib/blog/date-range";
import { clockOf, hoursOf } from "@/lib/admin/work-day";
import { PeriodPill, usePeriodInAddress } from "../../dashboard/period";
import { useNow, useStaff, useToday, useTrackingStore } from "../use-members";
import { ActivityBar, IdleBadge, MemberCell, SortMenu } from "./parts";
import { minuteOf } from "./tracked";
import { ACTIVE_OPTIONS, ORDER_OPTIONS, ROWS_A_PAGE, groupByDay, searchRows, sortRows, timeRowsOf, type ActiveSort, type Order, type TimeRow } from "./rows";
import { MemberView } from "./member-view";

const TITLE = "Time & Activity";
const META = <Badge tone="neutral">Sample figures</Badge>;

export function TimePage() {
  return (
    <Page>
      <React.Suspense fallback={<Loading />}>
        <Times />
      </React.Suspense>
    </Page>
  );
}

/** The address with the member view open (or closed), keeping the days picked. */
export function useMemberInAddress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("member");
  const hrefWith = React.useCallback(
    (member: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (member) sp.set("member", member);
      else sp.delete("member");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return { id, hrefWith };
}

function Times() {
  const today = useToday();
  const at = useNow();
  const staff = useStaff(today);
  const tracking = useTrackingStore().store;
  const member = useMemberInAddress();
  const [period, setPeriod] = usePeriodInAddress("today");
  const [q, setQ] = React.useState("");
  const [order, setOrder] = React.useState<Order>("new");
  const [active, setActive] = React.useState<ActiveSort>("all");
  // The page, and the search and days it was picked for: another search or other days start at page 1.
  const [paging, setPaging] = React.useState<{ key: string; page: number }>({ key: "", page: 1 });

  const now = at === null ? null : minuteOf(at);
  const range = React.useMemo(() => (today ? rangeOf(period, today) : null), [period, today]);
  const all = React.useMemo(
    () => (today && range && staff && now !== null ? timeRowsOf(staff, range, today, now, tracking) : null),
    [staff, range, today, now, tracking],
  );
  const rows = React.useMemo(() => (all ? sortRows(searchRows(all, q), order, active) : []), [all, q, order, active]);

  const resetKey = `${q}|${order}|${active}|${range?.from}|${range?.to}`;
  const page = paging.key === resetKey ? paging.page : 1;
  const setPage = (n: number) => setPaging({ key: resetKey, page: n });
  const pageCount = Math.max(1, Math.ceil(rows.length / ROWS_A_PAGE));
  const p = Math.min(page, pageCount);
  const pageRows = rows.slice((p - 1) * ROWS_A_PAGE, p * ROWS_A_PAGE);

  if (!today || !range || !staff || now === null) return <Loading />;

  const single = range.from === range.to;
  const people = all ? new Set(all.map((r) => r.id)).size : 0;
  const line = all ? `${all.length.toLocaleString("en-US")} tracked ${all.length === 1 ? "day" : "days"} of ${people.toLocaleString("en-US")} ${people === 1 ? "member" : "members"} · ${rangeWords(range)}` : rangeWords(range);

  return (
    <>
      <PageHeader title={TITLE} description={line} meta={META} />
      <div className="flex flex-col gap-8">
        <Toolbar
          q={q}
          onQ={setQ}
          period={period}
          onPeriod={setPeriod}
          today={today}
          range={range}
          single={single}
          order={order}
          onOrder={setOrder}
          active={active}
          onActive={setActive}
        />
        {member.id ? (
          <MemberView
            id={member.id}
            staff={staff}
            rows={rows}
            range={range}
            today={today}
            now={now}
            tracking={tracking}
            hrefWith={member.hrefWith}
          />
        ) : !all ? (
          <Rows />
        ) : all.length === 0 ? (
          <Empty single={single} range={range} today={today} />
        ) : rows.length === 0 ? (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">No one named “{q.trim()}” tracked time in these days.</p>
            <Button type="button" hierarchy="secondary" size="md" onClick={() => setQ("")}>
              Clear filters
            </Button>
          </div>
        ) : (
          <>
            {groupByDay(pageRows).map((g) => (
              <DayTable key={g.day} day={g.day} rows={g.rows} hrefOf={(r) => member.hrefWith(r.id)} />
            ))}
            <Pager page={p} pageCount={pageCount} onChange={setPage} />
          </>
        )}
      </div>
    </>
  );
}

// ── Toolbar ──────────────────────────────────────────────────────────────────

function Toolbar({
  q,
  onQ,
  period,
  onPeriod,
  today,
  range,
  single,
  order,
  onOrder,
  active,
  onActive,
}: {
  q: string;
  onQ: (q: string) => void;
  period: Period;
  onPeriod: (p: Period) => void;
  today: DayKey;
  range: DayRange;
  single: boolean;
  order: Order;
  onOrder: (o: Order) => void;
  active: ActiveSort;
  onActive: (a: ActiveSort) => void;
}) {
  const step = (n: number) => {
    const d = addDays(range.from, n);
    onPeriod(d === today ? { span: "today" } : { span: "range", range: { from: d, to: d } });
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-6 border-0 border-b border-solid border-border-subtle pb-8 [container-type:inline-size]">
      <SearchInput
        value={q}
        onValueChange={onQ}
        onClear={() => onQ("")}
        placeholder="Search by employee name"
        aria-label="Search by employee name or e-mail"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex min-w-0 flex-wrap items-center gap-4">
        <span className="flex min-w-0 items-center gap-3">
          {single && (
            <IconButton
              type="button"
              hierarchy="secondary"
              size="md"
              aria-label="The day before"
              disabled={range.from <= LAUNCH}
              onClick={() => step(-1)}
              icon={<Icon icon={ArrowLeft01Icon} size={16} />}
            />
          )}
          <PeriodPill value={period} onChange={onPeriod} today={today} label={TITLE} tall />
          {single && (
            <IconButton
              type="button"
              hierarchy="secondary"
              size="md"
              aria-label={range.from >= today ? "The day after: today is the latest" : "The day after"}
              disabled={range.from >= today}
              onClick={() => step(1)}
              icon={<Icon icon={ArrowRight01Icon} size={16} />}
            />
          )}
        </span>
        <SortMenu name="Sort By" value={order} options={ORDER_OPTIONS} onChange={onOrder} />
        <SortMenu name="Active Time" value={active} options={ACTIVE_OPTIONS} onChange={onActive} />
      </div>
    </div>
  );
}

// ── The day tables ───────────────────────────────────────────────────────────

const COLUMNS: readonly Column<TimeRow>[] = [
  { key: "member", label: "Members", cell: (r) => <MemberCell name={r.name} line={r.role} working={r.working} />, className: "min-w-[200px]" },
  { key: "worked", label: "Time Worked", cell: (r) => <span className="whitespace-nowrap tabular-nums">{hoursOf(r.worked)}</span> },
  { key: "in", label: "Check In", cell: (r) => <span className="whitespace-nowrap tabular-nums">{clockOf(r.clockIn)}</span> },
  {
    key: "out",
    label: "Check Out",
    cell: (r) =>
      r.working || r.onBreak ? (
        <span className="whitespace-nowrap text-text-secondary">{r.working ? "Working now" : "On a break"}</span>
      ) : (
        <span className="whitespace-nowrap tabular-nums">{clockOf(r.clockOut)}</span>
      ),
  },
  { key: "idle", label: "Idle Time", cell: (r) => <IdleBadge minutes={r.idle} /> },
  { key: "activity", label: "Average Activity", cell: (r) => <ActivityBar value={r.activity} className="w-[140px]" /> },
  { key: "active", label: "Active Time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{hoursOf(r.active)}</span> },
  { key: "neutral", label: "Neutral Time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{hoursOf(r.neutral)}</span> },
];

export function DayHeading({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <div className="flex items-center gap-6">
      <h2 id={id} className="m-0 shrink-0 text-md font-medium leading-md text-text-primary tabular-nums">
        {children}
      </h2>
      <span aria-hidden className="h-0 flex-1 border-0 border-t border-solid border-border-subtle" />
    </div>
  );
}

function DayTable({ day, rows, hrefOf }: { day: DayKey; rows: TimeRow[]; hrefOf: (r: TimeRow) => string }) {
  return (
    <section className="flex flex-col gap-4">
      <DayHeading>{dayWords(day)}</DayHeading>
      <DataTable<TimeRow>
        caption={`Time & Activity on ${dayWords(day)}`}
        columns={COLUMNS}
        rows={rows}
        rowKey={(r) => r.key}
        hrefOf={hrefOf}
        rowLabel={(r) => `${r.name}, ${dayWords(r.day)}, ${hoursOf(r.worked)} worked, open their time and activity`}
      />
    </section>
  );
}

// ── States ───────────────────────────────────────────────────────────────────

function Empty({ single, range, today }: { single: boolean; range: DayRange; today: DayKey }) {
  const future = range.from > today;
  return (
    <div className="flex justify-center py-24">
      <StateCard
        tone="empty"
        icon={<Icon icon={Clock01Icon} size={32} />}
        title={future ? "These days haven't come yet" : single ? "No time was tracked on this day" : "No time was tracked in these days"}
        body={
          future
            ? "Time shows here once members clock in with the tracker on those days."
            : "Time shows here once members clock in with the tracker. Fridays, Saturdays and holidays have none. Pick other days to see more."
        }
      />
    </div>
  );
}

function Rows() {
  return (
    <div aria-busy="true" aria-label="Loading Time & Activity" className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading Time & Activity" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[480px] rounded-lg" />
        </div>
        <Rows />
      </div>
    </>
  );
}
