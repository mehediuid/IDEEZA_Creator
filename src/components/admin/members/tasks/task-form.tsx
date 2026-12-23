"use client";

// A task's form (Figma Super Admin V2 › Members Manage › Tasks: Create 12988:41673 … 12988:42050, Edit
// 12988:43746; the same fields inside Create Project, Projects 1570:33332 … 1570:34479):
// - "Task" with the status chip on the right ("To Do ⌄": To Do · In Progress · In Review · Completed);
// - the task's name ("Write task name..."), Category ("Enter category", free text; not in the project's
//   task form, as drawn), Description ("Write your task description here...");
// - a grouped box: Project (a project's own tasks don't ask), Priority (Low · Medium · High; Low first),
//   Due Date, Assignee (a searchable list with ticks, "Search Member"; "n Selected" and the people picked,
//   each with its ×), Attachment ("(File type: jpg, png, csv, docx)", Browse, the files as tiles with a
//   trash button).
// The Create drawer's button is "Create", Edit Task's "Update"; both are held with the reason until the
// task has a name (lib/admin/staff-edits.ts taskProblemOf). Closing with something typed asks first.
// Departures: the description placeholder says "task" everywhere (the project's frames said "project");
// the "Add Another" link under the assignees, hidden in the Figma, is the list's own trigger.

import * as React from "react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Drawer, Menu, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { nextId, taskProblemOf, withTask, withTaskEdit, type Attachment, type TaskRecord, type WorkStore } from "@/lib/admin/staff-edits";
import { PRIORITIES, PRIORITY_WORD, TASK_STATUSES, TASK_STATUS_WORD, type Priority, type TaskStatus } from "@/lib/admin/staff-work";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { AttachmentField, BOX, BoxRow, DateField, HELD, PersonPicker, PickedPeople, TAP, TaskStatusBadge, stampNow, useLeaveGuard } from "./work-parts";
import { before, type Person, type TaskView, type WorkView } from "./work-view";

export type TaskDraft = {
  status: TaskStatus;
  name: string;
  category: string;
  description: string;
  project: string | null;
  priority: Priority;
  due: DayKey | null;
  assignees: string[];
  attachments: Attachment[];
};

export const EMPTY_TASK: TaskDraft = { status: "todo", name: "", category: "", description: "", project: null, priority: "low", due: null, assignees: [], attachments: [] };

export const draftOfTask = (t: TaskView): TaskDraft => ({
  status: t.status,
  name: t.name,
  category: t.category,
  description: t.description,
  project: t.project,
  priority: t.priority,
  due: t.due,
  assignees: t.assignees,
  attachments: t.attachments,
});

export const isBlank = (d: TaskDraft) => !d.name.trim() && !d.category.trim() && !d.description.trim() && !d.due && !d.assignees.length && !d.attachments.length;

/** A task made here from a draft. */
export const taskOfDraft = (d: TaskDraft, id: string, today: DayKey): TaskRecord => ({
  id,
  name: d.name.trim(),
  category: d.category.trim(),
  description: d.description.trim(),
  project: d.project,
  priority: d.priority,
  status: d.status,
  due: d.due,
  assignees: d.assignees,
  attachments: d.attachments,
  createdOn: today,
  createdAt: stampNow(),
});

const PRIORITY_OPTIONS: SelectOption<Priority>[] = PRIORITIES.map((p) => ({ value: p, label: PRIORITY_WORD[p] }));

/** The status chip beside "Task" (the Figma's "To Do ⌄"). */
export function StatusChip({ value, onChange, label = "Task status" }: { value: TaskStatus; onChange: (s: TaskStatus) => void; label?: string }) {
  return (
    <Menu
      label={label}
      align="end"
      items={TASK_STATUSES.map((s) => ({ id: s, label: TASK_STATUS_WORD[s], selected: s === value, onSelect: () => onChange(s) }))}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`${label}: ${TASK_STATUS_WORD[value]}`}
          className={cn(
            "inline-flex min-h-[36px] items-center gap-3 rounded-lg border border-solid border-border bg-bg-surface px-4 text-md leading-md text-text-primary outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus",
            TAP,
          )}
        >
          <TaskStatusBadge s={value} />
          <Icon icon={ArrowDown01Icon} size={16} />
        </button>
      )}
    />
  );
}

