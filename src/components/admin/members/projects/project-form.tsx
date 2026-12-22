"use client";

// Create Project / Edit Project (Figma Super Admin V2 › Members Manage › Projects 1570:32678 … 1570:34865),
// the DS Drawer docked at the right with the Figma's one full-width button at its foot:
// - Project ("Write Project name..."), Category ("Select Category": UI UX, Branding, Graphic and the kinds
//   of work IDEEZA's other teams do), Description;
// - a grouped box: Status (Open · In Progress · Completed), Start Date, Due Date, Add People (several,
//   ticked from a searchable list, "Search member...": "Unassigned", then "Add Another" and the people
//   picked, each with its ×), Attachment ("(File type: jpg, png, csv, docx)", Browse, tiles with a trash
//   button);
// - Add Task (held until a person is added: a task goes to the project's people) opens the task form in
//   the drawer (task-form.tsx TaskFields, without Category or Project: Cancel · Add Task); each task added
//   becomes a row of the drawer's table (Task Name · Assignee · Priority · Status · × to take it out) and
//   "+ Add Task" writes another;
// - Create (Edit Project: Save) held with the reason until the project can be made
//   (lib/admin/staff-edits.ts projectProblemOf) and while a task is being written.
// Closing with something typed asks first: "Your changes won't be saved" · Cancel · Discard.
// Departures: one spelling per word ("Select Category", "UI UX" as the option and the value, "In
// Progress"); the hidden Priority row stays out (a project's priority is its tasks'); the task form's
// Add Task is secondary (Create is the drawer's one brand button); Edit Project adds new tasks only (the
// project's own tasks are on its page).

import * as React from "react";
import { Banner, Button, Drawer, IconButton, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { Icon } from "@/components/dashboard/icon";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Field } from "@/components/projects/details/contributors/parts";
import { DataTable, type Column } from "@/components/freelance/kit";
import { nextId, projectProblemOf, taskProblemOf, withProject, withTask, type Attachment, type ProjectRecord, type WorkStore } from "@/lib/admin/staff-edits";
import { CATEGORIES, PROJECT_STATUSES, PROJECT_STATUS_WORD, type ProjectStatus } from "@/lib/admin/staff-work";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { EMPTY_TASK, TaskFields, isBlank, taskOfDraft, type TaskDraft } from "../tasks/task-form";
import {
  AddRowButton,
  AttachmentField,
  AvatarStack,
  BOX,
  BoxRow,
  DateField,
  HELD,
  PersonPicker,
  PickedPeople,
  PriorityBadge,
  TAP,
  TaskStatusBadge,
  useLeaveGuard,
} from "../tasks/work-parts";
import { before, type ProjectView, type WorkView } from "../tasks/work-view";

type Draft = {
  name: string;
  category: string;
  description: string;
  status: ProjectStatus | null;
  start: DayKey | null;
  due: DayKey | null;
  people: string[];
  attachments: Attachment[];
};

const EMPTY: Draft = { name: "", category: "", description: "", status: null, start: null, due: null, people: [], attachments: [] };
const draftOf = (p: ProjectView): Draft => ({
  name: p.name,
  category: p.category,
  description: p.description,
  status: p.status,
  start: p.start,
  due: p.due,
  people: p.people,
  attachments: p.attachments,
});

const CATEGORY_OPTIONS: SelectOption[] = CATEGORIES.map((c) => ({ value: c, label: c }));
const STATUS_OPTIONS: SelectOption<ProjectStatus>[] = PROJECT_STATUSES.map((s) => ({ value: s, label: PROJECT_STATUS_WORD[s] }));

