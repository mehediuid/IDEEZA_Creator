"use client";

// Members Manage › Live Activity (Figma Super Admin V2 › Live Activity, the list 11611:5516 with its row
// menu open), in the panel's own parts.
// - Title "Live Activity" with the Figma's red dot (shown while the day is today: the list is live).
// - Toolbar: search "Search by member" (the Figma said "Search by technician", but the list holds every
//   role); ‹ day › with the day button opening the calendar (kept in the address, ?day=).
// - The table (freelance DataTable): Members (initials, presence dot = working now, name, role type) · Task
//   Name (what they're on now, or were on last) · Active Time · Idle Time · Priority (the task's: High red,
//   Medium yellow, Low green) · Latest Start Time (their clock in: the Figma wrote a duration there) · Last
//   Screenshot Taken (its time, the picture and how many were taken that day: the Figma's "10+") · ⋮ View
//   Details · View profile. A row opens View Details. 14 a page.
// - Today counts only what was tracked by now and moves with the clock; the people working now come first.
// - Nobody tracked: a DS StateCard; a search with no match: the line and Clear filters.
// Shared decisions: times "09:56 AM", durations "10h 26m"; screenshots blurred while Screenshot Blur is on.

import * as React from "react";
import { Activity01Icon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { type DayKey } from "@/lib/blog/date-range";
import { LAUNCH } from "@/lib/admin/dashboard-data";
import { memberSettingsOn, type TrackingStore } from "@/lib/admin/staff-tracking";
import { PRIORITY_WORD, taskAtOf, timeSheetOf, workBookOf, type Priority, type WorkBook } from "@/lib/admin/staff-work";
import { screenOf, type WorkDay } from "@/lib/admin/work-day";
import { shotSlotsOf, shotsSummaryOf, shotsWords, trackedDayOf } from "@/lib/admin/member-activity";
import { type WorkStore } from "@/lib/admin/staff-edits";
import { usePagedBy } from "../../presell/presell-parts";
import { useWorkStore } from "../use-members";
import { PRIORITY_TONE } from "../activity/task-rows";
import {
  DayStepper,
  LoadingRows,
  MemberCell,
  ShotImage,
  TAP,
  clockOf,
  dayWords,
  hoursOf,
  liveDetailsHref,
  profileHref,
  roleWordOf,
  useDayInAddress,
  useMemberData,
  type MemberView,
} from "../member/member-parts";

const TITLE = "Live Activity";
/** The Figma's rows a page. */
export const LIVE_PER_PAGE = 14;

export function LivePage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Live />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

export type LiveRow = {
  m: MemberView;
  d: WorkDay;
  working: boolean;
  task: { id: string; name: string; priority: Priority } | null;
  shots: number;
  last: number | null;
  picture: string | null;
  blur: boolean;
};

/** One member's row for a day (null when they tracked nothing). */
export function liveRowOf(
  m: MemberView,
  day: DayKey,
  today: DayKey,
  nowMin: number,
  tracking: TrackingStore,
  book: WorkBook,
  work: WorkStore | null,
  working: boolean,
): LiveRow | null {
  const d = trackedDayOf(tracking, m.id, day, today, nowMin, book.world);
  if (!d) return null;
  const blocks = timeSheetOf(book, d);
  const at = day === today ? Math.min(nowMin, d.clockOut) - 1 : d.clockOut - 1;
  const id = taskAtOf(
    blocks.filter((b) => b.from < d.clockOut),
    at,
  );
  const t = id ? book.byId.get(id) : undefined;
  const e = t ? work?.tasks.edits[t.id] : undefined;
  const slots = shotSlotsOf(tracking, d);
  const sum = shotsSummaryOf(d, slots);
  return {
    m,
    d,
    working,
    task: t ? { id: t.id, name: e?.name ?? t.name, priority: e?.priority ?? t.priority } : null,
    shots: sum.count,
    last: sum.last,
    picture: sum.lastSlot ? screenOf(m.workKind, m.id, day, sum.lastSlot.slot.from) : null,
    blur: memberSettingsOn(tracking, m.id, day).blur,
  };
}

/** Everyone who tracked time on a day, as Live Activity lists them: working now first, then A–Z. */
export function useLiveRows(day: DayKey | null) {
  const data = useMemberData();
  const work = useWorkStore();
  const book = React.useMemo(() => (data.today && data.staff ? workBookOf(data.today, data.staff.world) : null), [data.today, data.staff]);
  const minute = day && day === data.today ? data.nowMin : 0;
  const rows = React.useMemo(() => {
    if (!data.ready || !data.today || !day || !book || !data.staff) return null;
    const out: LiveRow[] = [];
    for (const s of data.staff.members) {
      if (s.joined > day || (s.left && s.left < day)) continue;
      const m = data.memberOf(s.id);
      if (!m) continue;
      const r = liveRowOf(m, day, data.today, minute, data.tracking, book, work.store, day === data.today && data.isWorkingNow(m.id));
      if (r) out.push(r);
    }
    return out.sort((a, b) => (a.working === b.working ? a.m.name.localeCompare(b.m.name) : a.working ? -1 : 1));
    // `minute` stands for the clock: a past day doesn't move with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.ready, data.today, day, book, data.staff, data.memberOf, data.tracking, work.store, minute]);
  return { data, rows };
}

function Live() {
  const today = useMemberData().today;
  const [day, setDay] = useDayInAddress(today);
  const { data, rows } = useLiveRows(day);
  const [q, setQ] = React.useState("");
  const listed = React.useMemo(() => {
    const words = q.trim().toLowerCase();
    if (!rows) return [];
    return words ? rows.filter((r) => r.m.name.toLowerCase().includes(words) || r.m.id.toLowerCase().includes(words)) : rows;
  }, [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, LIVE_PER_PAGE, `${q}|${day}`);

  if (!data.today || !day) return <Loading />;
  const isToday = day === data.today;
  const working = rows ? rows.filter((r) => r.working).length : 0;
  const line = rows
    ? isToday
      ? `${working.toLocaleString("en-US")} working now · ${rows.length.toLocaleString("en-US")} ${rows.length === 1 ? "person" : "people"} tracked time today`
      : `${rows.length.toLocaleString("en-US")} ${rows.length === 1 ? "person" : "people"} tracked time on ${dayWords(day)}`
    : dayWords(day);

  const columns: Column<LiveRow>[] = [
    { key: "member", label: "Members", className: "min-w-[200px]", cell: (r) => <MemberCell name={r.m.name} sub={roleWordOf(r.m)} working={r.working} /> },
    {
      key: "task",
      label: "Task Name",
      className: "max-w-[220px]",
      cell: (r) => (
        <span className="block truncate" title={r.task?.name}>
          {r.task?.name ?? "No task"}
        </span>
      ),
    },
    { key: "active", label: "Active Time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{hoursOf(r.d.active)}</span> },
    { key: "idle", label: "Idle Time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{hoursOf(r.d.idle)}</span> },
    {
      key: "priority",
      label: "Priority",
      cell: (r) =>
        r.task ? <Badge tone={PRIORITY_TONE[r.task.priority]}>{PRIORITY_WORD[r.task.priority]}</Badge> : <span className="text-text-tertiary">—</span>,
    },
    { key: "start", label: "Latest Start Time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{clockOf(r.d.clockIn)}</span> },
    {
      key: "shot",
      label: "Last Screenshot Taken",
      className: "min-w-[180px]",
      cell: (r) =>
        r.last !== null && r.picture ? (
          <span className="flex items-center gap-4">
            <span className="whitespace-nowrap tabular-nums">{clockOf(r.last)}</span>
            <ShotImage src={r.picture} blur={r.blur} alt={`Last screenshot of ${r.m.name}`} className="w-[40px]" />
            <Badge tone="brand">{r.shots.toLocaleString("en-US")}</Badge>
            <span className="sr-only">{shotsWords(r.shots)} that day</span>
          </span>
        ) : (
          <span className="text-sm leading-sm text-text-tertiary">No screenshots</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title={
          <span className="inline-flex items-center gap-4">
            {TITLE}
            {isToday && (
              <>
                <span aria-hidden className="inline-block size-[12px] rounded-full bg-[var(--color-icon-error)]" />
                <span className="sr-only">(live)</span>
              </>
            )}
          </span>
        }
        description={line}
        meta={<Badge tone="neutral">Sample activity</Badge>}
      />
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6 border-0 border-b border-solid border-border-subtle pb-8 [container-type:inline-size]">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder="Search by member"
            aria-label="Search by member name or ID"
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          <DayStepper day={day} onDay={setDay} min={LAUNCH} max={data.today} label="Day" />
        </div>
        {!rows ? (
          <LoadingRows label="Loading live activity" rows={10} />
        ) : rows.length === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={Activity01Icon} size={32} />}
              title={isToday ? "Nobody has clocked in yet today" : "Nobody tracked time on this day"}
              body={isToday ? "People show here as soon as they clock in." : "It may be a weekend or a holiday. Pick another day with ‹ ›."}
            />
          </div>
        ) : listed.length === 0 ? (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{`Nobody matches “${q.trim()}” on ${dayWords(day)}.`}</p>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
              Clear filters
            </Button>
          </div>
        ) : (
          <>
            <DataTable<LiveRow>
              caption={`Live activity on ${dayWords(day)}`}
              columns={columns}
              rows={pageRows}
              rowKey={(r) => r.m.id}
              hrefOf={(r) => liveDetailsHref(r.m.id, isToday ? undefined : day)}
              rowLabel={(r) => `${r.m.name}, ${roleWordOf(r.m)}, ${hoursOf(r.d.active)} active: View Details`}
              menuOf={(r) => <RowMenu r={r} day={isToday ? undefined : day} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        )}
      </div>
    </>
  );
}

function RowMenu({ r, day }: { r: LiveRow; day?: DayKey }) {
  return (
    <Menu
      label={`${r.m.name}: actions`}
      align="end"
      items={[
        { id: "details", label: "View Details", href: liveDetailsHref(r.m.id, day) },
        { id: "profile", label: "View profile", href: profileHref(r.m.id) },
      ]}
      trigger={(props) => (
        <IconButton
          {...props}
          type="button"
          hierarchy="ghost"
          size="sm"
          aria-label={`${r.m.name}: actions`}
          icon={<Icon icon={MoreVerticalIcon} size={20} />}
          className="max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        />
      )}
    />
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} />
      <div aria-busy="true" aria-label="Loading live activity" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[240px] rounded-lg" />
        </div>
        <LoadingRows label="Loading live activity" rows={10} />
      </div>
    </>
  );
}
