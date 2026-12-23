// Members Manage › Members: the list's rows, its filters and each row's ⋮ menu, the Add / Edit dialog's
// Salary Details card, and the permission ticks (Figma Super Admin V2 › Members Manage › Members
// 15554:127610, parts A, B and C).
//
// Prototype only. Built on lib/admin/staff.ts (the staff), staff-members.ts (new members and the admin's
// record) and payroll.ts (the salary groups). The rules this file adds, where the Figma draws nothing:
// - One list: the staff and the new members, newest joining first. A staff member is Active, or In Active
//   once they left IDEEZA or the admin deactivated them; a new member shows the stage they're at.
// - Each status has its own ⋮ menu, as the Figma draws them (Active, In Active, Expired, Pending Review),
//   and the same reading for the ones it doesn't draw (Invited, Onboarding, Approved n/N). Activate waits
//   for someone who left IDEEZA (only those the admin deactivated come back).
// - The Salary Details card (parts B 23/24): the Annual CTC is a year's cost to company. Basic Salary and
//   Bonus are typed; the group's allowances follow the basic; Special Allowance is what is left of a
//   twelfth of the CTC, so the month always adds up to it. Less than nothing left holds Next.
//   Payroll keeps a group, an Annual CTC and a bonus (the basic is what makes the CTC true), so on Payroll
//   the Special Allowance is paid inside the bonus line: the basic, every allowance and the net stay
//   exactly as the card shows them.
// Relative imports only (node:test loads this).

import type { DayKey } from "../blog/date-range";
import { componentCents, splitOf, type Component, type SalaryGroup } from "./payroll";
import { CRAFT_WORD, type Craft, type RoleType, type StaffMember } from "./staff";
import {
  ADDITIONAL_PERMISSIONS,
  LIST_STATUS_WORD,
  approvedWords,
  nameOf,
  permissionKey,
  type Candidate,
  type CandidateView,
  type EmployeeType,
  type ListStatus,
  type MemberEdit,
  type PaidType,
  type PermissionGroup,
  type Step,
} from "./staff-members";

// ── Rows ─────────────────────────────────────────────────────────────────────

export type MemberRow = {
  id: string;
  kind: "staff" | "new";
  name: string;
  email: string;
  designation: string;
  roleType: RoleType;
  /** The Department cell's words and the departments it stands for (the Department filter reads these). */
  department: string;
  departments: string[];
  joined: DayKey;
  status: ListStatus;
  /** The status chip's words ("Approved 2/4", "In Active"). */
  statusWord: string;
  /** A rejected paper waits to be sent again: the red dot on "Approved n/N". */
  waitingAgain: boolean;
  /** Why someone is In Active: they left IDEEZA on a day, or the admin deactivated them. */
  left: DayKey | null;
  deactivatedOn: DayKey | null;
};

const craftWords = (crafts: readonly Craft[]) => crafts.map((c) => CRAFT_WORD[c]);

/** A staff member as the list shows them, with the admin's edits (name, e-mail, a technician's crafts). */
export function staffRowOf(m: StaffMember, status: ListStatus, edit: MemberEdit | undefined, deactivatedOn: DayKey | null, today: DayKey): MemberRow {
  const crafts = edit?.crafts && edit.crafts.length ? edit.crafts : m.crafts;
  const departments = crafts.length ? craftWords(crafts) : m.department ? [m.department] : [];
  const left = m.left && m.left < today ? m.left : null;
  return {
    id: m.id,
    kind: "staff",
    name: edit?.name?.trim() || m.name,
    email: edit?.email?.trim() || m.email,
    designation: m.designation,
    roleType: m.roleType,
    department: departments.join(", "),
    departments,
    joined: m.joined,
    status,
    statusWord: LIST_STATUS_WORD[status],
    waitingAgain: false,
    left,
    deactivatedOn: status === "inactive" && !left ? deactivatedOn : null,
  };
}

/** A new member's list status from where they stand. */
export function candidateStatusOf(v: Pick<CandidateView, "stage">): ListStatus {
  return v.stage === "invited"
    ? "invited"
    : v.stage === "onboarding"
      ? "onboarding"
      : v.stage === "review"
        ? "review"
        : v.stage === "approving"
          ? "approving"
          : v.stage === "active"
            ? "active"
            : "expired";
}

