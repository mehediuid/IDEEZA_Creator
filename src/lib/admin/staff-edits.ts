// Members Manage: what the Super Admin changes on Teams, Projects and Tasks (this browser), on top of the
// samples (staff.ts teams, staff-work.ts projects and tasks).
//
// Prototype only. A team the admin makes or edits keeps its name, project, manager and people here; the
// samples' history (the tasks and time already tracked) stays as it was. A project or task made here starts
// with no tracked time. Relative imports only (node:test loads this).

import { isDayKey, type DayKey } from "../blog/date-range";
import { type Priority, type ProjectStatus, type TaskStatus } from "./staff-work";

export type TeamRecord = { id: string; name: string; project: string | null; manager: string | null; members: string[]; createdOn: DayKey };

export type Attachment = { name: string; size: number; kind: "jpg" | "png" | "csv" | "docx"; data: string | null };
export const ATTACHMENT_KINDS = ["jpg", "png", "csv", "docx"] as const;

export type ProjectRecord = {
  id: string;
  name: string;
  category: string;
  description: string;
  status: ProjectStatus;
  start: DayKey;
  due: DayKey;
  people: string[];
  attachments: Attachment[];
  createdOn: DayKey;
  /** Who runs it: the team of the first person added (or none). */
  team: string | null;
};

export type TaskRecord = {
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
  createdAt: number;
  /** The day the admin last changed its status here (from then on it counts as that status). */
  statusOn?: DayKey;
};

export type Comment = { id: string; task: string; by: string; words: string; at: number; replyTo: string | null; likes: number };

export type WorkStore = {
  v: 1;
  teams: { added: TeamRecord[]; edits: Record<string, TeamRecord>; deleted: string[] };
  projects: { added: ProjectRecord[]; edits: Record<string, ProjectRecord>; archived: string[] };
  /** Tasks made here; and the admin's changes to sample tasks (status, priority, due, assignees, name…). */
  tasks: { added: TaskRecord[]; edits: Record<string, Partial<TaskRecord>> };
  comments: Comment[];
  /** The comments the Super Admin liked (theirs here and the samples' "s:<task>:<n>"). */
  liked?: string[];
  seq: number;
};

export const WORK_KEY = "ideeza:admin:members:work";
export const EMPTY_WORK: WorkStore = {
  v: 1,
  teams: { added: [], edits: {}, deleted: [] },
  projects: { added: [], edits: {}, archived: [] },
  tasks: { added: [], edits: {} },
  comments: [],
  liked: [],
  seq: 0,
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const strs = (v: unknown) => (Array.isArray(v) ? v.filter(isStr) : []);
const recordOf = <T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> =>
  isObj(v) ? (Object.fromEntries(Object.entries(v).filter(([, x]) => ok(x))) as Record<string, T>) : {};

const isTeam = (v: unknown): v is TeamRecord => isObj(v) && isStr(v.id) && isStr(v.name) && Array.isArray(v.members) && isDayKey(v.createdOn);
const isProject = (v: unknown): v is ProjectRecord => isObj(v) && isStr(v.id) && isStr(v.name) && isDayKey(v.start) && isDayKey(v.due) && Array.isArray(v.people);
const isTask = (v: unknown): v is TaskRecord => isObj(v) && isStr(v.id) && isStr(v.name) && Array.isArray(v.assignees) && typeof v.createdAt === "number";
const isComment = (v: unknown): v is Comment => isObj(v) && isStr(v.id) && isStr(v.task) && isStr(v.words) && typeof v.at === "number";

export function workStoreOf(raw: unknown): WorkStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_WORK;
  const t = isObj(raw.teams) ? raw.teams : {};
  const p = isObj(raw.projects) ? raw.projects : {};
  const k = isObj(raw.tasks) ? raw.tasks : {};
  return {
    v: 1,
    teams: { added: Array.isArray(t.added) ? t.added.filter(isTeam) : [], edits: recordOf(t.edits, isTeam), deleted: strs(t.deleted) },
    projects: { added: Array.isArray(p.added) ? p.added.filter(isProject) : [], edits: recordOf(p.edits, isProject), archived: strs(p.archived) },
    tasks: { added: Array.isArray(k.added) ? k.added.filter(isTask) : [], edits: recordOf(k.edits, isObj) as Record<string, Partial<TaskRecord>> },
    comments: Array.isArray(raw.comments) ? raw.comments.filter(isComment) : [],
    liked: strs(raw.liked),
    seq: typeof raw.seq === "number" ? raw.seq : 0,
  };
}

