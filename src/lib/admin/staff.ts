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
// none of their own). Relative imports only (node:test loads this).

import { type DayKey } from "../blog/date-range";
import { unit } from "./dashboard-data";
import {
  ADMIN,
  BASE_WORLD,
  FREELANCE,
  SUPER_ADMIN,
  SUPER_TECHNICIAN,
  SUPER_TECHNICIAN_ROLE,
  TECHNICIAN,
  monthKeyOf,
  payOf,
  roleIn,
  type Employee,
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
  manager: string;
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
export type StaffWorld = { members: StaffMember[]; teams: SampleTeam[]; byId: Map<string, StaffMember> };

function buildStaff(day: DayKey, w: World): StaffWorld {
  const m = monthKeyOf(day);
  const people = w.employees.map((e: Employee) => {
    const pay = payOf(e, m, w);
    const role = roleIn(w, pay.role);
    const roleType = roleTypeOfGroup(role?.group ?? pay.group);
    return {
      id: e.id,
      name: e.name,
      email: emailOf(e.name),
      roleType,
      designation: pay.role,
      department: role?.department ?? "",
      crafts: craftsOf(e.id, roleType),
      office: officeOf(e.id),
      joined: e.joined,
      left: e.left,
      team: null as string | null,
    };
  });

  // Teams: a team per Super Technician (their first craft), and one per department with a head.
  const teams: SampleTeam[] = [];
  const supers = people.filter((p) => p.roleType === "super-technician" && (!p.left || p.left >= day)).sort((a, b) => (a.joined < b.joined ? -1 : 1));
  const perCraft: Record<Craft, number> = { pcb: 0, code: 0, "3d": 0 };
  supers.forEach((s, i) => {
    // Teams go round the three crafts, so each has its share of teams; the lead's own crafts start with it.
    const craft = CRAFTS[i % CRAFTS.length];
    s.crafts = [craft, ...s.crafts.filter((c) => c !== craft)].slice(0, Math.max(1, s.crafts.length));
    perCraft[craft] += 1;
    teams.push({ id: `team-${craft}-${perCraft[craft]}`, name: `${CRAFT_WORD[craft]} Team ${perCraft[craft]}`, kind: "craft", craft, department: "Technical Support", manager: s.id });
    s.team = teams[teams.length - 1].id;
  });
  const heads = people.filter((p) => p.roleType === "admin");
  for (const [department, name] of Object.entries(DEPARTMENT_TEAM)) {
    const head = heads.find((h) => h.department === department && (!h.left || h.left >= day));
    if (!head) continue;
    const id = `team-${department.toLowerCase().replace(/[^a-z]+/g, "-")}`;
    teams.push({ id, name, kind: "department", craft: null, department, manager: head.id });
    head.team = id;
  }

  // Technicians join a team of their first craft, spread evenly in the order they joined; everyone else
  // joins their department's team.
  const craftTeams = (c: Craft) => teams.filter((t) => t.craft === c);
  const nextAt: Record<Craft, number> = { pcb: 0, code: 0, "3d": 0 };
  for (const p of [...people].sort((a, b) => (a.joined < b.joined ? -1 : a.joined > b.joined ? 1 : a.id < b.id ? -1 : 1))) {
    if (p.team) continue;
    if (p.roleType === "technician" || p.roleType === "super-technician") {
      const list = craftTeams(p.crafts[0]);
      if (!list.length) continue;
      p.team = list[nextAt[p.crafts[0]] % list.length].id;
      nextAt[p.crafts[0]] += 1;
    } else {
      p.team = teams.find((t) => t.kind === "department" && t.department === p.department)?.id ?? null;
    }
  }
  return { members: people, teams, byId: new Map(people.map((p) => [p.id, p])) };
}

const staffCache = new Map<string, StaffWorld>();
/** The staff as the samples have them on a day (Payroll's salaries as they stood). */
export function staffOn(day: DayKey, w: World = BASE_WORLD): StaffWorld {
  if (w !== BASE_WORLD) return buildStaff(day, w);
  const hit = staffCache.get(day);
  if (hit) return hit;
  const out = buildStaff(day, w);
  staffCache.set(day, out);
  return out;
}

export const isSuper = (m: StaffMember) => m.roleType === "super-technician";
export const isTechnician = (m: StaffMember) => m.roleType === "technician" || m.roleType === "super-technician";
/** Where a person works, as the Members list shows it: a technician's crafts, else their department. */
export const workAreaOf = (m: Pick<StaffMember, "crafts" | "department">) => (m.crafts.length ? m.crafts.map((c) => CRAFT_WORD[c]).join(", ") : m.department);
export const worksOnDay = (m: Pick<StaffMember, "joined" | "left">, day: DayKey) => m.joined <= day && (!m.left || m.left >= day);
export { SUPER_TECHNICIAN_ROLE };
