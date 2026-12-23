// Members Manage: the work IDEEZA's staff track their time on — each team's projects, and the tasks in them
// (Figma Super Admin V2 › Members Manage › Projects, Tasks; a member's Time Sheet and Task List).
//
// Prototype only. Every team works through its projects one after another from the day it was made. Each person works through their own tasks one after another: a task takes a number of hours of
// tracked time (half a day to a week's worth), and the next starts the moment it's done — so a day can hold
// the end of one task and the start of the next, and a task's Time Worked is exactly the tracked time spent
// on it (work-day.ts gives the days). A task belongs to the project the team they were in then was running.
// Each person also has their next task waiting (To Do), made when the one before it was started. The people are
// Payroll's, with the admin's hires, removals and changes when their world is given; ids come from the team and
// the person, so none of those renumbers anyone else's work. A task finished today is In Review; before that,
// Completed. Some tasks also list the team's manager as an assignee (they review it), with no time of their
// own on it. Relative imports only (node:test loads this).

import { addDays, dateOf, type DayKey } from "../blog/date-range";
import { unit } from "./dashboard-data";
import { BASE_WORLD, monthKeyOf, monthStartOf, shiftMonthKey, type MonthKey, type World } from "./payroll";
import type { WorkStore } from "./staff-edits";
import { staffOn, workAreaOf, type SampleTeam, type StaffMember, type StaffWorld } from "./staff";
import { WORKED_MINUTES, dayPlanOf, workDayOf, workKindOf, type WorkDay } from "./work-day";

// ── Words ────────────────────────────────────────────────────────────────────

export type TaskStatus = "todo" | "progress" | "review" | "done";
export const TASK_STATUSES: readonly TaskStatus[] = ["todo", "progress", "review", "done"];
export const TASK_STATUS_WORD: Record<TaskStatus, string> = { todo: "To Do", progress: "In Progress", review: "In Review", done: "Completed" };

export type Priority = "low" | "medium" | "high";
export const PRIORITIES: readonly Priority[] = ["low", "medium", "high"];
export const PRIORITY_WORD: Record<Priority, string> = { low: "Low", medium: "Medium", high: "High" };

export type ProjectStatus = "open" | "progress" | "done";
export const PROJECT_STATUSES: readonly ProjectStatus[] = ["open", "progress", "done"];
export const PROJECT_STATUS_WORD: Record<ProjectStatus, string> = { open: "Open", progress: "In Progress", done: "Completed" };

/** Project categories: the Figma's three (design work) and the kinds of work IDEEZA's other teams do. */
export const CATEGORIES: readonly string[] = ["UI UX", "Branding", "Graphic", "PCB", "Code", "3D Module", "Development", "Engineering", "Research", "Operations"];

// ── What each kind of work makes ─────────────────────────────────────────────

type Kit = { categories: readonly string[]; projects: readonly string[]; tasks: readonly string[]; taskCategory: readonly string[] };

