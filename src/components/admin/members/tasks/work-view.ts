"use client";

// Members Manage › Teams, Projects and Tasks as the pages show them: the samples (lib/admin/staff.ts teams,
// lib/admin/staff-work.ts projects and tasks) with what the Super Admin made or changed here on top
// (lib/admin/staff-edits.ts, ideeza:admin:members:work). Prototype only.
// - A team: its manager and employees (a team made or edited here keeps its own list; a person added to
//   it leaves the team they were in, so nobody counts in two), its projects (the team's own, the one
//   assigned to it, and those made here for its people), the day it was made.
// - A project: the sample's facts, or the admin's edit of them; its people are the people on its tasks
//   (and those added to it here); its Time Worked is the tracked time on its tasks. A sample project only
//   shows once it was made (the samples plan a team's next project up to a few weeks ahead).
// - A task: the sample's facts with the admin's changes on top, or a task made here (no tracked time yet).
// Everything is worked out once per day (the work book) and again only when the admin's record changes.

import * as React from "react";
import { dayKey, type DayKey } from "@/lib/blog/date-range";
import { unit } from "@/lib/admin/dashboard-data";
import { ROLE_TYPE_WORD, type StaffMember, type StaffWorld } from "@/lib/admin/staff";
import {
  PRIORITIES,
  projectStatusOf,
  taskStatusOf,
  workBookOf,
  workedOf,
  type Priority,
  type ProjectStatus,
  type StaffProject,
  type StaffTask,
  type TaskStatus,
  type WorkBook,
} from "@/lib/admin/staff-work";
import { EMPTY_WORK, type Attachment, type ProjectRecord, type TaskRecord, type TeamRecord, type WorkStore } from "@/lib/admin/staff-edits";
import { useStaff, useToday, useWorkStore } from "../use-members";

/** Whatever the Super Admin makes here is theirs. */
export const SUPER_ADMIN_ID = "super-admin";
export const SUPER_ADMIN_NAME = "Super Admin";

// ── People ───────────────────────────────────────────────────────────────────

export type Person = { id: string; name: string; email: string; initials: string; line: string; roleType: StaffMember["roleType"] | null };

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

const SUPER_ADMIN: Person = { id: SUPER_ADMIN_ID, name: SUPER_ADMIN_NAME, email: "", initials: "SA", line: SUPER_ADMIN_NAME, roleType: null };

// ── Views ────────────────────────────────────────────────────────────────────

export type TeamView = {
  id: string;
  name: string;
  manager: string | null;
  /** The team's employees (the manager not among them). */
  members: string[];
  projects: string[];
  createdOn: DayKey;
  sample: boolean;
};

export type ProjectView = {
  id: string;
  name: string;
  category: string;
  description: string;
  status: ProjectStatus;
  archived: boolean;
  start: DayKey;
  due: DayKey;
  people: string[];
  attachments: Attachment[];
  createdOn: DayKey;
  createdBy: string;
  team: string | null;
  priority: Priority | null;
  /** Minutes tracked on its tasks. */
  worked: number;
  sample: boolean;
};

export type TaskView = {
  id: string;
  name: string;
  category: string;
  description: string;
  project: string | null;
  priority: Priority;
  status: TaskStatus;
  due: DayKey | null;
  assignees: string[];
  attachments: Attachment[];
  createdOn: DayKey;
  createdBy: string;
  started: DayKey | null;
  /** Minutes tracked on it (none for a task made here). */
  worked: number;
  /** The sample it comes from (its time sheet, work log and history), or null when made here. */
  sample: StaffTask | null;
  /** Newest first: the order the lists use. */
  order: number;
};

export type WorkView = {
  today: DayKey;
  book: WorkBook;
  teams: TeamView[];
  teamById: Map<string, TeamView>;
  projects: ProjectView[];
  projectById: Map<string, ProjectView>;
  tasks: TaskView[];
  taskById: Map<string, TaskView>;
  tasksOfProject: Map<string, TaskView[]>;
  /** Everyone working at IDEEZA today, A to Z. */
  people: Person[];
  personOf: (id: string) => Person;
  /** The team someone is in now. */
  teamOfPerson: Map<string, string>;
  /** A team's record as the admin would save it (its assigned project kept). */
  recordOf: (t: TeamView) => TeamRecord;
};

// ── Sample attachments ───────────────────────────────────────────────────────

const KINDS: Attachment["kind"][] = ["jpg", "png", "docx", "csv"];
const slugOf = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A sample's files, as names and sizes (no picture is kept: they draw as neutral sample files). */
export function sampleFilesOf(owner: string, name: string, n: number): Attachment[] {
  return Array.from({ length: n }, (_, i) => {
    const kind = KINDS[Math.floor(unit(`file-kind:${owner}:${i}`) * KINDS.length)];
    return { name: `${slugOf(name)}-${i + 1}.${kind}`, kind, size: 40_000 + Math.floor(unit(`file-size:${owner}:${i}`) * 2_400_000), data: null };
  });
}

