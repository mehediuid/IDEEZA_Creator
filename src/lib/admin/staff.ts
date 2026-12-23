// Members Manage: IDEEZA's own staff as the Members, Teams and tracking pages show them (Figma Super Admin
// V2 › Members Manage).
//
// Prototype only. The people are Finance › Payroll's: the same 326 sample employees (300 working today, 26
// who left), with the designation, department and joining day Payroll gives them. On top of that this file
// gives each person what Members Manage needs and Payroll doesn't have:
//  - a role type, from their salary group: a department head is an Admin, the Super Technicians and
//    Technicians are themselves, everyone else is an Employee;
//  - for Technicians and Super Technicians, the work they do: PCB, Code and/or 3D Module (the Figma's
//    departments for them; Payroll files them all under Technical Support);
//  - a work e-mail, an office and a team.
// Teams: each Super Technician leads a team of Technicians who do the same work, and each department's head
// leads the department's other staff (Technical Support's head leads the Super Technicians' teams, so has
// none of their own). Teams grow with the staff, day by day, and nobody moves without a reason: a new
// Technician joins the smallest team of their craft; someone promoted to Super Technician takes a team that
// has lost its lead, or starts a new one; a team whose lead leaves or steps down stays, run by the
// department's head until the next Super Technician takes it. So one hire, promotion or removal changes only
// the teams it touches, and a day's teams never change afterwards.
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { LAUNCH, unit } from "./dashboard-data";
import {
  ADMIN,
  BASE_WORLD,
  changesOfEmployee,
  employeeOf,
  FREELANCE,
  MOVES_DESIGNATION,
  SUPER_ADMIN,
  SUPER_TECHNICIAN,
  SUPER_TECHNICIAN_ROLE,
  TECHNICIAN,
  monthKeyOf,
  monthStartOf,
  payOf,
  roleIn,
  type World,
} from "./payroll";

// ── Role types ───────────────────────────────────────────────────────────────

export type RoleType = "admin" | "super-technician" | "technician" | "employee";
export const ROLE_TYPES: readonly RoleType[] = ["admin", "super-technician", "technician", "employee"];
export const ROLE_TYPE_WORD: Record<RoleType, string> = {
  admin: "Admin",
  "super-technician": "Super Technician",
  technician: "Technician",
  employee: "Employee",
};
export const isRoleType = (s: unknown): s is RoleType => typeof s === "string" && (ROLE_TYPES as readonly string[]).includes(s);

/** A salary group's role type: heads (Super Admin group) are Admins, the two technician groups are
 *  themselves, the Admin and Freelance groups are Employees. */
export function roleTypeOfGroup(group: string): RoleType {
  if (group === SUPER_ADMIN) return "admin";
  if (group === SUPER_TECHNICIAN) return "super-technician";
  if (group === TECHNICIAN) return "technician";
  if (group === ADMIN || group === FREELANCE) return "employee";
  return "employee";
}

// ── Work areas (the Figma's departments) ──────────────────────────────────────

/** What a Technician or Super Technician works on. */
export type Craft = "pcb" | "code" | "3d";
export const CRAFTS: readonly Craft[] = ["pcb", "code", "3d"];
export const CRAFT_WORD: Record<Craft, string> = { pcb: "PCB", code: "Code", "3d": "3D Module" };

/** The Department filter's groups, as the Figma groups them (a heading per kind of work). */
export const DEPARTMENT_GROUPS: readonly { heading: string; options: readonly string[] }[] = [
  { heading: "Admin", options: ["Administration", "Legal & Finance", "Operations", "Research", "Technical Support"] },
  { heading: "Super Technician/Technician", options: ["PCB", "Code", "3D Module"] },
  { heading: "Employee", options: ["UX Design", "Frontend Development", "Backend Development", "Engineering"] },
];
export const DEPARTMENT_OPTIONS: readonly string[] = DEPARTMENT_GROUPS.flatMap((g) => g.options);

/** Offices, by how many work in each. */
const OFFICES: readonly [string, number][] = [
  ["Dhaka Office", 0.72],
  ["Chattogram Office", 0.16],
  ["Remote", 1.01],
];

// ── Teams ────────────────────────────────────────────────────────────────────

export type TeamKind = "craft" | "department";

export type SampleTeam = {
  id: string;
  name: string;
  kind: TeamKind;
  /** A craft team's work, or a department team's department. */
  craft: Craft | null;
  department: string;
  /** Who leads it, or the head who runs it until someone does. */
  manager: string;
  /** The day it was made (never before launch). */
  createdOn: DayKey;
};