export const nextId = (s: WorkStore, prefix: string) => `${prefix}-A${String(s.seq + 1).padStart(3, "0")}`;
const bump = (s: WorkStore): WorkStore => ({ ...s, seq: s.seq + 1 });

export const withTeam = (s: WorkStore, t: TeamRecord, isNew: boolean): WorkStore =>
  isNew ? bump({ ...s, teams: { ...s.teams, added: [...s.teams.added, t] } }) : { ...s, teams: { ...s.teams, edits: { ...s.teams.edits, [t.id]: t } } };
export const withoutTeam = (s: WorkStore, id: string): WorkStore => ({ ...s, teams: { ...s.teams, deleted: [...s.teams.deleted, id] } });

export const withProject = (s: WorkStore, p: ProjectRecord, isNew: boolean): WorkStore =>
  isNew ? bump({ ...s, projects: { ...s.projects, added: [...s.projects.added, p] } }) : { ...s, projects: { ...s.projects, edits: { ...s.projects.edits, [p.id]: p } } };
export const withArchived = (s: WorkStore, id: string, on: boolean): WorkStore => ({
  ...s,
  projects: { ...s.projects, archived: on ? [...s.projects.archived.filter((x) => x !== id), id] : s.projects.archived.filter((x) => x !== id) },
});

export const withTask = (s: WorkStore, t: TaskRecord): WorkStore => bump({ ...s, tasks: { ...s.tasks, added: [...s.tasks.added, t] } });
/** Change a task. `today` dates a new status: the figures of the days before it keep the one it had. */
export function withTaskEdit(s: WorkStore, id: string, change: Partial<TaskRecord>, today?: DayKey): WorkStore {
  const had = s.tasks.added.find((t) => t.id === id) ?? s.tasks.edits[id];
  const patch = today && change.status !== undefined && change.status !== had?.status ? { ...change, statusOn: today } : change;
  const added = s.tasks.added.find((t) => t.id === id);
  if (added) return { ...s, tasks: { ...s.tasks, added: s.tasks.added.map((t) => (t.id === id ? { ...t, ...patch } : t)) } };
  return { ...s, tasks: { ...s.tasks, edits: { ...s.tasks.edits, [id]: { ...s.tasks.edits[id], ...patch } } } };
}
export const withComment = (s: WorkStore, c: Comment): WorkStore => bump({ ...s, comments: [...s.comments, c] });
/** The Super Admin likes a comment, or takes the like back. */
export const withLiked = (s: WorkStore, id: string, on: boolean): WorkStore => ({ ...s, liked: on ? [...(s.liked ?? []).filter((x) => x !== id), id] : (s.liked ?? []).filter((x) => x !== id) });
export const withLike = (s: WorkStore, id: string, delta: number): WorkStore => ({ ...s, comments: s.comments.map((c) => (c.id === id ? { ...c, likes: Math.max(0, c.likes + delta) } : c)) });

/** Why a team can't be made or saved yet (Create stays greyed with the reason). */
export function teamProblemOf(name: string, manager: string | null, members: string[], taken: ReadonlySet<string>, editingName?: string): string | null {
  const n = name.trim();
  if (!n) return "Write the team's name.";
  if (taken.has(n.toLowerCase()) && n.toLowerCase() !== editingName?.toLowerCase()) return "A team has this name already.";
  if (!manager) return "Add the team's manager.";
  if (!members.length) return "Add at least one employee.";
  return null;
}

/** Why a project can't be made yet. */
export function projectProblemOf(p: Pick<ProjectRecord, "name" | "category" | "status" | "start" | "due">): string | null {
  if (!p.name.trim()) return "Write the project's name.";
  if (!p.category) return "Choose a category.";
  if (!p.status) return "Choose a status.";
  if (!p.start || !p.due) return "Choose the start and due dates.";
  if (p.due < p.start) return "The due date can't be before the start date.";
  return null;
}

/** Why a task can't be made yet. */
export function taskProblemOf(t: Pick<TaskRecord, "name">): string | null {
  return t.name.trim() ? null : "Write the task's name.";
}

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export function attachmentProblemOf(name: string, size: number): string | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (!(ATTACHMENT_KINDS as readonly string[]).includes(ext === "jpeg" ? "jpg" : ext)) return "Only jpg, png, csv and docx files.";
  if (size > MAX_ATTACHMENT_BYTES) return "Files up to 10 MB.";
  return null;
}
