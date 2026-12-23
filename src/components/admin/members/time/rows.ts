// Members Manage › Time & Activity: a row per person per tracked day, the toolbar's search and sorts, and
// the rows of a page grouped by day (Prototype only: lib/admin/work-day.ts's days, today so far).

import { addDays, type DayKey, type DayRange } from "@/lib/blog/date-range";
import { ROLE_TYPE_WORD, worksOnDay, type StaffWorld } from "@/lib/admin/staff";
import type { TrackingStore } from "@/lib/admin/staff-tracking";
import { isWorkday } from "@/lib/admin/payroll";
import { isWorkingAt, workDayOf } from "@/lib/admin/work-day";
import { cutAt, trackedDayOf } from "./tracked";

export type TimeRow = {
  key: string;
  id: string;
  day: DayKey;
  name: string;
  email: string;
  role: string;
  clockIn: number;
  clockOut: number;
  worked: number;
  active: number;
  neutral: number;
  idle: number;
  activity: number;
  /** Clocked in right now (today only): Check Out isn't known yet. */
  working: boolean;
  /** On their break right now (today only): Check Out isn't known yet either. */
  onBreak: boolean;
};

/** Everyone's tracked days in a range (days to come have none). */
export function timeRowsOf(staff: StaffWorld, r: DayRange, today: DayKey, now: number, tracking: TrackingStore | null): TimeRow[] {
  const out: TimeRow[] = [];
  const cut = cutAt(r, today);
  if (!cut) return out;
  for (let d = cut.from; d <= cut.to; d = addDays(d, 1)) {
    if (!isWorkday(d)) continue;
    for (const m of staff.members) {
      if (!worksOnDay(m, d)) continue;
      const w = trackedDayOf(m.id, d, today, now, tracking, staff.world);
      if (!w || w.worked <= 0) continue;
      const full = d === today ? workDayOf(m.id, d, staff.world) : null;
      out.push({
        key: `${m.id}:${d}`,
        id: m.id,
        day: d,
        name: m.name,
        email: m.email,
        role: ROLE_TYPE_WORD[m.roleType],
        clockIn: w.clockIn,
        clockOut: w.clockOut,
        worked: w.worked,
        active: w.active,
        neutral: w.neutral,
        idle: w.idle,
        activity: w.activity,
        working: !!full && isWorkingAt(full, now),
        onBreak: !!full && full.breakFrom !== null && now >= full.breakFrom && now < (full.breakTo as number),
      });
    }
  }
  return out;
}

export type Order = "new" | "old";
export type ActiveSort = "all" | "high" | "low";
export const ORDER_OPTIONS: readonly { id: Order; label: string }[] = [
  { id: "new", label: "New to Old" },
  { id: "old", label: "Old to New" },
];
export const ACTIVE_OPTIONS: readonly { id: ActiveSort; label: string }[] = [
  { id: "all", label: "All" },
  { id: "high", label: "High to Low" },
  { id: "low", label: "Low to High" },
];

/** Search by name (or work e-mail). */
export function searchRows(rows: TimeRow[], q: string): TimeRow[] {
  const t = q.trim().toLowerCase();
  if (!t) return rows;
  return rows.filter((r) => r.name.toLowerCase().includes(t) || r.email.toLowerCase().includes(t));
}

/** Sort By orders the days (New to Old: the latest first) and, within a day, the check-ins the same way;
 *  Active Time, once picked, orders each day's people by their active time instead. */
export function sortRows(rows: TimeRow[], order: Order, active: ActiveSort): TimeRow[] {
  const dir = order === "new" ? -1 : 1;
  return [...rows].sort((a, b) => {
    if (a.day !== b.day) return a.day < b.day ? -dir : dir;
    if (active !== "all" && a.active !== b.active) return active === "high" ? b.active - a.active : a.active - b.active;
    if (a.clockIn !== b.clockIn) return (a.clockIn - b.clockIn) * dir;
    return a.name.localeCompare(b.name);
  });
}

/** A page's rows in their days, in the page's order. */
export function groupByDay(rows: TimeRow[]): { day: DayKey; rows: TimeRow[] }[] {
  const out: { day: DayKey; rows: TimeRow[] }[] = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.day === r.day) last.rows.push(r);
    else out.push({ day: r.day, rows: [r] });
  }
  return out;
}

/** The people in the rows, in the order they first come. */
export function peopleIn(rows: TimeRow[]): { id: string; name: string; role: string; working: boolean }[] {
  const seen = new Map<string, { id: string; name: string; role: string; working: boolean }>();
  for (const r of rows) if (!seen.has(r.id)) seen.set(r.id, { id: r.id, name: r.name, role: r.role, working: r.working });
  return [...seen.values()];
}

/** Rows a page (the Figma's list holds 15) and people a page in the member view (its list holds 16). */
export const ROWS_A_PAGE = 15;
export const PEOPLE_A_PAGE = 16;