/** The task's fields (shared by the Tasks drawer and Create Project's task form). */
export function TaskFields({
  id,
  d,
  set,
  people,
  projectOptions,
  withCategory = true,
}: {
  id: string;
  d: TaskDraft;
  set: <K extends keyof TaskDraft>(k: K, v: TaskDraft[K]) => void;
  /** Who can be assigned. */
  people: readonly Person[];
  /** The Project select's options (left out inside a project). */
  projectOptions?: SelectOption[];
  withCategory?: boolean;
}) {
  const personOf = (pid: string) => people.find((p) => p.id === pid) ?? { id: pid, name: pid, email: "", initials: "?", line: "", roleType: null };
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-6">
        <label htmlFor={`${id}-name`} className="text-md font-medium leading-md text-text-primary">
          Task
        </label>
        <StatusChip value={d.status} onChange={(s) => set("status", s)} />
      </div>
      <TextInput id={`${id}-name`} size="xl" value={d.name} onValueChange={(v) => set("name", v)} placeholder="Write task name..." maxLength={120} autoComplete="off" aria-label="Task name" />
      {withCategory && (
        <Field label="Category" htmlFor={`${id}-category`}>
          <TextInput id={`${id}-category`} size="md" value={d.category} onValueChange={(v) => set("category", v)} placeholder="Enter category" maxLength={40} autoComplete="off" />
        </Field>
      )}
      <Field label="Description" htmlFor={`${id}-description`}>
        <Textarea id={`${id}-description`} value={d.description} onValueChange={(v) => set("description", v)} placeholder="Write your task description here..." rows={4} maxLength={1000} />
      </Field>
      <div className={BOX}>
        {projectOptions && (
          <BoxRow label="Project" htmlFor={`${id}-project`}>
            <SelectMenu id={`${id}-project`} ariaLabel="Project" placeholder="Project Name" value={d.project} onChange={(v) => set("project", v)} options={projectOptions} />
          </BoxRow>
        )}
        <BoxRow label="Priority" htmlFor={`${id}-priority`}>
          <SelectMenu<Priority> id={`${id}-priority`} ariaLabel="Priority" placeholder="Low" value={d.priority} onChange={(v) => set("priority", v)} options={PRIORITY_OPTIONS} />
        </BoxRow>
        <BoxRow label="Due Date" htmlFor={`${id}-due`}>
          <DateField id={`${id}-due`} value={d.due} onChange={(v) => set("due", v)} label="Due Date" />
        </BoxRow>
        <BoxRow label="Assignee">
          <div className="flex flex-col gap-2">
            <PersonPicker
              label="Assignee"
              mode="many"
              people={people}
              search="Search Member"
              manyWords={(n) => `${n} Selected`}
              value={d.assignees}
              onChange={(v) => set("assignees", v)}
            />
            <PickedPeople what="Assignees" people={d.assignees.map(personOf)} onRemove={(pid) => set("assignees", d.assignees.filter((x) => x !== pid))} />
          </div>
        </BoxRow>
        <AttachmentField id={`${id}-files`} files={d.attachments} onChange={(v) => set("attachments", v)} />
      </div>
    </div>
  );
}

/** The projects a task can go in: those not finished or archived (and the one it is in now). */
export function projectOptionsOf(view: WorkView, current: string | null): SelectOption[] {
  return view.projects
    .filter((p) => p.id === current || (!p.archived && p.status !== "done"))
    .map((p) => ({ value: p.id, label: p.name, sub: p.id }));
}

export function TaskFormDrawer({
  view,
  store,
  editing,
  presetProject = null,
  onSave,
  onClose,
}: {
  view: WorkView;
  store: WorkStore | null;
  editing: TaskView | null;
  presetProject?: string | null;
  /** Writes the record; false when the browser refused. */
  onSave: (next: WorkStore, name: string, isNew: boolean) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const start = React.useMemo(() => (editing ? draftOfTask(editing) : { ...EMPTY_TASK, project: presetProject }), [editing, presetProject]);
  const [d, setD] = React.useState<TaskDraft>(start);
  const [failed, setFailed] = React.useState(false);
  const set = <K extends keyof TaskDraft>(k: K, v: TaskDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const problem = taskProblemOf(d);
  const dirty = JSON.stringify(d) !== JSON.stringify(start);
  const leave = useLeaveGuard(dirty, onClose);
  const options = React.useMemo(() => projectOptionsOf(view, start.project), [view, start.project]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (problem) {
      document.getElementById(`${id}-name`)?.focus();
      return;
    }
    const s = before(store);
    const next = editing
      ? withTaskEdit(s, editing.id, {
          name: d.name.trim(),
          category: d.category.trim(),
          description: d.description.trim(),
          project: d.project,
          priority: d.priority,
          // Left alone, the status keeps following the work.
          ...(d.status !== start.status ? { status: d.status } : {}),
          due: d.due,
          assignees: d.assignees,
          attachments: d.attachments,
        }, view.today)
      : withTask(s, taskOfDraft(d, nextId(s, "IDZSP"), view.today));
    if (!onSave(next, d.name.trim(), !editing)) setFailed(true);
  };

  return (
    <>
      <Drawer
        open
        onClose={leave.tryClose}
        covered={leave.asking}
        title={editing ? "Edit Task" : "Create"}
        description={editing ? editing.id : undefined}
        footer={
          <div className="flex flex-col gap-3">
            <Button
              type="submit"
              form={`${id}-form`}
              hierarchy="primary"
              size="lg"
              className={cn("w-full", TAP, HELD)}
              aria-disabled={!!problem || undefined}
              aria-describedby={problem ? `${id}-why` : undefined}
            >
              {editing ? "Update" : "Create"}
            </Button>
            {problem && (
              <span id={`${id}-why`} className="text-center text-sm leading-sm text-text-secondary">
                {problem}
              </span>
            )}
          </div>
        }
      >
        <form id={`${id}-form`} onSubmit={save} noValidate className="relative flex flex-col gap-8 [container-type:inline-size]">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the task wasn&rsquo;t saved. Take out a picture and try again.</Banner>}
          <TaskFields id={id} d={d} set={set} people={view.people} projectOptions={options} />
        </form>
      </Drawer>
      {leave.dialog}
    </>
  );
}