const KITS: Readonly<Record<string, Kit>> = {
  pcb: {
    categories: ["PCB"],
    projects: ["Sensor board reviews", "Power board layouts", "Footprint library clean-up", "Design check fixes", "USB-C board refresh", "Battery charger boards", "Motor driver boards", "LoRa node boards", "Wearable band boards", "Smart lamp boards", "Plant monitor boards", "Drone flight controller boards"],
    tasks: ["Route the power section", "Place the connectors", "Fix the design check problems", "Add the mounting holes", "Check clearances for manufacturing", "Update the silkscreen", "Review the parts list", "Route the USB lines", "Add test points", "Check the antenna keep-out", "Split the ground plane", "Review a creator's board"],
    taskCategory: ["Layout", "Review", "Routing", "Library"],
  },
  code: {
    categories: ["Code"],
    projects: ["Firmware templates", "Bootloader updates", "BLE firmware fixes", "Sensor driver library", "Over-the-air update tests", "Low-power firmware", "Wi-Fi setup flow", "Motor control firmware", "Display driver library", "Battery gauge firmware"],
    tasks: ["Write the sensor driver", "Fix the BLE reconnect", "Add a sleep mode", "Test on the dev board", "Update the pin map", "Review a creator's firmware", "Port the driver to ESP32", "Add the settings screen", "Fix the watchdog reset", "Write the update check"],
    taskCategory: ["Firmware", "Testing", "Review", "Driver"],
  },
  "3d": {
    categories: ["3D Module"],
    projects: ["Enclosure library", "Snap-fit cases", "Wall-mount cases", "Wearable cases", "Print settings presets", "Battery door designs", "Heat-sink housings", "Waterproof cases", "Desk stand designs", "Knob and button parts"],
    tasks: ["Model the case", "Add the snap fits", "Check wall thickness", "Fit the board on posts", "Add the cable opening", "Test print the lid", "Review a creator's enclosure", "Round the edges", "Add the screw bosses", "Update the print settings"],
    taskCategory: ["Modelling", "Printing", "Review"],
  },
  design: {
    categories: ["UI UX", "Branding", "Graphic"],
    projects: ["Landing Page Design", "Brand refresh", "Marketplace redesign", "Mobile app screens", "Icon set", "Creator journey screens", "Email templates", "Event graphics", "Onboarding screens", "Pitch deck visuals"],
    tasks: ["Wireframe & Color select", "Draw the empty states", "Design the mobile layout", "Prepare the icons", "Write the button labels", "Review with the developers", "Make the hover states", "Design the dark theme", "Draw the illustrations", "Check the spacing"],
    taskCategory: ["Wireframe", "Visual", "Review", "Copy"],
  },
  dev: {
    categories: ["Development"],
    projects: ["Creator panel", "Mobile web app", "AI workspace", "Payments service", "Build queue", "Marketplace search", "Notifications", "Admin panel", "Messages", "Manufacturing quotes"],
    tasks: ["Build the list page", "Fix the sign-in bug", "Add the API route", "Write the tests", "Review a pull request", "Speed up the page", "Add the filters", "Fix the mobile layout", "Wire up the form", "Update the database tables"],
    taskCategory: ["Feature", "Bug", "Review", "Testing"],
  },
  engineering: {
    categories: ["Engineering"],
    projects: ["Reference designs", "Part catalog checks", "Power supply designs", "Sensor reference boards", "Manufacturing rules", "Thermal tests"],
    tasks: ["Pick the regulator", "Check the datasheet limits", "Simulate the power stage", "Write the design notes", "Test the reference board", "Review the parts' stock"],
    taskCategory: ["Design", "Testing", "Review"],
  },
  office: {
    categories: ["Operations", "Research"],
    projects: ["Monthly reports", "Supplier onboarding", "Office move", "Hiring round", "Market research", "Creator interviews", "Policy updates", "Budget planning"],
    tasks: ["Prepare the report", "Call the suppliers", "Update the spreadsheet", "Review the contracts", "Plan the interviews", "Write the summary", "Check the invoices", "Book the meeting room"],
    taskCategory: ["Report", "Planning", "Review"],
  },
};

const kitOf = (kind: string) => KITS[kind] ?? KITS.office;
const pick = <T>(list: readonly T[], word: string): T => list[Math.floor(unit(word) * list.length)];

// ── Projects ─────────────────────────────────────────────────────────────────

export type StaffProject = {
  id: string;
  name: string;
  team: string;
  category: string;
  description: string;
  start: DayKey;
  due: DayKey;
  /** The day it finished (its last task done), or null while running or not started. */
  finished: DayKey | null;
  createdOn: DayKey;
  createdBy: string;
  priority: Priority;
  attachments: number;
};

const describe = (name: string, category: string) =>
  `${name}: ${category === "PCB" || category === "Code" || category === "3D Module" ? "work on creators' builds and IDEEZA's own library" : "the team's work for this stretch"}, in tasks the team tracks its time on.`;

