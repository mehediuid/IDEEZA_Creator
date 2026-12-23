"use client";

// Members Manage › Members › Profile › Activity Details (Figma Super Admin V2 › Members frames 14–19), in
// the panel's own parts: one page with the Figma's five tabs, Screen Tracker · Time Sheet · App & URL ·
// Task List · Activity, kept in the address (?tab=screen|time|apps|tasks|activity&day=2026-12-17).
// - Breadcrumb Members List › Profile › Activity Details (Profile links back: the Figma left the profile
//   as the current page); the tab's own title ("Task List" and "Activity", where the Figma repeated "Time
//   Sheet"); its controls on the right — ‹ day › on Screen Tracker, Time Sheet and App & URL; Priority, New
//   to Old and the day on Task List; Priority, New to Old and All Time on Activity.
// - The summary strip on every tab: the member, Date, Clock In, Clock Out, Total Time, Active Time,
//   Neutral Time, Idle Time (active + neutral + idle = total; today so far). A day with nothing tracked
//   says why (weekend, a holiday, leave, tracking off, before they joined).
// - The day never goes before they joined or after today (or the day they left).
// Shared decisions: days "8-Sep-2099", times "09:56 AM", durations "10h 26m"; screenshots blurred while
// Screenshot Blur is on; a deleted screenshot says Deleted with Undo.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Calendar03Icon, UserIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Page, PageHeader, PillTabs, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { type DayKey } from "@/lib/blog/date-range";
import { memberTasksOf, taskStatusOf, timeSheetOf, workBookOf, type Priority, type StaffTask } from "@/lib/admin/staff-work";
import { type WorkStore } from "@/lib/admin/staff-edits";
import { workDayOf } from "@/lib/admin/work-day";
import { lastMovedOf, noWorkWordsOf, trackedDayOf } from "@/lib/admin/member-activity";
import { cn } from "@/lib/utils";
import { useWorkStore } from "../use-members";
import {
  ACTIVITY_TABS,
  ACTIVITY_TAB_WORD,
  DayStepper,
  MEMBERS_LIST_HREF,
  SummaryStrip,
  TAP,
  dayWords,
  profileHref,
  useDayInAddress,
  useMemberData,
  type ActivityTab,
} from "../member/member-parts";
import { DayApps } from "../member/profile-page";
import { ScreenTracker } from "./screen-tracker";
import { TimeSheet } from "./time-sheet";
import { ChoiceMenu, DayTasks, PriorityFilter, SINCE_OPTIONS, SortMenu, TaskActivity, sortTasks, type Since, type Sort, type TaskRowData } from "./task-rows";