/** A department's team name. */
const DEPARTMENT_TEAM: Readonly<Record<string, string>> = {
  "UX Design": "Design Team",
  "Frontend Development": "Frontend Team",
  "Backend Development": "Backend Team",
  Engineering: "Engineering Team",
  Research: "Research Team",
  Operations: "Operations Team",
  Administration: "Admin Team",
  "Legal & Finance": "Finance & Legal Team",
};

// ── People ───────────────────────────────────────────────────────────────────

export type StaffMember = {
  id: string;
  name: string;
  email: string;
  roleType: RoleType;
  designation: string;
  /** Payroll's department. */
  department: string;
  /** What a Technician or Super Technician works on (empty for everyone else). */
  crafts: Craft[];
  office: string;
  joined: DayKey;
  left: DayKey | null;
  team: string | null;
};

const slugOf = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z ]/g, "")
    .trim()
    .replace(/\s+/g, ".");

export const emailOf = (name: string) => `${slugOf(name)}@ideeza.com`;

function officeOf(id: string): string {
  const u = unit(`office:${id}`);
  return (OFFICES.find(([, edge]) => u < edge) ?? OFFICES[0])[0];
}

/** A technician's crafts: one for most, two for some; a Super Technician covers two or all three. */
function craftsOf(id: string, roleType: RoleType): Craft[] {
  if (roleType !== "technician" && roleType !== "super-technician") return [];
  const first = CRAFTS[Math.floor(unit(`craft:${id}`) * 3)];
  const rest = CRAFTS.filter((c) => c !== first);
  const more = roleType === "super-technician" ? (unit(`craft-3:${id}`) < 0.35 ? 2 : 1) : unit(`craft-2:${id}`) < 0.18 ? 1 : 0;
  const extra = unit(`craft-x:${id}`) < 0.5 ? rest : [...rest].reverse();
  return [first, ...extra.slice(0, more)];
}

/** Everyone as Members Manage shows them on a day: their designation that month, and their team. */
export type StaffWorld = {
  members: StaffMember[];
  teams: SampleTeam[];
  byId: Map<string, StaffMember>;
  /** Payroll's world these people come from (their working days are read from it). */
  world: World;
  /** The team someone was in on a day, and who led a team on a day. */
  teamOn: (id: string, day: DayKey) => string | null;
  managerOn: (team: string, day: DayKey) => string;
};

/** Someone's place from a day on: their role type and department. */
type Place = { from: DayKey; roleType: RoleType; department: string };
type Dated<T> = { from: DayKey; value: T };
type TeamLife = { team: Omit<SampleTeam, "manager">; order: number; managers: Dated<string>[] };
type Teams = { lives: TeamLife[]; teamOf: Map<string, Dated<string | null>[]>; craftsOf: Map<string, Dated<Craft[]>[]> };

const at = <T>(list: readonly Dated<T>[] | undefined, day: DayKey): T | undefined => {
  let out: T | undefined;
  for (const x of list ?? []) {
    if (x.from > day) break;
    out = x.value;
  }
  return out;
};

const editedCraftsOf = (w: World, id: string): Craft[] => (w.people?.get(id)?.crafts ?? []).filter((c): c is Craft => (CRAFTS as readonly string[]).includes(c));

const teamsCache = new WeakMap<World, Teams>();
/** Every team from its first day, worked out by going through the staff's joinings, moves and leavings in
 *  the order they happened. */