export function candidateRowOf(c: Candidate, v: CandidateView): MemberRow {
  const status = candidateStatusOf(v);
  return {
    id: c.id,
    kind: "new",
    name: nameOf(c),
    email: c.email,
    designation: c.designation,
    roleType: c.roleType,
    department: c.departments.join(", "),
    departments: [...c.departments],
    joined: c.joining,
    status,
    statusWord: status === "approving" ? approvedWords(v) : LIST_STATUS_WORD[status],
    waitingAgain: v.waitingAgain,
    left: null,
    deactivatedOn: null,
  };
}

/** Newest joining first (a new member joining next month on top); then by name. */
export const sortRows = (rows: MemberRow[]) => [...rows].sort((a, b) => (a.joined > b.joined ? -1 : a.joined < b.joined ? 1 : a.name.localeCompare(b.name)));

// ── Filters ──────────────────────────────────────────────────────────────────

export type ListFilters = { q: string; role: RoleType | null; department: string | null; status: ListStatus | null };
export const NO_LIST_FILTERS: ListFilters = { q: "", role: null, department: null, status: null };
export const isFiltered = (f: ListFilters) => f.q.trim() !== "" || !!f.role || !!f.department || !!f.status;

export function filterRows(rows: readonly MemberRow[], f: ListFilters): MemberRow[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (!q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)) &&
      (!f.role || r.roleType === f.role) &&
      (!f.department || r.departments.includes(f.department)) &&
      (!f.status || r.status === f.status),
  );
}

// ── The ⋮ menu ───────────────────────────────────────────────────────────────

export type RowAction = "details" | "verification" | "edit" | "deactivate" | "activate" | "settings" | "delete";
export const ROW_ACTION_WORD: Record<RowAction, string> = {
  details: "View Details",
  verification: "Review Verification",
  edit: "Edit",
  deactivate: "Deactivate",
  activate: "Activate",
  settings: "Settings",
  delete: "Delete",
};

/** A row's menu in the Figma's order, each with why it waits (null: it can act now). */
export function actionsOfRow(r: MemberRow, dayWords: (d: DayKey) => string): { id: RowAction; held: string | null }[] {
  const a = (id: RowAction, held: string | null = null) => ({ id, held });
  if (r.kind === "staff") {
    if (r.status === "active") return [a("details"), a("edit"), a("deactivate"), a("settings"), a("delete")];
    return [a("details"), a("edit"), a("activate", r.left ? `Left IDEEZA on ${dayWords(r.left)}` : null), a("settings"), a("delete")];
  }
  if (r.status === "expired") return [a("edit"), a("delete")];
  // A new member paid by the hour is Active once every paper is approved, without joining the monthly Payroll.
  if (r.status === "active") return [a("details"), a("verification"), a("edit"), a("delete")];
  return [a("verification"), a("edit"), a("delete")];
}

// ── Salary Details ───────────────────────────────────────────────────────────

export const SPECIAL_ALLOWANCE = "Special Allowance";

export type SalaryCard = {
  /** A twelfth of the Annual CTC: the month's cost to company. */
  month: number;
  basic: number;
  bonus: number;
  /** The group's earnings on this basic, each locked (the group's own Special Allowance is in `special`). */
  earnings: { name: string; cents: number; c: Component }[];
  /** What is left of the month after the basic, the bonus and the group's earnings. */
  remainder: number;
  /** The Special Allowance row: the group's own, if it has one, and the remainder. */
  special: number;
  deductions: { name: string; cents: number; c: Component }[];
  deducted: number;
  /** Why the card can't be saved, or null. */
  problem: string | null;
};

