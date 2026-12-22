// Members Manage › Leave Request and Settings: the small rules their pages share (Agent 5's additions on top
// of the lead's staff-leave.ts and staff-tracking.ts; nothing here changes a sample or a rule there).
// - The Leave Request list's rows (a request, its person, its status with the admin's decision on top),
//   minus the requests the admin deleted, and its search and three filters.
// - Words: a number of leave days ("4 Days", "1 Day", "Half a day"), a table count ("13", "10.5").
// - A member's next work anniversary (Payroll changes pay and designations on it: the "Next promotion
//   Date" on Tracking Individual Member › Settings).
// - Custom values typed in Activity Setting and a member's settings: hours a day / week, and a screenshot
//   frequency, with the words a field shows when one is wrong.
// - A member's own tracking settings on a day (unset: the organization's), to change one of them.
// Prototype only. Relative imports only (node:test loads this).

import { type DayKey } from "../blog/date-range";
import { type RoleType, type StaffMember } from "./staff";
import { LEAVE_STATUSES, balanceOf, statusIn, type LeaveRequest, type LeaveStatus, type LeaveStore } from "./staff-leave";
import { DAILY_HOURS, WEEKLY_HOURS, type Frequency, type MemberSettings, type TrackingStore } from "./staff-tracking";
import { LEAVE_KINDS, type LeaveKind } from "./work-day";

// ── Leave Request rows ───────────────────────────────────────────────────────

export type LeaveRow = { r: LeaveRequest; member: StaffMember | null; status: LeaveStatus };

/** Every request still on the list, newest first, with its person and its status now. */
export function leaveRowsOf(list: readonly LeaveRequest[], store: LeaveStore, byId: ReadonlyMap<string, StaffMember>): LeaveRow[] {
  const gone = new Set(store.deleted);
  const out: LeaveRow[] = [];
  for (const r of list) {
    if (gone.has(r.id)) continue;
    out.push({ r, member: byId.get(r.member) ?? null, status: statusIn(store, r) });
  }
  return out;
}

export type LeaveFilters = { q: string; kind: LeaveKind | null; status: LeaveStatus | null; role: RoleType | null };
export const NO_LEAVE_FILTERS: LeaveFilters = { q: "", kind: null, status: null, role: null };
export const isLeaveFiltered = (f: LeaveFilters) => f.q.trim() !== "" || f.kind !== null || f.status !== null || f.role !== null;

/** Search reads the employee's name; the three filters each pick one (the Figma's single-choice lists). */
export function filterLeave(rows: readonly LeaveRow[], f: LeaveFilters): LeaveRow[] {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((x) => {
    if (f.kind && x.r.kind !== f.kind) return false;
    if (f.status && x.status !== f.status) return false;
    if (f.role && x.member?.roleType !== f.role) return false;
    if (!words.length) return true;
    const name = (x.member?.name ?? "").toLowerCase();
    return words.every((w) => name.includes(w));
  });
}

/** Counts by status, for the line under the title. */
export function leaveCountsOf(rows: readonly LeaveRow[]): Record<LeaveStatus, number> {
  const out = Object.fromEntries(LEAVE_STATUSES.map((s) => [s, 0])) as Record<LeaveStatus, number>;
  for (const x of rows) out[x.status] += 1;
  return out;
}

/** Available leave and Expense leave for a request: the year's days left of its kind and the days of it
 *  already taken (approved requests that started before it). Unpaid leave has no allowance (left null). */
export function leaveBalanceOf(all: readonly LeaveRequest[], store: LeaveStore, r: LeaveRequest): { used: number; left: number | null } {
  return balanceOf(all as LeaveRequest[], r, (x) => statusIn(store, x));
}

/** A count of days as the table shows it: "13", "10.5". */
export const dayCountWords = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** A number of days as the details say it: "4 Days", "1 Day", "Half a day", "2.5 Days". */
export function daysWords(n: number): string {
  if (n === 0.5) return "Half a day";
  return `${dayCountWords(n)} ${n === 1 ? "Day" : "Days"}`;
}

export const LEAVE_KIND_OPTIONS: readonly LeaveKind[] = LEAVE_KINDS;

// ── Work anniversaries ───────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, "0");
const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The first work anniversary after `today` (a 29 February joiner's falls on the 28th in other years). */
export function nextAnniversaryOf(joined: DayKey, today: DayKey): DayKey {
  const [y, m, d] = joined.split("-").map(Number);
  const ty = Number(today.slice(0, 4));
  for (let year = Math.max(y + 1, ty); ; year += 1) {
    const k = `${year}-${pad(m)}-${pad(Math.min(d, daysInMonth(year, m)))}`;
    if (k > today) return k;
  }
}

// ── Custom values ────────────────────────────────────────────────────────────

export type HoursKind = "daily" | "weekly";
/** Most hours a custom requirement may ask: a day has 24, a week 7 × 24. */
export const MAX_HOURS: Record<HoursKind, number> = { daily: 24, weekly: 168 };
export const HOURS_PRESETS: Record<HoursKind, readonly number[]> = { daily: DAILY_HOURS, weekly: WEEKLY_HOURS };

/** What is wrong with typed hours, or null: a whole number of hours, 1 up to a day's or a week's. */
export function hoursProblemOf(text: string, kind: HoursKind): string | null {
  const t = text.trim();
  if (!t) return "Type the hours.";
  if (!/^\d+$/.test(t)) return "Type whole hours, like 10.";
  const n = Number(t);
  if (n < 1) return "Ask for at least 1 hour.";
  if (n > MAX_HOURS[kind]) return kind === "daily" ? "A day has 24 hours: type 24 or fewer." : "A week has 168 hours: type 168 or fewer.";
  return null;
}

/** Most screenshots a custom frequency may take: one a minute. */
export function frequencyProblemOf(shotsText: string, minutes: number | null): { shots: string | null; interval: string | null } {
  const t = shotsText.trim();
  let shots: string | null = null;
  if (!t) shots = "Type how many screenshots.";
  else if (!/^\d+$/.test(t)) shots = "Type a whole number, like 10.";
  else if (Number(t) < 1) shots = "Take at least 1 screenshot.";
  else if (minutes !== null && Number(t) > minutes)
    shots = `At most one screenshot a minute: up to ${minutes} in ${minutes === 1 ? "a minute" : minutes === 60 ? "an hour" : `${minutes} minutes`}.`;
  return { shots, interval: minutes === null ? "Pick a time interval." : null };
}

export const frequencyOf = (shotsText: string, minutes: number): Frequency => ({ shots: Number(shotsText.trim()), minutes });

// ── A member's own settings ──────────────────────────────────────────────────

/** A member's own settings as they stand on a day (null: they follow the organization's). */
export function ownSettingsOf(s: TrackingStore, id: string, day: DayKey): MemberSettings | null {
  let out: MemberSettings | null = null;
  for (const d of s.members[id] ?? []) if (d.from <= day) out = d.value;
  return out;
}
