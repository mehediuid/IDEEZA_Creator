"use client";

// Project Details (Figma Super Admin V2 › Members Manage › Projects 1570:35235; reached from a team's
// Assigned Projects 6725:31320), in the panel's own parts:
// - the breadcrumb Projects › Project Details (from a team: Teams › Team details › Project Details), the
//   project's name and status, Edit Project (the page's one brand button: the same drawer as Create) and
//   Archive / Unarchive (asks first);
// - Progress Report: the tracked hours on the project's tasks as bars, Active time over Neutral & idle
//   time (the Figma's two tones), with the period select Daily (the last 7 days) · Weekly (the last 8
//   weeks) · Monthly (the last 6 months);
// - the facts card: Project ID · Category · Status · Priority · Start Date · Deadline · Time Worked ·
//   Created on · Team · People, the description and the attachments;
// - the project's tasks (Task Name · Project … as Tasks, with Creation date) and "+ Add Task" under them
//   (the task drawer with the project filled in); a row opens Task Details (?task=).
// Departures: the Figma's Archive button was greyed with no reason; here it works and asks first. The
// two-tone bars are named in a legend (the Figma drew no legend). Days as "8-Sep-2099".

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Folder01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Page, PageHeader, SelectMenu, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Facts, Pager, Panel, SeeMore } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { BarChart, Legend, SERIES } from "@/components/admin/dashboard/charts";
import type { Bucket } from "@/lib/admin/dashboard-data";
import { dayWords } from "@/lib/admin/payroll-actions";
import { TASK_STATUS_WORD, timeSheetOf } from "@/lib/admin/staff-work";
import { hoursOf, workDayOf } from "@/lib/admin/work-day";
import { addDays, addMonths, dateOf, monthOf, weekStart, type DayKey } from "@/lib/blog/date-range";
import { RowMenu, usePagedBy } from "../../chain/chain-parts";
import { taskColumnsOf, useTaskDrawers } from "../tasks/tasks-page";
import {
  AddRowButton,
  AttachmentTiles,
  AvatarStack,
  PROJECTS_HREF,
  PriorityBadge,
  ProjectStatusBadge,
  TAP,
  TEAMS_HREF,
  dayOr,
  teamHref,
  workedWords,
} from "../tasks/work-parts";
import { useWork, type TaskView, type WorkView } from "../tasks/work-view";
import { useProjectActions } from "./project-actions";

const PER_PAGE = 13;