/** A team's projects from its first day to a month past today: each 4 to 9 weeks, a few days apart. */
function teamProjectsOf(team: SampleTeam, staff: StaffWorld, today: DayKey): StaffProject[] {
  const kind = team.craft ?? workKindOf({ crafts: [], department: team.department });
  const kit = kitOf(kind);
  const out: StaffProject[] = [];
  let start = team.createdOn;
  const horizon = addDays(today, 40);
  for (let i = 0; start <= horizon; i += 1) {
    const word = `${team.id}:${i}`;
    const length = 28 + Math.floor(unit(`proj-len:${word}`) * 36);
    const due = addDays(start, length);
    const name = kit.projects[(i + Math.floor(unit(`proj-name:${team.id}`) * kit.projects.length)) % kit.projects.length];
    const category = pick(kit.categories, `proj-cat:${word}`);
    const planned = addDays(start, -3 - Math.floor(unit(`proj-made:${word}`) * 7));
    const createdOn = planned < team.createdOn ? team.createdOn : planned;
    out.push({
      id: "",
      name,
      team: team.id,
      category,
      description: describe(name, category),
      start,
      due,
      finished: null,
      createdOn,
      createdBy: staff.managerOn(team.id, createdOn),
      priority: (["low", "medium", "high"] as Priority[])[Math.min(2, Math.floor(unit(`proj-pri:${word}`) * 3))],
      attachments: Math.floor(unit(`proj-files:${word}`) * 4),
    });
    start = addDays(due, 1 + Math.floor(unit(`proj-gap:${word}`) * 6));
  }
  return out;
}

// ── Tasks ────────────────────────────────────────────────────────────────────

export type StaffTask = {
  id: string;
  name: string;
  category: string;
  description: string;
  project: string;
  team: string;
  /** The person whose tracked time it is, and everyone it's assigned to (them first). */
  owner: string;
  assignees: string[];
  priority: Priority;
  createdOn: DayKey;
  createdBy: string;
  /** The day work started and finished (null: not started / not finished). */
  started: DayKey | null;
  finished: DayKey | null;
  due: DayKey;
  /** Hours of tracked time it takes, and its place in its owner's run of tasks (minutes since they joined). */
  effort: number;
  from: number;
  attachments: number;
};

export type DayBlock = { task: string; from: number; to: number; minutes: number };

/** A person's days as positions in their tracked time: each working day's first minute counted from the day
 *  they joined. */
type Track = { days: DayKey[]; starts: number[]; total: number };

function trackOf(m: StaffMember, until: DayKey, w: World): Track {
  const days: DayKey[] = [];
  const starts: number[] = [];
  let total = 0;
  const end = m.left && m.left < until ? m.left : until;
  for (let d = m.joined; d <= end; d = addDays(d, 1)) {
    const plan = dayPlanOf(m.id, d, w);
    if (!plan || plan.kind === "leave") continue;
    days.push(d);
    starts.push(total);
    total += WORKED_MINUTES[plan.kind];
  }
  return { days, starts, total };
}

/** The day holding a position in someone's tracked time. */
function dayAt(t: Track, pos: number): DayKey | null {
  if (!t.days.length || pos < 0) return null;
  let lo = 0;
  let hi = t.days.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (t.starts[mid] <= pos) lo = mid;
    else hi = mid - 1;
  }
  return t.days[lo];
}

/** Working days from a day: n of them later. */
function workdaysAfter(day: DayKey, n: number): DayKey {
  let d = day;
  let left = n;
  while (left > 0) {
    d = addDays(d, 1);
    const w = dateOf(d).getDay();
    if (w !== 5 && w !== 6) left -= 1;
  }
  return d;
}

