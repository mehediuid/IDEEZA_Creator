"use client";

// Members Manage › Tasks (Figma Super Admin V2 › Members Manage › Tasks 12988:41604: the blank page
// 12988:41605, the list 12988:42707 and its row menu 12988:42626, the filters 12988:42464 and 12988:42547,
// quick create 12988:42312 / 12988:42385), in the panel's own parts:
// - "Tasks", the line under it (how many tasks, and how many are in progress), Add Task (the page's one
//   brand button: the Create drawer, task-form.tsx);
// - search "Search by task ID or name"; the filters Status (To Do · In Progress · In Review · Completed),
//   Select Assignee (a searchable list, several at once), Priority (Low · Medium · High) and Due date (one
//   day from a calendar);
// - the table (freelance DataTable): Task ID · Task Name · Project · Time Worked · Assignee (two avatars
//   and "n+") · Priority · Status · Due date · ⋮ View Details · Edit Task; a row opens Task Details
//   (?task=, task-details.tsx); under it "+ Add Task", the inline quick create (a name, a project, an
//   assignee; Cancel · Add Task, held until it has a name);
// - 13 a page; the newest first. The samples are every task IDEEZA's staff tracked time on (about 40,000):
//   filtered once per change, never drawn all at once. DS Skeleton rows while it's worked out; a no-match
//   line with Clear filters; the Figma's blank state (its words made a sentence) when there is no task.
// Departures: one word per status ("To Do", "Completed"; the table said "To do", "Complete"); a quick task
// starts To Do with Low priority (the drawer's defaults; the Figma drew "-"); Time Worked is "-" until time
// is tracked on it; days as "8-Sep-2099".

import * as React from "react";
import { Add01Icon, Task01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, SelectMenu, Skeleton, StateCard, TextInput } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { nextId, taskProblemOf, withTask, type WorkStore } from "@/lib/admin/staff-edits";
import { PRIORITIES, PRIORITY_WORD, TASK_STATUSES, TASK_STATUS_WORD, type Priority, type TaskStatus } from "@/lib/admin/staff-work";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { RowMenu, usePagedBy } from "../../chain/chain-parts";
import { useNow } from "../use-members";
import { EMPTY_TASK, TaskFormDrawer, projectOptionsOf, taskOfDraft } from "./task-form";
import { TaskDetailsDrawer, useTaskInAddress } from "./task-details";
import { AddRowButton, AvatarStack, DueDateFilter, HELD, PersonPicker, PriorityBadge, STORAGE_FULL, TAP, TaskStatusBadge, countWords, dayOr, workedWords } from "./work-parts";
import { before, useWork, type TaskView, type WorkView } from "./work-view";

const TITLE = "Tasks";
const PER_PAGE = 13;

export function TasksPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Tasks />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

type Filters = { q: string; status: TaskStatus | null; assignees: string[]; priority: Priority | null; due: DayKey | null };
const NO_FILTERS: Filters = { q: "", status: null, assignees: [], priority: null, due: null };
const STATUS_OF = new Map(TASK_STATUSES.map((s) => [TASK_STATUS_WORD[s], s] as const));
const PRIORITY_OF = new Map(PRIORITIES.map((p) => [PRIORITY_WORD[p], p] as const));

export function filterTasks(list: readonly TaskView[], f: Filters): TaskView[] {
  const q = f.q.trim().toLowerCase();
  return list.filter(
    (t) =>
      (!q || t.id.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)) &&
      (!f.status || t.status === f.status) &&
      (!f.priority || t.priority === f.priority) &&
      (!f.due || t.due === f.due) &&
      (!f.assignees.length || t.assignees.some((a) => f.assignees.includes(a))),
  );
}