export function ProjectPage({ projectId }: { projectId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading trail={<Breadcrumb trail={[{ label: "Projects", href: PROJECTS_HREF }, { label: "Project Details" }]} />} />}>
          <ProjectBody projectId={projectId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function ProjectBody({ projectId }: { projectId: string }) {
  const api = useWork();
  const actions = useProjectActions(api);
  const drawers = useTaskDrawers(api);
  const search = useSearchParams();
  const { view } = api;
  const fromTeam = search.get("team");
  const team = view && fromTeam ? view.teamById.get(fromTeam) : null;
  const trail = (
    <Breadcrumb
      trail={
        team
          ? [{ label: "Teams", href: TEAMS_HREF }, { label: "Team details", href: teamHref(team.id) }, { label: "Project Details" }]
          : [{ label: "Projects", href: PROJECTS_HREF }, { label: "Project Details" }]
      }
    />
  );
  const tasks = (view && view.tasksOfProject.get(projectId)) ?? [];
  const { page, setPage, pageCount, pageRows } = usePagedBy(tasks, PER_PAGE, projectId);

  if (!view) return <Loading trail={trail} />;
  const p = view.projectById.get(projectId);
  if (!p)
    return (
      <>
        <PageHeader breadcrumb={trail} title="Project Details" />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder01Icon} size={32} />}
            title="This project isn’t here"
            body="It may not have started yet. Every project is in Projects."
            action={
              <Link href={PROJECTS_HREF} className="text-md font-semibold leading-md text-text-link hover:text-text-link-hover">
                Back to Projects
              </Link>
            }
          />
        </div>
      </>
    );

  const columns = taskColumnsOf(view, { id: false, created: true }).filter((c) => c.key !== "project");
  const addHeld = p.archived ? "Unarchive the project to add tasks to it." : null;

  return (
    <>
      <PageHeader
        breadcrumb={trail}
        title={p.name}
        meta={<ProjectStatusBadge s={p.status} archived={p.archived} />}
        actions={
          <div className="flex flex-wrap items-center gap-4">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => actions.archive(p)}>
              {p.archived ? "Unarchive" : "Archive"}
            </Button>
            <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => actions.edit(p)}>
              Edit Project
            </Button>
          </div>
        }
      />
      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <ProgressReport view={view} tasks={tasks} />
          <Panel title="Project details">
            <div className="flex flex-col gap-8">
              <Facts
                rows={[
                  ["Project ID", p.id],
                  ["Category", p.category],
                  ["Status", <ProjectStatusBadge key="s" s={p.status} archived={p.archived} />],
                  ["Priority", p.priority ? <PriorityBadge key="p" p={p.priority} /> : "-"],
                  ["Start Date", dayOr(p.start)],
                  ["Deadline", dayOr(p.due)],
                  ["Time Worked", workedWords(p.worked, p.worked > 0)],
                  ["Created on", dayOr(p.createdOn)],
                  [
                    "Team",
                    p.team && view.teamById.get(p.team) ? (
                      <Link key="t" href={teamHref(p.team)} className="rounded-sm text-text-primary outline-none hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus">
                        {view.teamById.get(p.team)!.name}
                      </Link>
                    ) : (
                      "-"
                    ),
                  ],
                  ["People", p.people.length ? <span key="pp" className="inline-flex justify-end"><AvatarStack people={p.people.map(view.personOf)} max={4} /></span> : "-"],
                ]}
              />
              {p.description && (
                <div className="flex flex-col gap-2">
                  <h3 className="m-0 text-md font-medium leading-md text-text-primary">Description</h3>
                  <SeeMore text={p.description} />
                </div>
              )}
              {p.attachments.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h3 className="m-0 text-md font-medium leading-md text-text-primary">Attachment</h3>
                  <AttachmentTiles files={p.attachments} />
                </div>
              )}
            </div>
          </Panel>
        </div>

        <Panel title={`Tasks · ${tasks.length.toLocaleString("en-US")}`}>
          <div className="flex flex-col gap-6">
            {tasks.length ? (
              <>
                <DataTable<TaskView>
                  caption={`${p.name}: tasks`}
                  columns={columns}
                  rows={pageRows}
                  rowKey={(t) => t.id}
                  hrefOf={(t) => drawers.address.hrefWith(t.id)}
                  linkScroll={false}
                  rowLabel={(t) => `${t.id}, ${t.name}, ${TASK_STATUS_WORD[t.status]}, task details`}
                  menuOf={(t) => (
                    <RowMenu
                      label={`Actions for ${t.id}`}
                      items={[
                        { id: "view", label: "View Details", onSelect: () => drawers.address.open(t.id) },
                        { id: "edit", label: "Edit Task", onSelect: () => drawers.edit(t) },
                      ]}
                    />
                  )}
                />
                <Pager page={page} pageCount={pageCount} onChange={setPage} />
              </>
            ) : (
              <p className="m-0 text-md leading-md text-text-secondary">No tasks on this project yet.</p>
            )}
            <AddRowButton held={addHeld} onClick={() => drawers.create(p.id)}>
              Add Task
            </AddRowButton>
          </div>
        </Panel>
      </div>
      {actions.dialogs}
      {drawers.drawers}
    </>
  );
}

// ── Progress Report ──────────────────────────────────────────────────────────

type Period = "daily" | "weekly" | "monthly";
const PERIOD_OPTIONS = [
  { value: "daily" as const, label: "Daily" },
  { value: "weekly" as const, label: "Weekly" },
  { value: "monthly" as const, label: "Monthly" },
];

const MONTH_SHORT = new Intl.DateTimeFormat("en-US", { month: "short" });
const WEEKDAY_SHORT = new Intl.DateTimeFormat("en-US", { weekday: "short" });

