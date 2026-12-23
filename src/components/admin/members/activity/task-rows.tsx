"use client";

// The Task List and Activity tabs (Figma Super Admin V2 › Members frames 18 and 19): the member's tasks as
// rows — a status tile (the Figma's unnamed icons, named here: In Progress the yellow sun-burst, To Do the
// purple stamp, In Review the eye, Completed the green double tick), the task's name over its ID, its
// creation date, its priority (High red, Medium yellow, Low green) and who it's assigned to (two avatars
// and "n+"). A row opens the task in Members Manage › Tasks.
// - Task List: the tasks worked on that day (from the time sheet) and those made for them that day, under
//   "Today's Tasks" (another day: "Tasks on 13-Mar-2026"); Priority and New to Old / Old to New.
// - Activity: every task of theirs, grouped by when it last moved (Today, In the past week, In the past
//   month, Older); the Figma's "All Time" pill picks which groups show. A group shows 10, then Show all.
// Tasks the admin made or changed in Members Manage › Tasks show as changed there.

import * as React from "react";
import Link from "next/link";
import { ArrowDown01Icon, Loading03Icon, StampIcon, TickDouble02Icon, ViewIcon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { Avatar, Badge, Button, Menu, type BadgeTone } from "@/components/ideeza";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { type DayKey } from "@/lib/blog/date-range";
import { PRIORITIES, PRIORITY_WORD, TASK_STATUS_WORD, type Priority, type TaskStatus } from "@/lib/admin/staff-work";
import { AGE_GROUPS, AGE_WORD, ageGroupOf, type AgeGroup } from "@/lib/admin/member-activity";
import { cn } from "@/lib/utils";
import { initialsOf } from "../../finance/payroll/payroll-parts";
import { TAP, dayWords, taskHref } from "../member/member-parts";

/** A task as these tabs show it (a sample with the admin's edits, or one made here). */
export type TaskRowData = {
  id: string;
  name: string;
  priority: Priority;
  status: TaskStatus;
  createdOn: DayKey;
  /** The last day it moved (the Activity tab's groups). */
  moved: DayKey;
  assignees: { id: string; name: string }[];
};

export type Sort = "new" | "old";
const SORT_WORD: Record<Sort, string> = { new: "New to Old", old: "Old to New" };

const STATUS_ICON: Record<TaskStatus, [IconValue, string]> = {
  progress: [Loading03Icon, "text-text-warning"],
  todo: [StampIcon, "text-text-brand"],
  review: [ViewIcon, "text-[color:var(--color-icon-info)]"],
  done: [TickDouble02Icon, "text-text-success"],
};
export const PRIORITY_TONE: Record<Priority, BadgeTone> = { high: "error", medium: "warning", low: "success" };

const PRIORITY_OF = new Map(PRIORITIES.map((p) => [PRIORITY_WORD[p], p] as const));

export function PriorityFilter({ value, onChange }: { value: Priority | null; onChange: (p: Priority | null) => void }) {
  return (
    <FilterMenu
      name="Priority"
      mode="one"
      anyLabel="All"
      options={["high", "medium", "low"].map((p) => PRIORITY_WORD[p as Priority])}
      value={value ? PRIORITY_WORD[value] : null}
      onChange={(v) => onChange(v ? (PRIORITY_OF.get(v) ?? null) : null)}
      pickedLabel={(v) => `Priority · ${v}`}
    />
  );
}

const TRIGGER =
  "inline-flex h-[40px] items-center gap-3 rounded-lg border border-solid border-border bg-bg-surface px-5 text-md font-regular leading-md text-text-primary outline-none transition-colors duration-fast hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:h-[var(--touch-min)]";

/** A pill that opens a one-choice menu (New to Old ▾, All Time ▾). */
export function ChoiceMenu<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  icon?: IconValue;
}) {
  const current = options.find((o) => o.id === value) ?? options[0];
  return (
    <Menu
      label={label}
      align="end"
      items={options.map((o) => ({ id: o.id, label: o.label, selected: o.id === value, onSelect: () => onChange(o.id) }))}
      trigger={(props, { open }) => (
        <button {...props} type="button" aria-label={`${label}: ${current.label}`} className={TRIGGER}>
          {icon && <Icon icon={icon} size={20} className="shrink-0 text-[color:var(--color-icon-default)]" />}
          {current.label}
          {!icon && (
            <span aria-hidden className={cn("text-[color:var(--color-icon-secondary)] transition-transform duration-fast", open && "rotate-180")}>
              <Icon icon={ArrowDown01Icon} size={16} />
            </span>
          )}
        </button>
      )}
    />
  );
}

export function SortMenu({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }) {
  return <ChoiceMenu label="Sort" value={value} onChange={onChange} options={(["new", "old"] as Sort[]).map((s) => ({ id: s, label: SORT_WORD[s] }))} />;
}

export const sortTasks = (rows: TaskRowData[], sort: Sort) =>
  [...rows].sort((a, b) => (a.createdOn === b.createdOn ? (a.id < b.id ? 1 : -1) : a.createdOn < b.createdOn ? 1 : -1) * (sort === "new" ? 1 : -1));