export function ActivityPage({ memberId }: { memberId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading memberId={memberId} />}>
          <ActivityView memberId={memberId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const trailOf = (id: string) => (
  <Breadcrumb trail={[{ label: "Members List", href: MEMBERS_LIST_HREF }, { label: "Profile", href: profileHref(id) }, { label: "Activity Details" }]} />
);

function useTab(): [ActivityTab, (t: ActivityTab) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const asked = search.get("tab");
  const tab = (ACTIVITY_TABS as readonly string[]).includes(asked ?? "") ? (asked as ActivityTab) : "screen";
  const set = React.useCallback(
    (t: ActivityTab) => {
      const sp = new URLSearchParams(search.toString());
      sp.set("tab", t);
      router.replace(`${pathname}?${sp}`, { scroll: false });
    },
    [router, pathname, search],
  );
  return [tab, set];
}

/** A task's name, priority and status as the admin left them in Members Manage › Tasks. */
export function useTaskEdits() {
  const work = useWorkStore();
  const edits = work.store?.tasks.edits;
  const taskName = React.useCallback((t: StaffTask) => edits?.[t.id]?.name ?? t.name, [edits]);
  return { work: work.store, taskName };
}

/** The member's tasks as rows (samples with the admin's edits, and tasks made for them here). */
function rowsOf(work: WorkStore | null, ids: StaffTask[], today: DayKey, nameOf: (id: string) => string, extra: WorkStore["tasks"]["added"]): TaskRowData[] {
  const out: TaskRowData[] = ids.map((t) => {
    const e = work?.tasks.edits[t.id];
    const assignees = e?.assignees ?? t.assignees;
    return {
      id: t.id,
      name: e?.name ?? t.name,
      priority: e?.priority ?? t.priority,
      status: e?.status ?? taskStatusOf(t, today),
      createdOn: t.createdOn,
      moved: lastMovedOf(t, today),
      assignees: assignees.map((id) => ({ id, name: nameOf(id) })),
    };
  });
  for (const t of extra)
    out.push({
      id: t.id,
      name: t.name,
      priority: t.priority,
      status: t.status,
      createdOn: t.createdOn,
      moved: t.createdOn > today ? today : t.createdOn,
      assignees: t.assignees.map((id) => ({ id, name: nameOf(id) })),
    });
  return out;
}

function ActivityView({ memberId }: { memberId: string }) {
  const data = useMemberData();
  const [tab, setTab] = useTab();
  const [day, setDay] = useDayInAddress(data.today);
  const { work, taskName } = useTaskEdits();
  const book = React.useMemo(() => (data.today && data.staff ? workBookOf(data.today, data.staff.world) : null), [data.today, data.staff]);
  const m = data.ready ? data.memberOf(memberId) : null;
  const [priority, setPriority] = React.useState<Priority | null>(null);
  const [sort, setSort] = React.useState<Sort>("new");
  const [since, setSince] = React.useState<Since>("all");

  if (!data.ready || !data.today || !day || !book) return <Loading memberId={memberId} />;
  if (!m) return <NotFound memberId={memberId} />;
  const today = data.today;
  const last = m.left && m.left < today ? m.left : today;
  const shown: DayKey = day < m.joined ? m.joined : day > last ? last : day;
  const nameOf = (id: string) => data.memberOf(id)?.name ?? data.staff?.byId.get(id)?.name ?? id;

  if (m.kind === "new" || m.joined > today)
    return (
      <>
        <PageHeader breadcrumb={trailOf(m.id)} title={ACTIVITY_TAB_WORD[tab]} description={`${m.name} · ${m.id}`} />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Calendar03Icon} size={32} />}
            title="No activity yet"
            body={`${m.name} joins on ${dayWords(m.joined)}. Their activity shows here once they start tracking time.`}
          />
        </div>
      </>
    );

  const d = trackedDayOf(data.tracking, m.id, shown, today, data.nowMin, data.staff?.world);
  const still = !!d && shown === today && data.isWorkingNow(m.id);
  const why = d ? null : noWorkWordsOf(data.tracking, m, shown, today, dayWords, data.staff?.world);
  const working = data.isWorkingNow(m.id);
  const stepper = (arrows = true) => <DayStepper day={shown} onDay={setDay} min={m.joined} max={last} label="Day" arrows={arrows} />;

  const filtered = priority !== null;
  const clear = () => setPriority(null);
  let controls: React.ReactNode = stepper();
  let body: React.ReactNode = null;
  if (tab === "tasks" || tab === "activity") {
    const added = (work?.tasks.added ?? []).filter((t) => t.assignees.includes(m.id));
    let rows: TaskRowData[];
    if (tab === "tasks") {
      const full = workDayOf(m.id, shown, data.staff?.world);
      const ids = full ? [...new Set(timeSheetOf(book, full).map((b) => b.task))].map((id) => book.byId.get(id)).filter((t): t is StaffTask => !!t) : [];
      rows = rowsOf(
        work,
        ids,
        today,
        nameOf,
        added.filter((t) => t.createdOn === shown),
      );
    } else {
      rows = rowsOf(work, memberTasksOf(book, m.id), today, nameOf, added);
    }
    if (priority) rows = rows.filter((r) => r.priority === priority);
    rows = sortTasks(rows, sort);
    controls = (
      <>
        <PriorityFilter value={priority} onChange={setPriority} />
        <SortMenu value={sort} onChange={setSort} />
        {tab === "tasks" ? stepper(false) : <ChoiceMenu label="Since" value={since} onChange={setSince} options={SINCE_OPTIONS} icon={Calendar03Icon} />}
      </>
    );
    body =
      tab === "tasks" ? (
        <DayTasks rows={rows} day={shown} today={today} filtered={filtered} onClear={clear} />
      ) : (
        <TaskActivity
          rows={rows}
          today={today}
          since={since}
          filtered={filtered || since !== "all"}
          onClear={() => {
            clear();
            setSince("all");
          }}
        />
      );
  } else if (!d) {
    body = <NothingTracked words={why ?? "Nothing tracked on this day."} />;
  } else if (tab === "screen") {
    body = <ScreenTracker d={d} name={m.name} kind={m.workKind} book={book} taskName={taskName} tracking={data.trackingApi} />;
  } else if (tab === "time") {
    body = <TimeSheet d={d} book={book} taskName={taskName} />;
  } else {
    body = <DayApps d={d} kind={m.workKind} tracking={data.tracking} />;
  }

  const panelId = "activity-panel";
  return (
    <>
      <div className="mb-10 flex flex-col gap-10">
        {trailOf(m.id)}
        <PillTabs
          label={`${m.name}'s activity`}
          items={ACTIVITY_TABS.map((t) => ({ value: t, label: ACTIVITY_TAB_WORD[t] }))}
          value={tab}
          onChange={setTab}
          panelId={panelId}
          idOf={(t) => `activity-tab-${t}`}
        />
      </div>
      <section id={panelId} role="tabpanel" aria-labelledby={`activity-tab-${tab}`} className="flex flex-col">
        <PageHeader
          title={ACTIVITY_TAB_WORD[tab]}
          description={`${m.name} · ${m.id}`}
          meta={<Badge tone="neutral">Sample activity</Badge>}
          actions={<div className="flex flex-wrap items-center gap-4">{controls}</div>}
          className="border-0 border-b border-solid border-border-subtle pb-8"
        />
        <div className="flex flex-col gap-8">
          <SummaryStrip name={m.name} working={working} day={shown} d={d} still={still} />
          {why && (tab === "tasks" || tab === "activity") && <p className="m-0 text-sm leading-sm text-text-secondary">{why}</p>}
          {body}
        </div>
      </section>
    </>
  );
}

function NothingTracked({ words }: { words: string }) {
  return (
    <div className="flex justify-center py-16">
      <StateCard
        tone="empty"
        icon={<Icon icon={Calendar03Icon} size={32} />}
        title="Nothing tracked on this day"
        body={`${words} Pick another day with ‹ ›.`}
      />
    </div>
  );
}

function NotFound({ memberId }: { memberId: string }) {
  return (
    <>
      <PageHeader breadcrumb={trailOf(memberId)} title="Activity Details" />
      <div className="flex justify-center py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={UserIcon} size={32} />}
          title="This member isn't on the Members list"
          body="They may have been removed, or the link is wrong."
          action={
            <Link href={MEMBERS_LIST_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
              Back to Members List
            </Link>
          }
        />
      </div>
    </>
  );
}

function Loading({ memberId }: { memberId: string }) {
  return (
    <>
      <PageHeader breadcrumb={trailOf(memberId)} title="Activity Details" />
      <div aria-busy="true" aria-label="Loading the activity" className="flex flex-col gap-8">
        <Skeleton className="h-[44px] w-full rounded-lg" />
        <Skeleton className="h-[80px] w-full rounded-xl" />
        <Skeleton className="h-[480px] w-full rounded-xl" />
      </div>
    </>
  );
}