function bucketsOf(today: DayKey, period: Period): Bucket[] {
  if (period === "daily")
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      return { label: WEEKDAY_SHORT.format(dateOf(d)), long: dayWords(d), range: { from: d, to: d } };
    });
  if (period === "weekly") {
    const last = weekStart(today);
    return Array.from({ length: 8 }, (_, i) => {
      const from = addDays(last, (i - 7) * 7);
      const to = i === 7 ? today : addDays(from, 6);
      return { label: dayWords(from).replace(/-\d{4}$/, ""), long: `${dayWords(from)} – ${dayWords(to)}`, range: { from, to } };
    });
  }
  const first = `${today.slice(0, 7)}-01`;
  return Array.from({ length: 6 }, (_, i) => {
    const from = addMonths(first, i - 5);
    const m = monthOf(from);
    const next = addMonths(from, 1);
    const to = i === 5 ? today : addDays(next, -1);
    return { label: MONTH_SHORT.format(dateOf(from)), long: `${MONTH_SHORT.format(dateOf(from))} ${m.year}`, range: { from, to } };
  });
}

/** Tracked minutes on these tasks, day by day from `from` to `to`, split into active and the rest. */
function trackedOf(view: WorkView, tasks: readonly TaskView[], from: DayKey, to: DayKey): Map<DayKey, { active: number; rest: number }> {
  const out = new Map<DayKey, { active: number; rest: number }>();
  for (const t of tasks) {
    const s = t.sample;
    if (!s || !s.started) continue;
    const end = s.finished && s.finished < to ? s.finished : to;
    for (let d = s.started > from ? s.started : from; d <= end; d = addDays(d, 1)) {
      const wd = workDayOf(s.owner, d, view.book.world);
      if (!wd || !wd.worked) continue;
      const min = timeSheetOf(view.book, wd)
        .filter((b) => b.task === t.id)
        .reduce((a, b) => a + b.minutes, 0);
      if (!min) continue;
      const active = Math.round((min * wd.active) / wd.worked);
      const cur = out.get(d) ?? { active: 0, rest: 0 };
      out.set(d, { active: cur.active + active, rest: cur.rest + (min - active) });
    }
  }
  return out;
}

function ProgressReport({ view, tasks }: { view: WorkView; tasks: readonly TaskView[] }) {
  const [period, setPeriod] = React.useState<Period>("daily");
  const buckets = React.useMemo(() => bucketsOf(view.today, period), [view.today, period]);
  const { series, minutes } = React.useMemo(() => {
    const byDay = trackedOf(view, tasks, buckets[0].range.from, view.today);
    const minutesOf = (b: Bucket, k: "active" | "rest") => {
      let n = 0;
      for (let d = b.range.from; d <= b.range.to; d = addDays(d, 1)) n += byDay.get(d)?.[k] ?? 0;
      return n;
    };
    const act = buckets.map((b) => minutesOf(b, "active"));
    const rest = buckets.map((b) => minutesOf(b, "rest"));
    const h = (n: number) => Math.round((n / 60) * 10) / 10;
    const s = [
      { label: "Active time", values: act.map(h), color: SERIES[0] },
      { label: "Neutral & idle time", values: rest.map(h), color: SERIES[4] },
    ];
    const all = [...act, ...rest].reduce((a, n) => a + n, 0);
    return { series: s, minutes: all };
  }, [view, tasks, buckets]);
  return (
    <Panel
      title="Progress Report"
      actions={<SelectMenu<Period> ariaLabel="Progress Report period" placeholder="Daily" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} className="w-[140px]" />}
    >
      <div className="flex flex-col gap-6">
        <span className="text-md leading-md text-text-secondary">
          <span className="font-semibold text-text-primary">{hoursOf(minutes)}</span> tracked on its tasks {period === "daily" ? "in the last 7 days" : period === "weekly" ? "in the last 8 weeks" : "in the last 6 months"}
        </span>
        <BarChart
          label={`${period === "daily" ? "Daily" : period === "weekly" ? "Weekly" : "Monthly"} tracked hours on the project's tasks`}
          buckets={buckets}
          series={series}
          stacked
          height={220}
          tick={(n) => `${n}h`}
          tip={(s, i) => hoursOf(Math.round(s.values[i] * 60))}
        />
        <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />
      </div>
    </Panel>
  );
}

function Loading({ trail }: { trail: React.ReactNode }) {
  return (
    <>
      <PageHeader breadcrumb={trail} title="Project Details" />
      <div aria-busy="true" aria-label="Loading the project" className="flex flex-col gap-8">
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Skeleton className="h-[320px] w-full rounded-xl" />
          <Skeleton className="h-[320px] w-full rounded-xl" />
        </div>
        <Skeleton className="h-[240px] w-full rounded-xl" />
      </div>
    </>
  );
}