function Assignees({ people }: { people: TaskRowData["assignees"] }) {
  const shown = people.slice(0, 2);
  const more = people.length - shown.length;
  return (
    <span className="flex items-center" aria-label={`Assigned to ${people.map((p) => p.name).join(", ")}`}>
      {shown.map((p, i) => (
        <Avatar key={p.id} initials={initialsOf(p.name)} size="sm" label={p.name} className={cn("ring-2 ring-bg-surface", i > 0 && "-ml-2")} />
      ))}
      {more > 0 && (
        <span
          aria-hidden
          className="-ml-2 inline-flex size-[32px] items-center justify-center rounded-full bg-bg-brand-subtle text-sm font-medium leading-sm text-text-brand ring-2 ring-bg-surface"
        >
          {more}+
        </span>
      )}
    </span>
  );
}

export function TaskRow({ t }: { t: TaskRowData }) {
  const [icon, ink] = STATUS_ICON[t.status];
  return (
    <li className="relative">
      <Link
        href={taskHref(t.id)}
        aria-label={`${t.name}, ${t.id}, ${TASK_STATUS_WORD[t.status]}, ${PRIORITY_WORD[t.priority]} priority, created ${dayWords(t.createdOn)}. Open the task`}
        className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 rounded-lg px-4 py-5 outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus [@container(min-width:720px)]:grid-cols-[44px_minmax(0,2fr)_minmax(0,1fr)_96px_104px]"
      >
        <span
          title={TASK_STATUS_WORD[t.status]}
          className={cn("inline-flex size-[44px] items-center justify-center rounded-lg border border-solid border-border-subtle bg-bg-surface", ink)}
        >
          <Icon icon={icon} size={20} />
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-md font-medium leading-md text-text-primary">{t.name}</span>
          <span className="text-sm leading-sm tabular-nums text-text-secondary">{t.id}</span>
        </span>
        <span className="hidden text-sm leading-sm tabular-nums text-text-tertiary [@container(min-width:720px)]:block">{dayWords(t.createdOn)}</span>
        <span className="hidden [@container(min-width:720px)]:block">
          <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_WORD[t.priority]}</Badge>
        </span>
        <span className="flex items-center justify-end gap-4">
          <span className="[@container(min-width:720px)]:hidden">
            <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_WORD[t.priority]}</Badge>
          </span>
          <Assignees people={t.assignees} />
        </span>
      </Link>
    </li>
  );
}

function Group({ title, rows, limit }: { title: string; rows: TaskRowData[]; limit?: number }) {
  const [all, setAll] = React.useState(false);
  const shown = limit && !all ? rows.slice(0, limit) : rows;
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h3 className="m-0 px-4 text-sm font-medium leading-sm text-text-tertiary">{title}</h3>
      <ul role="list" className="m-0 flex list-none flex-col p-0">
        {shown.map((t) => (
          <TaskRow key={t.id} t={t} />
        ))}
      </ul>
      {shown.length < rows.length && (
        <div className="px-4">
          <Button type="button" hierarchy="secondary" size="sm" className={TAP} onClick={() => setAll(true)}>
            {`Show all ${rows.length}`}
          </Button>
        </div>
      )}
    </section>
  );
}

const CARD = "flex flex-col gap-6 rounded-xl border border-solid border-border bg-bg-surface px-4 py-6 [container-type:inline-size] md:px-6";

/** The Task List tab's card. */
export function DayTasks({ rows, day, today, filtered, onClear }: { rows: TaskRowData[]; day: DayKey; today: DayKey; filtered: boolean; onClear: () => void }) {
  const title = day === today ? "Today's Tasks" : `Tasks on ${dayWords(day)}`;
  return (
    <div className={CARD}>
      {rows.length ? (
        <Group title={title} rows={rows} />
      ) : (
        <NoTasks
          words={filtered ? `No tasks with this priority on ${dayWords(day)}.` : `No tasks on ${dayWords(day)}.`}
          filtered={filtered}
          onClear={onClear}
        />
      )}
    </div>
  );
}

export type Since = "all" | AgeGroup;
export const SINCE_OPTIONS: { id: Since; label: string }[] = [
  { id: "all", label: "All Time" },
  ...AGE_GROUPS.map((g) => ({ id: g as Since, label: AGE_WORD[g] })),
];

/** The Activity tab's card: groups by when the task last moved. */
export function TaskActivity({
  rows,
  today,
  since,
  filtered,
  onClear,
}: {
  rows: TaskRowData[];
  today: DayKey;
  since: Since;
  filtered: boolean;
  onClear: () => void;
}) {
  const groups = AGE_GROUPS.filter((g) => since === "all" || g === since)
    .map((g) => ({ g, rows: rows.filter((t) => ageGroupOf(t.moved, today) === g) }))
    .filter((x) => x.rows.length);
  return (
    <div className={CARD}>
      {groups.length ? (
        groups.map((x) => <Group key={x.g} title={AGE_WORD[x.g]} rows={x.rows} limit={10} />)
      ) : (
        <NoTasks words={filtered ? "No tasks match these choices." : "No tasks yet."} filtered={filtered} onClear={onClear} />
      )}
    </div>
  );
}

function NoTasks({ words, filtered, onClear }: { words: string; filtered: boolean; onClear: () => void }) {
  return (
    <div role="status" className="flex flex-col items-start gap-4 px-4 py-4">
      <p className="m-0 text-md leading-md text-text-primary">{words}</p>
      {filtered && (
        <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClear}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