/** The task table's columns (shared with Project Details, which adds Creation date). */
export function taskColumnsOf(view: WorkView, opts: { id?: boolean; created?: boolean } = {}): Column<TaskView>[] {
  const cols: Column<TaskView>[] = [];
  if (opts.id !== false) cols.push({ key: "id", label: "Task ID", cell: (t) => <span className="whitespace-nowrap font-medium tabular-nums">{t.id}</span> });
  cols.push(
    { key: "name", label: "Task Name", cell: (t) => <span className={cn(opts.id === false && "font-medium")}>{t.name}</span>, className: "min-w-[160px]" },
    { key: "project", label: "Project", cell: (t) => (t.project ? (view.projectById.get(t.project)?.name ?? t.project) : "-"), className: "min-w-[120px]" },
    { key: "worked", label: "Time Worked", cell: (t) => <span className="whitespace-nowrap tabular-nums">{workedWords(t.worked, !!t.started)}</span> },
    { key: "assignee", label: "Assignee", cell: (t) => <AvatarStack people={t.assignees.map(view.personOf)} /> },
    { key: "priority", label: "Priority", cell: (t) => <PriorityBadge p={t.priority} /> },
    { key: "status", label: "Status", cell: (t) => <TaskStatusBadge s={t.status} /> },
    { key: "due", label: "Due date", cell: (t) => <span className="whitespace-nowrap tabular-nums">{dayOr(t.due)}</span> },
  );
  if (opts.created) cols.push({ key: "created", label: "Creation date", cell: (t) => <span className="whitespace-nowrap tabular-nums">{dayOr(t.createdOn)}</span> });
  return cols;
}

/** The Create / Edit drawers and Task Details on a page that lists tasks. */
export function useTaskDrawers(api: ReturnType<typeof useWork>) {
  const toast = usePostToast();
  const now = useNow();
  const address = useTaskInAddress();
  const [form, setForm] = React.useState<{ editing: TaskView | null; project: string | null } | null>(null);
  const shown = api.view && address.id ? (api.view.taskById.get(address.id) ?? null) : null;
  const onSave = (next: WorkStore, name: string, isNew: boolean) => {
    const was = before(api.store);
    if (!api.restore(next)) return false;
    setForm(null);
    toast(isNew ? `${name} is created.` : `Changes to ${name} are saved.`, () => {
      if (!api.restore(was)) toast(STORAGE_FULL);
    });
    return true;
  };
  const drawers = (
    <>
      {shown && api.view && now !== null && (
        <TaskDetailsDrawer key={shown.id} api={{ view: api.view, store: api.store, update: api.update, restore: api.restore }} task={shown} now={now} onClose={address.close} covered={!!form} />
      )}
      {form && api.view && <TaskFormDrawer view={api.view} store={api.store} editing={form.editing} presetProject={form.project} onSave={onSave} onClose={() => setForm(null)} />}
    </>
  );
  return {
    address,
    create: (project: string | null = null) => setForm({ editing: null, project }),
    edit: (t: TaskView) => setForm({ editing: t, project: null }),
    drawers,
  };
}

function Tasks() {
  const api = useWork();
  const { view } = api;
  const toast = usePostToast();
  const drawers = useTaskDrawers(api);
  const [f, setF] = React.useState<Filters>(NO_FILTERS);
  const listed = React.useMemo(() => (view ? filterTasks(view.tasks, f) : []), [view, f]);
  const resetKey = `${f.q}|${f.status}|${f.assignees.join()}|${f.priority}|${f.due}`;
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, PER_PAGE, resetKey);
  const columns = React.useMemo(() => (view ? taskColumnsOf(view) : []), [view]);

  if (!view) return <Loading />;
  const none = view.tasks.length === 0;
  const running = view.tasks.filter((t) => t.status === "progress").length;

  const quickAdd = (name: string, project: string | null, assignee: string | null) => {
    const s = before(api.store);
    const rec = taskOfDraft({ ...EMPTY_TASK, name, project, assignees: assignee ? [assignee] : [] }, nextId(s, "IDZSP"), view.today);
    if (!api.update((x) => withTask(x, rec))) {
      toast(STORAGE_FULL);
      return false;
    }
    toast(`${rec.name} is added as ${rec.id}.`, () => {
      if (!api.restore(s)) toast(STORAGE_FULL);
    });
    setF(NO_FILTERS);
    setPage(1);
    return true;
  };

  return (
    <>
      <PageHeader
        title={TITLE}
        description={none ? undefined : `${countWords(view.tasks.length, "task")} · ${running.toLocaleString("en-US")} in progress`}
        meta={<Badge tone="neutral">Sample tasks</Badge>}
        actions={
          none ? undefined : (
            <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={Add01Icon} size={16} />} onClick={() => drawers.create()}>
              Add Task
            </Button>
          )
        }
      />
      {none ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Task01Icon} size={32} />}
            title="No tasks found"
            body="Add a new task to give a member work to track their time on."
            action={
              <Button type="button" hierarchy="secondary" size="md" className={TAP} iconLeading={<Icon icon={Add01Icon} size={16} />} onClick={() => drawers.create()}>
                Add New Task
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar view={view} f={f} onChange={setF} />
          {listed.length ? (
            <>
              <DataTable<TaskView>
                caption="Tasks"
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
              <QuickAdd view={view} onAdd={quickAdd} />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{f.q.trim() ? `No task matches “${f.q.trim()}” with these filters.` : "No task matches these filters."}</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setF(NO_FILTERS)}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}
      {drawers.drawers}
    </>
  );
}