export type WorkBook = {
  today: DayKey;
  /** Payroll's world the people come from. */
  world: World;
  staff: StaffWorld;
  teams: SampleTeam[];
  members: StaffMember[];
  projects: StaffProject[];
  tasks: StaffTask[];
  byId: Map<string, StaffTask>;
  projectById: Map<string, StaffProject>;
  tasksOfProject: Map<string, StaffTask[]>;
  /** Each person's tasks in order, and their tracked days (for time sheets). */
  chainOf: Map<string, StaffTask[]>;
  trackOf: Map<string, Track>;
};

function buildBook(today: DayKey, w: World): WorkBook {
  const staff = staffOn(today, w);
  const members = staff.members;
  const teams = staff.teams;
  const teamProjects = new Map(teams.map((t) => [t.id, teamProjectsOf(t, staff, today)]));
  const projectOn = (team: string, day: DayKey) => {
    const list = teamProjects.get(team) ?? [];
    return list.find((p) => p.start <= day && day <= addDays(p.due, 7)) ?? list.filter((p) => p.start <= day).pop() ?? list[0];
  };

  const drafts: StaffTask[] = [];
  const tracks = new Map<string, Track>();
  const chains = new Map<string, StaffTask[]>();
  for (const m of members) {
    if (!m.team || m.joined > today) continue;
    const t = trackOf(m, today, w);
    tracks.set(m.id, t);
    const kind = workKindOf(m);
    const kit = kitOf(kind);
    const chain: StaffTask[] = [];
    // Tasks until the one that runs past today's last minute, then the next one waiting.
    const stillHere = !m.left || m.left >= today;
    let pos = 0;
    let before = m.joined;
    for (let k = 0; ; k += 1) {
      const word = `${m.id}:${k}`;
      // Most tasks take half a day to four days, in quarter hours; one in twenty is a big one of a week or more
      // (the longer, the rarer: up to about six weeks).
      const big = unit(`big:${word}`) < 0.05;
      let effort = big
        ? Math.min(14400, 2400 + Math.floor((-Math.log(1 - unit(`effort:${word}`) * 0.9999) * 1500) / 15) * 15)
        : 240 + Math.floor(unit(`effort:${word}`) * 113) * 15;
      const startDay = dayAt(t, pos);
      const waiting = pos >= t.total;
      if (waiting && !stillHere) break;
      // Someone who left finished what they were on, in the time they had.
      if (!stillHere && pos + effort > t.total) effort = t.total - pos;
      const done = pos + effort <= t.total;
      const day = waiting ? addDays(today, 1) : (startDay as DayKey);
      // The team they were in when it started (their team now for the one waiting).
      const team = (waiting ? null : staff.teamOn(m.id, day)) ?? m.team;
      const project = projectOn(team, day);
      if (!project) break;
      const endDay = done ? dayAt(t, pos + effort - 1) : null;
      const plannedDays = Math.max(1, Math.ceil((effort / WORKED_MINUTES.full) * (0.85 + 0.7 * unit(`slack:${word}`))));
      // Made when the task before it was started; the first on their first day.
      const createdOn = before;
      // Before their team had someone to run it, they made their own.
      const lead = staff.managerOn(team, createdOn);
      const manager = (staff.byId.get(lead)?.joined ?? "9999") <= createdOn ? lead : m.id;
      const reviewed = manager !== m.id && unit(`review:${word}`) < 0.22;
      chain.push({
        id: `IDZSP-${Number(m.id.slice(4))}${String(k + 1).padStart(3, "0")}`,
        name: pick(kit.tasks, `task-name:${word}`),
        category: pick(kit.taskCategory, `task-cat:${word}`),
        description: "",
        project: `${project.team}#${project.start}`,
        team,
        owner: m.id,
        assignees: reviewed ? [m.id, manager] : [m.id],
        priority: unit(`task-pri:${word}`) < 0.3 ? "high" : unit(`task-pri:${word}`) < 0.75 ? "medium" : "low",
        createdOn,
        createdBy: manager,
        started: waiting ? null : day,
        finished: endDay,
        due: workdaysAfter(day, plannedDays),
        effort,
        from: pos,
        attachments: unit(`task-files:${word}`) < 0.3 ? 1 + Math.floor(unit(`task-files-n:${word}`) * 3) : 0,
      });
      if (waiting) break;
      before = day;
      pos += effort;
    }
    chains.set(m.id, chain);
    drafts.push(...chain);
  }

  // A project's number is its team's place and its own place in the team's run.
  teams.forEach((t, n) => (teamProjects.get(t.id) ?? []).forEach((p, i) => (p.id = `PRJ-${String(n + 1).padStart(2, "0")}${String(i + 1).padStart(2, "0")}`)));
  const projects = [...teamProjects.values()].flat().sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.team < b.team ? -1 : 1));
  const projectKey = new Map(projects.map((p) => [`${p.team}#${p.start}`, p.id]));
  drafts.sort((a, b) => (a.createdOn < b.createdOn ? -1 : a.createdOn > b.createdOn ? 1 : a.owner < b.owner ? -1 : a.owner > b.owner ? 1 : a.from - b.from));
  const projectById = new Map(projects.map((p) => [p.id, p]));
  drafts.forEach((t) => {
    t.project = projectKey.get(t.project) ?? t.project;
    t.description = `${t.name} for ${projectById.get(t.project)?.name ?? "the project"}.`;
  });
  const byId = new Map(drafts.map((t) => [t.id, t]));

  // A project has finished when its last task was done and the next project has started.
  const tasksOfProject = new Map<string, StaffTask[]>();
  for (const t of drafts) {
    const list = tasksOfProject.get(t.project) ?? [];
    list.push(t);
    tasksOfProject.set(t.project, list);
  }
  for (const p of projects) {
    const list = tasksOfProject.get(p.id) ?? [];
    const nextStarted = projects.some((q) => q.team === p.team && q.start > p.start && q.start <= today);
    if (!nextStarted || !list.length) continue;
    if (list.every((t) => t.finished)) p.finished = list.map((t) => t.finished as DayKey).reduce((a, b) => (a > b ? a : b));
  }
  return { today, world: w, staff, teams, members, projects, tasks: drafts, byId, projectById, tasksOfProject, chainOf: chains, trackOf: tracks };
}