// ── Samples (once per day) ───────────────────────────────────────────────────

type Base = { tasks: TaskView[]; byId: Map<string, TaskView> };

function baseOf(b: WorkBook): Base {
  const tasks = b.tasks.map((t, i) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    description: t.description,
    project: t.project,
    priority: t.priority,
    status: taskStatusOf(t, b.today),
    due: t.due,
    assignees: t.assignees,
    attachments: sampleFilesOf(t.id, t.name, t.attachments),
    createdOn: t.createdOn,
    createdBy: t.createdBy,
    started: t.started,
    worked: workedOf(b, t),
    sample: t,
    order: i + 1,
  }));
  return { tasks, byId: new Map(tasks.map((t) => [t.id, t])) };
}

// ── The view ─────────────────────────────────────────────────────────────────

const rank = (p: Priority) => PRIORITIES.indexOf(p);

function buildView(b: WorkBook, base: Base, staff: StaffWorld, s: WorkStore): WorkView {
  const today = b.today;
  const here = (m: StaffMember) => m.joined <= today && (!m.left || m.left >= today);
  const byId = new Map<string, StaffMember>([...b.members.map((m) => [m.id, m] as const), ...staff.members.map((m) => [m.id, m] as const)]);
  const personOf = (id: string): Person => {
    if (id === SUPER_ADMIN_ID) return SUPER_ADMIN;
    const m = byId.get(id);
    if (!m) return { id, name: id, email: "", initials: "?", line: "", roleType: null };
    return { id, name: m.name, email: m.email, initials: initialsOf(m.name), line: m.designation || ROLE_TYPE_WORD[m.roleType], roleType: m.roleType };
  };

  // Tasks: the samples with the admin's changes, then the ones made here (newest first).
  const edits = s.tasks.edits;
  const tasks: TaskView[] = [];
  for (const t of base.tasks) {
    const e = edits[t.id];
    tasks.push(e ? { ...t, ...pickTask(e) } : t);
  }
  s.tasks.added.forEach((t: TaskRecord) =>
    tasks.push({
      id: t.id,
      name: t.name,
      category: t.category,
      description: t.description,
      project: t.project,
      priority: t.priority,
      status: t.status,
      due: t.due,
      assignees: t.assignees,
      attachments: t.attachments,
      createdOn: t.createdOn,
      createdBy: SUPER_ADMIN_ID,
      started: null,
      worked: 0,
      sample: null,
      order: base.tasks.length + 1 + Math.floor(t.createdAt / 1000),
    }),
  );
  tasks.sort((x, y) => y.order - x.order);
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const tasksOfProject = new Map<string, TaskView[]>();
  for (const t of tasks) {
    if (!t.project) continue;
    const list = tasksOfProject.get(t.project);
    if (list) list.push(t);
    else tasksOfProject.set(t.project, [t]);
  }

  // Projects.
  const archived = new Set(s.projects.archived);
  const projectOf = (p: StaffProject): ProjectView => {
    const e = s.projects.edits[p.id];
    const list = tasksOfProject.get(p.id) ?? [];
    const assignees = [...new Set(list.flatMap((t) => t.assignees))];
    if (e) return fromRecord(e, { createdBy: p.createdBy, priority: p.priority, sample: true, list, archived: archived.has(p.id) });
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description,
      status: projectStatusOf(p, today),
      archived: archived.has(p.id),
      start: p.start,
      due: p.due,
      people: assignees,
      attachments: sampleFilesOf(p.id, p.name, p.attachments),
      createdOn: p.createdOn,
      createdBy: p.createdBy,
      team: p.team,
      priority: p.priority,
      worked: list.reduce((a, t) => a + t.worked, 0),
      sample: true,
    };
  };
  const projects: ProjectView[] = [
    ...s.projects.added.map((a) => s.projects.edits[a.id] ?? a).map((r) => fromRecord(r, { createdBy: SUPER_ADMIN_ID, priority: null, sample: false, list: tasksOfProject.get(r.id) ?? [], archived: archived.has(r.id) })),
    ...b.projects.filter((p) => p.createdOn <= today).map(projectOf),
  ].sort((x, y) => (x.createdOn < y.createdOn ? 1 : x.createdOn > y.createdOn ? -1 : x.id < y.id ? 1 : -1));
  const projectById = new Map(projects.map((p) => [p.id, p]));

  // Teams: who is in which, the samples' first, then each team made or edited here in turn.
  const deleted = new Set(s.teams.deleted);
  const teamOfPerson = new Map<string, string>();
  // Someone removed since a team was edited is no longer in it.
  const gone = (id: string | null) => !!id && !!byId.get(id)?.left && !here(byId.get(id)!);
  for (const m of staff.members) if (m.team && here(m)) teamOfPerson.set(m.id, m.team);
  // A team's record as it stands: an added team's latest edit, or a sample team's edit.
  const addedIds = new Set(s.teams.added.map((r) => r.id));
  const records: TeamRecord[] = [...Object.values(s.teams.edits).filter((r) => !addedIds.has(r.id)), ...s.teams.added.map((r) => s.teams.edits[r.id] ?? r)];
  for (const r of records) {
    for (const [p, t] of teamOfPerson) if (t === r.id) teamOfPerson.delete(p);
    for (const p of [r.manager, ...r.members]) if (p && !gone(p)) teamOfPerson.set(p, r.id);
  }
  for (const id of deleted) for (const [p, t] of teamOfPerson) if (t === id) teamOfPerson.delete(p);

  const projectsOfTeam = (id: string, assigned: string | null) => {
    const own = projects.filter((p) => p.team === id).map((p) => p.id);
    return assigned && projectById.has(assigned) && !own.includes(assigned) ? [assigned, ...own] : own;
  };
  const membersOf = (id: string, manager: string | null) => [...teamOfPerson].filter(([p, t]) => t === id && p !== manager).map(([p]) => p);
  const teams: TeamView[] = [];
  for (const t of staff.teams) {
    if (deleted.has(t.id)) continue;
    const e = s.teams.edits[t.id];
    const manager = e && !gone(e.manager) ? e.manager : t.manager;
    teams.push({ id: t.id, name: e?.name ?? t.name, manager, members: membersOf(t.id, manager), projects: projectsOfTeam(t.id, e?.project ?? null), createdOn: t.createdOn, sample: true });
  }
  for (const a of s.teams.added) {
    const r = s.teams.edits[a.id] ?? a;
    if (deleted.has(r.id)) continue;
    const manager = gone(r.manager) ? null : r.manager;
    teams.push({ id: r.id, name: r.name, manager, members: membersOf(r.id, manager), projects: projectsOfTeam(r.id, r.project), createdOn: r.createdOn, sample: false });
  }
  teams.sort((x, y) => (x.createdOn < y.createdOn ? 1 : x.createdOn > y.createdOn ? -1 : x.name.localeCompare(y.name)));

  const people = staff.members
    // Someone who leaves today can't be given new work.
    .filter((m) => here(m) && m.left !== today)
    .map((m) => personOf(m.id))
    .sort((x, y) => x.name.localeCompare(y.name));

  const recordOf = (t: TeamView): TeamRecord => {
    const r = s.teams.edits[t.id] ?? s.teams.added.find((x) => x.id === t.id) ?? null;
    return { id: t.id, name: t.name, project: r?.project ?? null, manager: t.manager, members: t.members, createdOn: t.createdOn };
  };

  return { recordOf, today, book: b, teams, teamById: new Map(teams.map((t) => [t.id, t])), projects, projectById, tasks, taskById, tasksOfProject, people, personOf, teamOfPerson };
}

