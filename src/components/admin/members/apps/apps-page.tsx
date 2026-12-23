"use client";

// Members Manage › Apps & URL (Figma Super Admin V2 › Apps & URL: the "Members List" 11611:34174 and its
// calendar 11611:34396), in the panel's own parts.
// - Title "Members List" (the Figma's own; the sidebar row says Apps & URL); search "Search by name" and the
//   day button with its calendar (?day=).
// - The list grouped by day, newest first: the day picked and the two tracked days before it (the Figma's
//   "15 Mar, 2025" heads, written "15-Mar-2026" as every Members page writes days). A group is a table: ID
//   (their employee ID; the Figma's "IDZTECH-123") · Name (initials, presence dot) · Start Time · End Time
//   ("Working now" while they are) · Total Time. 10 a page in each group.
// - A row opens that person's apps and sites for that day (the Figma draws no way in).
// - Nobody tracked: a DS StateCard; no match: the line and Clear filters.

import * as React from "react";
import { AppStoreIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { addDays, type DayKey } from "@/lib/blog/date-range";
import { LAUNCH } from "@/lib/admin/dashboard-data";
import { type TrackingStore } from "@/lib/admin/staff-tracking";
import { type WorkDay } from "@/lib/admin/work-day";
import { trackedDayOf } from "@/lib/admin/member-activity";
import { usePagedBy } from "../../presell/presell-parts";
import {
  DayStepper,
  LoadingRows,
  MemberCell,
  TAP,
  clockOf,
  dayWords,
  hoursOf,
  memberAppsHref,
  useDayInAddress,
  useMemberData,
  type MemberView,
} from "../member/member-parts";

const TITLE = "Members List";
const PER_PAGE = 10;
/** How many tracked days the list shows, from the day picked back. */
const DAYS = 3;

export function AppsPage() {
  return (
    <Page>
      <React.Suspense fallback={<Loading />}>
        <AppsList />
      </React.Suspense>
    </Page>
  );
}

type Row = { m: MemberView; d: WorkDay; working: boolean };
type Group = { day: DayKey; rows: Row[] };

function rowsOn(day: DayKey, data: ReturnType<typeof useMemberData>, tracking: TrackingStore): Row[] {
  if (!data.staff || !data.today) return [];
  const out: Row[] = [];
  for (const s of data.staff.members) {
    if (s.joined > day || (s.left && s.left < day)) continue;
    const d = trackedDayOf(tracking, s.id, day, data.today, data.nowMin, data.staff?.world);
    if (!d) continue;
    const m = data.memberOf(s.id);
    if (m) out.push({ m, d, working: day === data.today && data.isWorkingNow(s.id) });
  }
  return out.sort((a, b) => a.d.clockIn - b.d.clockIn || a.m.name.localeCompare(b.m.name));
}

function AppsList() {
  const data = useMemberData();
  const [day, setDay] = useDayInAddress(data.today);
  const [q, setQ] = React.useState("");
  const minute = day === data.today ? data.nowMin : 0;
  const groups = React.useMemo(() => {
    if (!data.ready || !day) return null;
    const out: Group[] = [];
    // The day picked (even when nobody tracked it), then tracked days before it, up to three in all.
    for (let d = day, tries = 0; out.length < DAYS && d >= LAUNCH && tries < 30; d = addDays(d, -1), tries += 1) {
      const rows = rowsOn(d, data, data.tracking);
      if (rows.length || d === day) out.push({ day: d, rows });
    }
    return out;
    // `minute` stands for the clock: a past day doesn't move with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.ready, day, data.staff, data.memberOf, data.tracking, minute]);

  if (!data.today || !day) return <Loading />;
  const words = q.trim().toLowerCase();
  const shown = (groups ?? []).map((g) => ({
    ...g,
    rows: words ? g.rows.filter((r) => r.m.name.toLowerCase().includes(words) || r.m.id.toLowerCase().includes(words)) : g.rows,
  }));
  const any = (groups ?? []).some((g) => g.rows.length);
  const matched = shown.some((g) => g.rows.length);
  return (
    <>
      <PageHeader
        title={TITLE}
        description="Who tracked time, day by day. Open a person to see the apps and sites they used."
        meta={<Badge tone="neutral">Sample activity</Badge>}
      />
      <div className="flex flex-col gap-10">
        <div className="flex flex-wrap items-center justify-between gap-6 border-0 border-b border-solid border-border-subtle pb-8 [container-type:inline-size]">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder="Search by name"
            aria-label="Search by name or ID"
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          <DayStepper day={day} onDay={setDay} min={LAUNCH} max={data.today} label="Day" arrows={false} />
        </div>
        {!groups ? (
          <LoadingRows label="Loading the members list" rows={10} />
        ) : !any ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={AppStoreIcon} size={32} />}
              title="Nobody tracked time yet"
              body="People show here once they clock in. Pick another day with the date button."
            />
          </div>
        ) : !matched ? (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{`Nobody matches “${q.trim()}” on these days.`}</p>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
              Clear filters
            </Button>
          </div>
        ) : (
          shown.map((g) => <DayGroup key={g.day} g={g} today={data.today!} q={words} />)
        )}
      </div>
    </>
  );
}

function DayGroup({ g, today, q }: { g: Group; today: DayKey; q: string }) {
  const { page, setPage, pageCount, pageRows } = usePagedBy(g.rows, PER_PAGE, q);
  const columns: Column<Row>[] = [
    { key: "id", label: "ID", cell: (r) => <span className="whitespace-nowrap tabular-nums text-text-secondary">{r.m.id}</span> },
    { key: "name", label: "Name", className: "min-w-[200px]", cell: (r) => <MemberCell name={r.m.name} working={r.working} /> },
    { key: "start", label: "Start Time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{clockOf(r.d.clockIn)}</span> },
    { key: "end", label: "End Time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{r.working ? "Working now" : clockOf(r.d.clockOut)}</span> },
    { key: "total", label: "Total Time", cell: (r) => <span className="whitespace-nowrap tabular-nums">{hoursOf(r.d.worked)}</span> },
  ];
  const head = g.day === today ? `Today · ${dayWords(g.day)}` : dayWords(g.day);
  return (
    <section aria-label={head} className="flex flex-col gap-6">
      <h2 className="m-0 flex items-baseline gap-4 text-lg font-semibold leading-lg text-text-primary">
        {head}
        <span className="text-sm font-regular leading-sm text-text-secondary">{`${g.rows.length.toLocaleString("en-US")} ${g.rows.length === 1 ? "person" : "people"}`}</span>
      </h2>
      {g.rows.length ? (
        <>
          <DataTable<Row>
            caption={`Who tracked time on ${dayWords(g.day)}`}
            columns={columns}
            rows={pageRows}
            rowKey={(r) => r.m.id}
            hrefOf={(r) => memberAppsHref(r.m.id, g.day === today ? undefined : g.day)}
            rowLabel={(r) => `${r.m.name}, ${hoursOf(r.d.worked)} on ${dayWords(g.day)}: open their apps and sites`}
          />
          {pageCount > 1 && <Pager page={page} pageCount={pageCount} onChange={setPage} />}
        </>
      ) : (
        <p className="m-0 text-md leading-md text-text-secondary">{q ? "Nobody matches on this day." : "Nobody tracked time on this day."}</p>
      )}
    </section>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} />
      <div aria-busy="true" aria-label="Loading the members list" className="flex flex-col gap-8">
        <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
        <LoadingRows label="Loading the members list" rows={10} />
      </div>
    </>
  );
}