const books = new WeakMap<World, WorkBook>();
/** Everyone's projects and tasks as of today (made once per day and world: a few thousand tasks). */
export function workBookOf(today: DayKey, w: World = BASE_WORLD): WorkBook {
  const hit = books.get(w);
  if (hit && hit.today === today) return hit;
  const book = buildBook(today, w);
  books.set(w, book);
  return book;
}

// ── Status, time worked, time sheets ─────────────────────────────────────────

/** A task's status on a day (today's: finished today is In Review). */
export function taskStatusOf(t: StaffTask, today: DayKey): TaskStatus {
  if (!t.started || t.started > today) return "todo";
  if (!t.finished || t.finished > today) return "progress";
  return t.finished === today ? "review" : "done";
}

/** A project's status on a day. */
export function projectStatusOf(p: StaffProject, today: DayKey): ProjectStatus {
  if (p.start > today) return "open";
  return p.finished && p.finished <= today ? "done" : "progress";
}

/** The position just after someone's last tracked minute on or before a day. */
function positionAfter(track: Track, upTo: DayKey): number {
  let lo = 0;
  let hi = track.days.length - 1;
  let at = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (track.days[mid] <= upTo) {
      at = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (at < 0) return 0;
  return at + 1 < track.days.length ? track.starts[at + 1] : track.total;
}

/** Minutes of tracked time a task had by the end of a day (its whole effort once finished). */
export function workedOf(b: WorkBook, t: StaffTask, upTo: DayKey = b.today): number {
  const track = b.trackOf.get(t.owner);
  if (!track || !t.started || t.started > upTo) return 0;
  if (t.finished && t.finished <= upTo) return t.effort;
  return Math.max(0, Math.min(t.effort, positionAfter(track, upTo) - t.from));
}

/** One person's day as task blocks on the clock: their tasks in order over the day's tracked minutes, the
 *  break left out. */
export function timeSheetOf(b: WorkBook, d: WorkDay): DayBlock[] {
  const track = b.trackOf.get(d.id);
  const chain = b.chainOf.get(d.id);
  if (!track || !chain) return [];
  const i = track.days.indexOf(d.day);
  if (i < 0) return [];
  const startPos = track.starts[i];
  const endPos = startPos + d.worked;
  const out: DayBlock[] = [];
  // Clock minutes for a position in the day (skipping the break).
  const clockAt = (offset: number) => {
    const at = d.clockIn + offset;
    return d.breakFrom !== null && at >= d.breakFrom ? at + ((d.breakTo as number) - d.breakFrom) : at;
  };
  for (const t of chain) {
    if (!t.started) continue;
    const a = Math.max(t.from, startPos);
    const z = Math.min(t.from + t.effort, endPos);
    if (z <= a) continue;
    const o1 = a - startPos;
    const o2 = z - startPos;
    // A block that crosses the break is shown as two.
    if (d.breakFrom !== null && clockAt(o1) < d.breakFrom && d.clockIn + o2 > d.breakFrom) {
      const cut = d.breakFrom - d.clockIn;
      out.push({ task: t.id, from: clockAt(o1), to: d.breakFrom, minutes: cut - o1 });
      out.push({ task: t.id, from: d.breakTo as number, to: clockAt(o2), minutes: o2 - cut });
    } else out.push({ task: t.id, from: clockAt(o1), to: clockAt(o2), minutes: o2 - o1 });
  }
  return out;
}

/** The task someone was on at a clock minute of a day (for a screenshot). */
export function taskAtOf(blocks: DayBlock[], minute: number): string | null {
  return blocks.find((x) => minute >= x.from && minute < x.to)?.task ?? blocks.filter((x) => x.from <= minute).pop()?.task ?? blocks[0]?.task ?? null;
}

/** Each day someone worked on a task, for how long and between which clock minutes (the task's Work log).
 *  `now` (minutes after midnight) cuts today's work at that minute. */
export function workLogOf(b: WorkBook, t: StaffTask, upTo: DayKey = b.today, now?: number): { day: DayKey; minutes: number; from: number; to: number }[] {
  if (!t.started) return [];
  const out: { day: DayKey; minutes: number; from: number; to: number }[] = [];
  const end = t.finished && t.finished < upTo ? t.finished : upTo;
  for (let d = t.started; d <= end; d = addDays(d, 1)) {
    const w = workDayOf(t.owner, d, b.world);
    if (!w) continue;
    const cut = d === b.today && now !== undefined ? now : Infinity;
    const blocks = timeSheetOf(b, w)
      .filter((x) => x.task === t.id && x.from < cut)
      .map((x) => (x.to > cut ? { ...x, to: cut, minutes: cut - x.from } : x));
    const minutes = blocks.reduce((a, x) => a + x.minutes, 0);
    if (minutes > 0) out.push({ day: d, minutes, from: blocks[0].from, to: blocks[blocks.length - 1].to });
  }
  return out;
}

/** Tasks of a project, of a person, of a team. */
export const projectTasksOf = (b: WorkBook, id: string) => b.tasksOfProject.get(id) ?? [];
export const memberTasksOf = (b: WorkBook, id: string) => b.tasks.filter((t) => t.assignees.includes(id));
export const teamProjectsListOf = (b: WorkBook, team: string) => b.projects.filter((p) => p.team === team);

/** A project's tracked time by the end of a day. */
export const projectWorkedOf = (b: WorkBook, p: StaffProject, upTo: DayKey = b.today) =>
  projectTasksOf(b, p.id).reduce((a, t) => a + workedOf(b, t, upTo), 0);

// ── Comments and history (samples) ───────────────────────────────────────────

export type TaskNote = { kind: "comment" | "work" | "history"; at: DayKey; minute: number; by: string; words: string; minutes?: number };

const COMMENTS = [
  "Looks good. Can you check it on the dev board before we close it?",
  "I left two notes on the file. Nothing big.",
  "This one blocks the next task, so let's finish it first.",
  "Done from my side. Please review when you have a moment.",
  "Can we keep the old version until the creator replies?",
  "I moved the due date by a day; the parts arrived late.",
];

/** A task's activity: who made it, status changes, the work log and a few comments (samples). Each moment
 *  sits where the work puts it (the log at the end of that day's work on it, In Progress at its first minute,
 *  In Review at its last); `now` (minutes after midnight) leaves out what today hasn't reached yet. */
export function notesOf(b: WorkBook, t: StaffTask, now?: number): TaskNote[] {
  const log = workLogOf(b, t, b.today, now);
  const first = log[0];
  const last = log[log.length - 1];
  const out: TaskNote[] = [{ kind: "history", at: t.createdOn, minute: 9 * 60 + 30, by: t.createdBy, words: "created this task" }];
  if (t.started && t.started <= b.today)
    out.push({ kind: "history", at: t.started, minute: first && first.day === t.started ? first.from : 9 * 60 + 40, by: t.owner, words: "changed the status to In Progress" });
  for (const w of log) out.push({ kind: "work", at: w.day, minute: w.to, by: t.owner, words: "logged work", minutes: w.minutes });
  const n = Math.floor(unit(`comments:${t.id}`) * 3);
  const people = b.members.filter((m) => m.team === t.team && m.id !== t.owner);
  for (let i = 0; i < n && t.started; i += 1) {
    const at = addDays(t.started, i);
    if (at > b.today) break;
    out.push({ kind: "comment", at, minute: 11 * 60 + i * 97, by: (people[Math.floor(unit(`cby:${t.id}:${i}`) * people.length)] ?? { id: t.createdBy }).id, words: pick(COMMENTS, `c:${t.id}:${i}`) });
  }
  const status = taskStatusOf(t, b.today);
  if ((status === "review" || status === "done") && t.finished)
    out.push({ kind: "history", at: t.finished, minute: last && last.day === t.finished ? last.to : 17 * 60 + 50, by: t.owner, words: "changed the status to In Review" });
  if (status === "done" && t.finished)
    out.push({ kind: "history", at: addDays(t.finished, 1), minute: 10 * 60, by: t.assignees[1] ?? t.createdBy, words: "changed the status to Completed" });
  const shown = now === undefined ? out : out.filter((x) => x.at !== b.today || x.minute <= now);
  return shown.sort((a, b2) => (a.at < b2.at ? 1 : a.at > b2.at ? -1 : b2.minute - a.minute));
}

// ── Months, for the Analytics page ───────────────────────────────────────────

/** A task as Tasks shows it: a sample with the admin's changes on it, or one made there. */
export type LiveTask = {
  id: string;
  name: string;
  assignees: string[];
  /** Whose work it counts as: its owner, or the first person the admin assigned it to. */
  owner: string | null;
  status: TaskStatus;
  createdOn: DayKey;
  due: DayKey | null;
  /** The status the admin gave it and the day it counts from (null: it follows the work). */
  set: { status: TaskStatus; from: DayKey } | null;
  sample: StaffTask | null;
};

const liveTasks = new WeakMap<WorkBook, { edits: WorkStore["tasks"] | null; list: LiveTask[] }>();
/** Every task with the admin's changes (Tasks' record): the Dashboard, Analytics and the profiles count
 *  these, so they agree with Tasks. */
export function tasksIn(b: WorkBook, work: WorkStore | null = null): LiveTask[] {
  const record = work?.tasks ?? null;
  const hit = liveTasks.get(b);
  if (hit && hit.edits === record) return hit.list;
  const list: LiveTask[] = b.tasks.map((t) => {
    const e = record?.edits[t.id];
    return {
      id: t.id,
      name: e?.name ?? t.name,
      assignees: e?.assignees ?? t.assignees,
      owner: e?.assignees ? (e.assignees[0] ?? null) : t.owner,
      status: e?.status ?? taskStatusOf(t, b.today),
      createdOn: t.createdOn,
      due: e?.due !== undefined ? e.due : t.due,
      set: e?.status ? { status: e.status, from: e.statusOn ?? b.today } : null,
      sample: t,
    };
  });
  for (const t of record?.added ?? [])
    list.push({
      id: t.id,
      name: t.name,
      assignees: t.assignees,
      owner: t.assignees[0] ?? null,
      status: t.status,
      createdOn: t.createdOn,
      due: t.due,
      set: { status: t.status, from: t.statusOn ?? t.createdOn },
      sample: null,
    });
  liveTasks.set(b, { edits: record, list });
  return list;
}

/** Where a task stood at the end of a day, and the day it was done. A sample finished today is still In
 *  Review (as on Tasks): it is done from tomorrow; one the admin marked Completed is done that day. */
function stoodOn(t: LiveTask, day: DayKey, today: DayKey): { status: TaskStatus; doneOn: DayKey | null } {
  if (t.set && t.set.from <= day) return { status: t.set.status, doneOn: t.set.status === "done" ? t.set.from : null };
  const s = t.sample;
  if (!s) return { status: "todo", doneOn: null };
  if (s.finished && s.finished <= day) return s.finished < today ? { status: "done", doneOn: s.finished } : { status: "review", doneOn: null };
  return { status: s.started && s.started <= day ? "progress" : "todo", doneOn: null };
}

/** Tasks made and finished between two days. */
export function taskCountsOf(b: WorkBook, from: DayKey, to: DayKey, work: WorkStore | null = null): { created: number; completed: number } {
  const end = to < b.today ? to : b.today;
  let created = 0;
  let completed = 0;
  for (const t of tasksIn(b, work)) {
    if (t.createdOn >= from && t.createdOn <= end) created += 1;
    const { doneOn } = stoodOn(t, end, b.today);
    if (doneOn && doneOn >= from) completed += 1;
  }
  return { created, completed };
}

export const monthsBack = (m: MonthKey, n: number) => shiftMonthKey(m, -n);
export { monthKeyOf, monthStartOf, workAreaOf };

// ── The Dashboard's task cards ───────────────────────────────────────────────

/** Tasks by where they stood at the end of a span (today at the latest): finished in it, in progress or in
 *  review, past their due date, and waiting to start — Technician Activity counts the technicians' tasks,
 *  Task Completion Rate everyone's. */
export function taskStatesOf(b: WorkBook, from: DayKey, to: DayKey, technicians: boolean, work: WorkStore | null = null): { done: number; progress: number; overdue: number; waiting: number } {
  const end = to < b.today ? to : b.today;
  const tech = technicians ? new Set(b.members.filter((m) => m.roleType === "technician" || m.roleType === "super-technician").map((m) => m.id)) : null;
  const out = { done: 0, progress: 0, overdue: 0, waiting: 0 };
  for (const t of tasksIn(b, work)) {
    if (tech && !(t.owner && tech.has(t.owner))) continue;
    if (t.createdOn > end) continue;
    const { status, doneOn } = stoodOn(t, end, b.today);
    if (status === "done") {
      if (doneOn && doneOn >= from) out.done += 1;
    } else if (status === "todo") out.waiting += 1;
    else if (status === "progress" && t.due && t.due < end) out.overdue += 1;
    else out.progress += 1;
  }
  return out;
}