function teamsOf(w: World): Teams {
  const hit = teamsCache.get(w);
  if (hit) return hit;
  const placeOf = (designation: string): Omit<Place, "from"> => {
    const role = roleIn(w, designation);
    return { roleType: roleTypeOfGroup(role?.group ?? ADMIN), department: role?.department ?? "" };
  };
  type Event = { day: DayKey; id: string; place: Place | null };
  const events: Event[] = [];
  for (const e of w.employees) {
    const places: Place[] = [{ from: e.joined, ...placeOf(e.startRole) }];
    for (const c of changesOfEmployee(w, e.id)) {
      if (!c.applyDesignation || !c.to || !MOVES_DESIGNATION.has(c.type)) continue;
      // A designation counts from the start of its month, as on the payslip.
      const from = monthStartOf(monthKeyOf(c.date));
      const day = from > e.joined ? from : e.joined;
      if (e.left && day > e.left) break;
      const next = { from: day, ...placeOf(c.to) };
      const last = places[places.length - 1];
      if (last.from === day) places[places.length - 1] = next;
      else if (last.roleType !== next.roleType || last.department !== next.department) places.push(next);
    }
    for (const place of places) events.push({ day: place.from, id: e.id, place });
    if (e.left) events.push({ day: addDays(e.left, 1), id: e.id, place: null });
  }
  // On one day: leavings first, then heads, Super Technicians, and everyone else, in the order they were hired.
  const rank = (x: Event) => (!x.place ? 0 : x.place.roleType === "admin" ? 1 : x.place.roleType === "super-technician" ? 2 : 3);
  events.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : rank(a) - rank(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));

  const now = new Map<string, Place>();
  const joined = new Map(w.employees.map((e) => [e.id, e.joined]));
  const teamOf = new Map<string, Dated<string | null>[]>();
  const crafts = new Map<string, Dated<Craft[]>[]>();
  const setCrafts = (id: string, day: DayKey, value: Craft[]) => crafts.set(id, [...(crafts.get(id) ?? []).filter((x) => x.from < day), { from: day, value }]);
  const lives: TeamLife[] = [];
  const lead = new Map<string, string>();
  const size = new Map<string, number>();
  const perCraft: Record<Craft, number> = { pcb: 0, code: 0, "3d": 0 };
  let made = 0;

  const move = (id: string, team: string | null, day: DayKey) => {
    const list = teamOf.get(id) ?? [];
    const was = at(list, day) ?? null;
    if (was === team && list.length) return;
    if (was) size.set(was, (size.get(was) ?? 1) - 1);
    if (team) size.set(team, (size.get(team) ?? 0) + 1);
    if (list.length && list[list.length - 1].from === day) list[list.length - 1] = { from: day, value: team };
    else list.push({ from: day, value: team });
    teamOf.set(id, list);
  };
  const start = (team: Omit<SampleTeam, "manager" | "createdOn">, day: DayKey) => {
    lives.push({ team: { ...team, createdOn: day < LAUNCH ? LAUNCH : day }, order: lives.length, managers: [] });
    return team.id;
  };
  const teamId = (department: string) => `team-${department.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  /** The work picked for someone when they were hired on Members (an edit of a sample's work later on is
   *  shown, but doesn't move them to another team). */
  const chosenFor = (id: string): Craft[] => (employeeOf(id) ? [] : editedCraftsOf(w, id));
  const craftsFor = (id: string, roleType: RoleType): Craft[] => (chosenFor(id).length ? chosenFor(id) : craftsOf(id, roleType));
  const longest = (ids: string[]) => ids.sort((a, b) => ((joined.get(a) ?? "") < (joined.get(b) ?? "") ? -1 : (joined.get(a) ?? "") > (joined.get(b) ?? "") ? 1 : a < b ? -1 : 1))[0];
  const headOf = (department: string) => longest([...now].filter(([, p]) => p.roleType === "admin" && p.department === department).map(([id]) => id));

  for (let i = 0; i < events.length; ) {
    const day = events[i].day;
    for (; i < events.length && events[i].day === day; i += 1) {
      const { id, place } = events[i];
      for (const [team, who] of lead) if (who === id && place?.roleType !== "super-technician" && team.match(/^team-(pcb|code|3d)-\d+$/)) lead.delete(team);
      if (!place) {
        now.delete(id);
        move(id, null, day);
        continue;
      }
      now.set(id, place);
      if (place.roleType === "super-technician") {
        const own = craftsFor(id, place.roleType);
        const open = lives.filter((x) => x.team.kind === "craft" && !lead.has(x.team.id));
        const free = open.find((x) => x.team.craft === own[0]) ?? (chosenFor(id).length ? undefined : (open.find((x) => own.includes(x.team.craft as Craft)) ?? open[0]));
        let team = free?.team.id;
        let craft = free?.team.craft as Craft | undefined;
        if (!team || !craft) {
          // Teams go round the three crafts, so each has its share of them.
          craft = chosenFor(id).length ? own[0] : CRAFTS[made % CRAFTS.length];
          if (!chosenFor(id).length) made += 1;
          perCraft[craft] += 1;
          team = start({ id: `team-${craft}-${perCraft[craft]}`, name: `${CRAFT_WORD[craft]} Team ${perCraft[craft]}`, kind: "craft", craft, department: "Technical Support" }, day);
        }
        lead.set(team, id);
        // The lead's own crafts start with their team's.
        setCrafts(id, day, [craft, ...own.filter((c) => c !== craft)].slice(0, Math.max(1, own.length)));
        move(id, team, day);
      } else if (place.roleType === "technician") {
        const own = craftsFor(id, place.roleType);
        setCrafts(id, day, own);
        const mine = lives.filter((x) => x.team.craft === own[0]);
        const least = mine.reduce<TeamLife | null>((a, x) => (!a || (size.get(x.team.id) ?? 0) < (size.get(a.team.id) ?? 0) ? x : a), null);
        move(id, least?.team.id ?? null, day);
      } else {
        const name = DEPARTMENT_TEAM[place.department];
        if (name && !lives.some((x) => x.team.id === teamId(place.department))) start({ id: teamId(place.department), name, kind: "department", craft: null, department: place.department }, day);
        move(id, name ? teamId(place.department) : null, day);
      }
    }
    // A technician hired before their craft had a team joins its first one.
    for (const [id, p] of now)
      if (p.roleType === "technician" && !at(teamOf.get(id), day)) {
        const first = lives.find((x) => x.team.craft === at(crafts.get(id), day)?.[0]);
        if (first) move(id, first.team.id, day);
      }
    // Who runs each team from this day: its lead, or the head over it until it has one.
    const support = headOf("Technical Support");
    const anyHead = headOf("Administration") ?? longest([...now].filter(([, p]) => p.roleType === "admin").map(([id]) => id));
    for (const x of lives) {
      const own = x.team.kind === "craft" ? (lead.get(x.team.id) ?? support) : headOf(x.team.department);
      const was = x.managers[x.managers.length - 1]?.value;
      const who = own ?? anyHead ?? longest([...now.keys()]) ?? was ?? "";
      if (who !== was) x.managers.push({ from: day, value: who });
    }
  }
  const out = { lives, teamOf, craftsOf: crafts };
  teamsCache.set(w, out);
  return out;
}

function buildStaff(day: DayKey, w: World): StaffWorld {
  const m = monthKeyOf(day);
  const t = teamsOf(w);
  const people: StaffMember[] = w.employees.map((e) => {
    const pay = payOf(e, m, w);
    const role = roleIn(w, pay.role);
    const roleType = roleTypeOfGroup(role?.group ?? pay.group);
    const facts = w.people?.get(e.id);
    const edited = editedCraftsOf(w, e.id);
    const technical = roleType === "technician" || roleType === "super-technician";
    // Someone who left keeps the team they were in; someone still to join, the one they will start in.
    const last = e.left && e.left < day ? e.left : day < e.joined ? e.joined : day;
    return {
      id: e.id,
      name: e.name,
      email: facts?.email?.trim() || emailOf(facts?.was ?? e.name),
      roleType,
      designation: pay.role,
      department: role?.department ?? "",
      crafts: !technical ? [] : edited.length ? edited : (at(t.craftsOf.get(e.id), last) ?? craftsOf(e.id, roleType)),
      office: officeOf(e.id),
      joined: e.joined,
      left: e.left,
      team: at(t.teamOf.get(e.id), last) ?? null,
    };
  });
  const teams: SampleTeam[] = t.lives.filter((x) => x.team.createdOn <= day).map((x) => ({ ...x.team, manager: at(x.managers, day) ?? x.managers[0].value }));
  const lifeOf = new Map(t.lives.map((x) => [x.team.id, x]));
  return {
    members: people,
    teams,
    byId: new Map(people.map((p) => [p.id, p])),
    world: w,
    teamOn: (id, d) => at(t.teamOf.get(id), d) ?? null,
    managerOn: (team, d) => {
      const list = lifeOf.get(team)?.managers;
      return at(list, d) ?? list?.[0].value ?? "";
    },
  };
}

const staffCache = new WeakMap<World, Map<DayKey, StaffWorld>>();
/** The staff on a day (Payroll's designations as they stood that month): the samples', or with the admin's
 *  hires, removals, changes and edits when their world is given. */
export function staffOn(day: DayKey, w: World = BASE_WORLD): StaffWorld {
  let mine = staffCache.get(w);
  if (!mine) staffCache.set(w, (mine = new Map()));
  const hit = mine.get(day);
  if (hit) return hit;
  const out = buildStaff(day, w);
  mine.set(day, out);
  return out;
}

export const isSuper = (m: StaffMember) => m.roleType === "super-technician";
export const isTechnician = (m: StaffMember) => m.roleType === "technician" || m.roleType === "super-technician";
/** Where a person works, as the Members list shows it: a technician's crafts, else their department. */
export const workAreaOf = (m: Pick<StaffMember, "crafts" | "department">) => (m.crafts.length ? m.crafts.map((c) => CRAFT_WORD[c]).join(", ") : m.department);
export const worksOnDay = (m: Pick<StaffMember, "joined" | "left">, day: DayKey) => m.joined <= day && (!m.left || m.left >= day);
export { SUPER_TECHNICIAN_ROLE };