/** A task's fields the admin changed. */
function pickTask(e: Partial<TaskRecord>): Partial<TaskView> {
  const out: Partial<TaskView> = {};
  if (e.name !== undefined) out.name = e.name;
  if (e.category !== undefined) out.category = e.category;
  if (e.description !== undefined) out.description = e.description;
  if (e.project !== undefined) out.project = e.project;
  if (e.priority !== undefined) out.priority = e.priority;
  if (e.status !== undefined) out.status = e.status;
  if (e.due !== undefined) out.due = e.due;
  if (e.assignees !== undefined) out.assignees = e.assignees;
  if (e.attachments !== undefined) out.attachments = e.attachments;
  return out;
}

function fromRecord(r: ProjectRecord, x: { createdBy: string; priority: Priority | null; sample: boolean; list: TaskView[]; archived: boolean }): ProjectView {
  const assignees = x.list.flatMap((t) => t.assignees);
  const top = x.list.reduce<Priority | null>((a, t) => (a === null || rank(t.priority) > rank(a) ? t.priority : a), null);
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    description: r.description,
    status: r.status,
    archived: x.archived,
    start: r.start,
    due: r.due,
    people: [...new Set([...r.people, ...assignees])],
    attachments: r.attachments,
    createdOn: r.createdOn,
    createdBy: x.createdBy,
    team: r.team,
    priority: x.priority ?? top,
    worked: x.list.reduce((a, t) => a + t.worked, 0),
    sample: x.sample,
  };
}

// ── The hook ─────────────────────────────────────────────────────────────────

/** The pages' view of the work, and the admin's record to change it. `view` is null until this browser
 *  has been read. */
export function useWork() {
  const today = useToday();
  const staff = useStaff(today);
  const work = useWorkStore();
  const book = React.useMemo(() => (today && staff ? workBookOf(today, staff.world) : null), [today, staff]);
  const base = React.useMemo(() => (book ? baseOf(book) : null), [book]);
  const view = React.useMemo(() => (book && base && staff && work.store ? buildView(book, base, staff, work.store) : null), [book, base, staff, work.store]);
  return { today, view, store: work.store, update: work.update, restore: work.restore };
}

/** A record before a change, for Undo (the empty record when the browser held none). */
export const before = (s: WorkStore | null): WorkStore => s ?? EMPTY_WORK;

/** Today from a moment (the day a record is made on). */
export const dayOfNow = (now: number) => dayKey(now);