/** The card's figures (cents). `ctc` null while the Annual CTC isn't typed. */
export function salaryCardOf(ctc: number | null, basic: number, bonus: number, group: SalaryGroup | null): SalaryCard {
  const parts = group?.components ?? [];
  const isSpecial = (c: Component) => c.type === "earning" && c.name.toLowerCase() === SPECIAL_ALLOWANCE.toLowerCase();
  const own = parts.filter(isSpecial).reduce((a, c) => a + componentCents(c, basic), 0);
  const earnings = parts.filter((c) => c.type === "earning" && !isSpecial(c)).map((c) => ({ name: c.name, cents: componentCents(c, basic), c }));
  const deductions = parts.filter((c) => c.type === "deduction").map((c) => ({ name: c.name, cents: componentCents(c, basic), c }));
  const month = ctc === null ? 0 : Math.round(ctc / 12);
  const remainder = ctc === null ? 0 : month - basic - bonus - own - earnings.reduce((a, x) => a + x.cents, 0);
  const deducted = deductions.reduce((a, x) => a + x.cents, 0);
  let problem: string | null = null;
  if (!group) problem = "Pick a salary group.";
  else if (ctc === null || ctc <= 0) problem = "Type the Annual CTC.";
  else if (basic <= 0) problem = "Type the basic salary.";
  else if (remainder < 0) problem = "Special Allowance can't be negative. Lower the Basic Salary or the Bonus, or raise the Annual CTC.";
  else if (month - deducted <= 0) problem = "The deductions take all of it. Raise the Annual CTC.";
  return { month, basic, bonus, earnings, remainder, special: own + remainder, deductions, deducted, problem };
}

/** The basic a CTC gives on a group with no Special Allowance left over (Payroll's own split). */
export function basicOfCtc(ctc: number, bonus: number, group: SalaryGroup | null): number {
  // Payroll's split works on the year; the card on a twelfth of it, so a cent of rounding can go below
  // nothing. Step the basic down a cent at a time until nothing is owed (a few steps at most).
  let basic = splitOf(ctc, bonus, group).basic;
  for (let i = 0; i < 12 && basic > 0 && salaryCardOf(ctc, basic, bonus, group).remainder < 0; i++) basic -= 1;
  return basic;
}

/** The bonus Payroll keeps for this card: the bonus and the Special Allowance left over, so Payroll's basic
 *  is the card's basic. */
export const payrollBonusOf = (card: Pick<SalaryCard, "bonus" | "remainder">) => card.bonus + Math.max(0, card.remainder);

// ── Papers ───────────────────────────────────────────────────────────────────

/** The paper's approval is the last one left: approving it makes the new member Active. */
export function isLastApproval(v: Pick<CandidateView, "approved" | "total" | "papers">, step: Step): boolean {
  return v.papers[step] !== "approved" && v.approved + 1 === v.total;
}

// ── Permissions ──────────────────────────────────────────────────────────────

/** The groups a role can tick beyond its defaults (an Admin: every group, `admin`, made from the side menu;
 *  an Employee: none). */
export function permissionGroupsOf(role: RoleType, admin: readonly PermissionGroup[]): readonly PermissionGroup[] {
  if (role === "admin") return admin;
  if (role === "super-technician" || role === "technician") return ADDITIONAL_PERMISSIONS[role];
  return [];
}

/** Every key a group item stands for: itself, or each of its pages. */
export const keysOfItem = (group: string, item: PermissionGroup["items"][number]) =>
  item.children ? item.children.map((c) => permissionKey(group, c, item.name)) : [permissionKey(group, item.name)];

/** A parent's tick: all of its pages on, some, or none. */
export function itemState(picked: ReadonlySet<string>, group: string, item: PermissionGroup["items"][number]): "on" | "mixed" | "off" {
  const keys = keysOfItem(group, item);
  const on = keys.filter((k) => picked.has(k)).length;
  return on === 0 ? "off" : on === keys.length ? "on" : "mixed";
}

/** Tick or untick an item (a parent ticks or unticks all of its pages). */
export function toggledItem(picked: readonly string[], group: string, item: PermissionGroup["items"][number]): string[] {
  const keys = keysOfItem(group, item);
  const set = new Set(picked);
  if (itemState(set, group, item) === "on") keys.forEach((k) => set.delete(k));
  else keys.forEach((k) => set.add(k));
  return [...set];
}

export const toggledKey = (picked: readonly string[], key: string) => (picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key]);

/** Only the keys a role can hold (a role changed on Basic Info drops the others). */
export function keptPermissions(picked: readonly string[], role: RoleType, admin: readonly PermissionGroup[]): string[] {
  const allowed = new Set(permissionGroupsOf(role, admin).flatMap((g) => g.items.flatMap((i) => keysOfItem(g.label, i))));
  return picked.filter((k) => allowed.has(k));
}

// ── Words ────────────────────────────────────────────────────────────────────

/** Staff carry no employee or paid type of their own: everyone on the monthly Payroll is Full Time, Monthly. */
export const STAFF_EMPLOYEE_TYPE: EmployeeType = "Full Time";
export const STAFF_PAID_TYPE: PaidType = "Monthly";