function Toolbar({ view, f, onChange }: { view: WorkView; f: Filters; onChange: (f: Filters) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-6 border-b border-solid border-border-subtle pb-8 [container-type:inline-size]">
      <SearchInput
        value={f.q}
        onValueChange={(q) => onChange({ ...f, q })}
        onClear={() => onChange({ ...f, q: "" })}
        placeholder="Search by task ID or name"
        aria-label="Search by task ID or name"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={TASK_STATUSES.map((s) => TASK_STATUS_WORD[s])}
          value={f.status ? TASK_STATUS_WORD[f.status] : null}
          onChange={(v) => onChange({ ...f, status: (v && STATUS_OF.get(v)) || null })}
          pickedLabel={(v) => `Status · ${v}`}
        />
        <PersonPicker label="Select Assignee" look="chip" mode="many" people={view.people} search="Search..." value={f.assignees} onChange={(assignees) => onChange({ ...f, assignees })} />
        <FilterMenu
          name="Priority"
          mode="one"
          anyLabel="All"
          options={PRIORITIES.map((p) => PRIORITY_WORD[p])}
          value={f.priority ? PRIORITY_WORD[f.priority] : null}
          onChange={(v) => onChange({ ...f, priority: (v && PRIORITY_OF.get(v)) || null })}
          pickedLabel={(v) => `Priority · ${v}`}
        />
        <DueDateFilter value={f.due} onChange={(due) => onChange({ ...f, due })} />
      </div>
    </div>
  );
}

/** "+ Add Task" under the table, then the inline row: a name, a project, an assignee; Cancel · Add Task. */
function QuickAdd({ view, onAdd }: { view: WorkView; onAdd: (name: string, project: string | null, assignee: string | null) => boolean }) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [project, setProject] = React.useState<string | null>(null);
  const [assignee, setAssignee] = React.useState<string | null>(null);
  const id = React.useId();
  const options = React.useMemo(() => projectOptionsOf(view, null), [view]);
  const problem = taskProblemOf({ name });
  const reset = () => {
    setOpen(false);
    setName("");
    setProject(null);
    setAssignee(null);
  };
  if (!open)
    return (
      <AddRowButton onClick={() => setOpen(true)}>Add Task</AddRowButton>
    );
  return (
    <form
      aria-label="Quick add a task"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem && onAdd(name.trim(), project, assignee)) reset();
      }}
      className="flex flex-col gap-4 rounded-xl border border-solid border-border px-6 py-5 [container-type:inline-size] md:flex-row md:flex-wrap md:items-center"
    >
      <TextInput id={`${id}-name`} size="md" value={name} onValueChange={setName} placeholder="Write task name..." aria-label="Task name" autoFocus maxLength={120} containerClassName="min-w-0 md:flex-1 md:min-w-[220px]" />
      <SelectMenu ariaLabel="Project" placeholder="Project Name" value={project} onChange={setProject} options={options} className="md:w-[220px]" />
      <div className="md:w-[220px]">
        <PersonPicker label="Assignee" mode="one" allowNone people={view.people} search="Search Member" value={assignee} onChange={setAssignee} />
      </div>
      <div className="flex justify-end gap-4">
        <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={reset}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="secondary" size="md" className={cn(TAP, HELD)} aria-disabled={!!problem || undefined} title={problem ?? undefined}>
          Add Task
        </Button>
      </div>
    </form>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={<Badge tone="neutral">Sample tasks</Badge>} />
      <div aria-busy="true" aria-label="Loading tasks" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[480px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 13 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