export function ProjectFormDrawer({
  view,
  store,
  editing,
  onSave,
  onClose,
}: {
  view: WorkView;
  store: WorkStore | null;
  editing: ProjectView | null;
  onSave: (next: WorkStore, name: string, isNew: boolean, tasks: number) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const start = React.useMemo(() => (editing ? draftOf(editing) : EMPTY), [editing]);
  const [d, setD] = React.useState<Draft>(start);
  const [tasks, setTasks] = React.useState<TaskDraft[]>([]);
  const [writing, setWriting] = React.useState<TaskDraft | null>(null);
  const [failed, setFailed] = React.useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setTask = <K extends keyof TaskDraft>(k: K, v: TaskDraft[K]) => setWriting((x) => (x ? { ...x, [k]: v } : x));

  const projectProblem = projectProblemOf({ name: d.name, category: d.category, status: (d.status ?? "") as ProjectStatus, start: d.start ?? "", due: d.due ?? "" });
  const problem = projectProblem ?? (writing ? "Add the task you're writing, or cancel it, first." : null);
  const taskProblem = writing ? taskProblemOf(writing) : null;
  const dirty = JSON.stringify(d) !== JSON.stringify(start) || tasks.length > 0 || (!!writing && !isBlank(writing));
  const leave = useLeaveGuard(dirty, onClose);
  const people = React.useMemo(() => d.people.map(view.personOf), [d.people, view]);
  const addHeld = d.people.length ? null : "Add people first: a project's tasks go to its people.";

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (problem) return;
    let s = before(store);
    const isNew = !editing;
    const pid = editing?.id ?? nextId(s, "PRJ");
    const rec: ProjectRecord = {
      id: pid,
      name: d.name.trim(),
      category: d.category,
      description: d.description.trim(),
      status: d.status as ProjectStatus,
      start: d.start as DayKey,
      due: d.due as DayKey,
      people: d.people,
      attachments: d.attachments,
      createdOn: editing?.createdOn ?? view.today,
      team: editing?.team ?? (d.people[0] ? (view.teamOfPerson.get(d.people[0]) ?? null) : null),
    };
    s = withProject(s, rec, isNew);
    for (const t of tasks) s = withTask(s, taskOfDraft({ ...t, project: pid }, nextId(s, "IDZSP"), view.today));
    if (!onSave(s, rec.name, isNew, tasks.length)) setFailed(true);
  };

  const taskColumns: Column<TaskDraft>[] = [
    { key: "name", label: "Task Name", cell: (t) => <span className="font-medium">{t.name}</span> },
    { key: "assignee", label: "Assignee", cell: (t) => <AvatarStack people={t.assignees.map(view.personOf)} /> },
    { key: "priority", label: "Priority", cell: (t) => <PriorityBadge p={t.priority} /> },
    { key: "status", label: "Status", cell: (t) => <TaskStatusBadge s={t.status} /> },
  ];

  return (
    <>
      <Drawer
        open
        onClose={leave.tryClose}
        covered={leave.asking}
        title={editing ? "Edit Project" : "Create Project"}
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
              {editing ? "Save" : "Create"}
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
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the project wasn&rsquo;t saved. Take out a picture and try again.</Banner>}
          <Field label="Project" htmlFor={`${id}-name`}>
            <TextInput id={`${id}-name`} size="xl" value={d.name} onValueChange={(v) => set("name", v)} placeholder="Write Project name..." maxLength={80} autoComplete="off" />
          </Field>
          <SelectMenu id={`${id}-category`} label="Category" placeholder="Select Category" value={d.category || null} onChange={(v) => set("category", v)} options={CATEGORY_OPTIONS} />
          <Field label="Description" htmlFor={`${id}-description`}>
            <Textarea id={`${id}-description`} value={d.description} onValueChange={(v) => set("description", v)} placeholder="Write your project description here..." rows={4} maxLength={1000} />
          </Field>
          <div className={BOX}>
            <BoxRow label="Status" htmlFor={`${id}-status`}>
              <SelectMenu<ProjectStatus> id={`${id}-status`} ariaLabel="Status" placeholder="Choose status" value={d.status} onChange={(v) => set("status", v)} options={STATUS_OPTIONS} />
            </BoxRow>
            <BoxRow label="Start Date" htmlFor={`${id}-start`}>
              <DateField id={`${id}-start`} value={d.start} onChange={(v) => set("start", v)} label="Start Date" />
            </BoxRow>
            <BoxRow label="Due Date" htmlFor={`${id}-due`}>
              <DateField id={`${id}-due`} value={d.due} onChange={(v) => set("due", v)} min={d.start ?? undefined} label="Due Date" />
            </BoxRow>
            <BoxRow label="Add People">
              <div className="flex flex-col gap-2">
                <PersonPicker label="Add People" mode="many" people={view.people} search="Search member..." value={d.people} onChange={(v) => set("people", v)} />
                <PickedPeople what="People on the project" people={people} onRemove={(p) => set("people", d.people.filter((x) => x !== p))} />
              </div>
            </BoxRow>
            <AttachmentField id={`${id}-files`} files={d.attachments} onChange={(v) => set("attachments", v)} />
          </div>

          {tasks.length > 0 && (
            <div className="flex flex-col gap-4">
              <DataTable<TaskDraft>
                caption="Tasks to add with the project"
                columns={taskColumns}
                rows={tasks}
                rowKey={(t) => `${tasks.indexOf(t)}:${t.name}`}
                menuOf={(t) => (
                  <IconButton
                    type="button"
                    hierarchy="ghost"
                    size="sm"
                    aria-label={`Take out ${t.name}`}
                    icon={<Icon icon={Cancel01Icon} size={14} />}
                    onClick={() => setTasks((x) => x.filter((y) => y !== t))}
                    className={TAP}
                  />
                )}
              />
            </div>
          )}

          {writing ? (
            <section aria-label="New task" className="flex flex-col gap-6 border-t border-solid border-border-subtle pt-8">
              <TaskFields id={`${id}-task`} d={writing} set={setTask} people={people} withCategory={false} />
              <div className="flex flex-col items-end gap-2">
                <div className="flex justify-end gap-4">
                  <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setWriting(null)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    hierarchy="secondary"
                    size="md"
                    className={cn(TAP, HELD)}
                    aria-disabled={!!taskProblem || undefined}
                    aria-describedby={taskProblem ? `${id}-task-why` : undefined}
                    onClick={() => {
                      if (taskProblem || !writing) return;
                      setTasks((x) => [...x, writing]);
                      setWriting(null);
                    }}
                  >
                    Add Task
                  </Button>
                </div>
                {taskProblem && (
                  <span id={`${id}-task-why`} className="text-sm leading-sm text-text-secondary">
                    {taskProblem}
                  </span>
                )}
              </div>
            </section>
          ) : (
            <div className={cn("flex", tasks.length ? "justify-start" : "justify-center")}>
              <AddRowButton held={addHeld} onClick={() => setWriting({ ...EMPTY_TASK, assignees: d.people.slice(0, 1) })}>
                Add Task
              </AddRowButton>
            </div>
          )}
        </form>
      </Drawer>
      {leave.dialog}
    </>
  );
}
