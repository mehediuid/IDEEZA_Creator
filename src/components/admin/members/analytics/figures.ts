// Members Manage › Analytics: the figures behind each card, for the page's one period (Prototype only:
// the staff's tracked time from lib/admin/work-day.ts, their tasks from lib/admin/staff-work.ts, joiners
// and increments from Finance › Payroll). Worked out once per period: a year is ~260 working days of ~300
// people.

import { addDays, type DayKey, type DayRange } from "@/lib/blog/date-range";
import { comparableOf, comparedOf, changeOf, sharesOf, type Bucket, type Period } from "@/lib/admin/dashboard-data";
import { daysInMonth, isUp, isWorkday, monthKeyOf, monthStartOf, type World } from "@/lib/admin/payroll";
import { ROLE_TYPE_WORD, workAreaOf, worksOnDay, type StaffMember, type StaffWorld } from "@/lib/admin/staff";
import type { TrackingStore } from "@/lib/admin/staff-tracking";
import { taskCountsOf, taskStatusOf, timeSheetOf, workedOf, type StaffTask, type TaskStatus, type WorkBook } from "@/lib/admin/staff-work";
import type { WorkStore } from "@/lib/admin/staff-edits";
import { isWorkingAt, workDayOf, type Totals } from "@/lib/admin/work-day";
import { cutAt, pastDayTotalsOf, peopleTotalsOf, trackedDayOf, workdaysIn } from "../time/tracked";

// ── The four totals ──────────────────────────────────────────────────────────

export type HeadFigures = {
  worked: number;
  change: number;
  against: string;
  comparable: boolean;
  created: number;
  completed: number;
  employees: number;
  newEmployees: number;
};

const sumTotals = (m: Map<string, Totals>) => [...m.values()].reduce((a, t) => a + t.worked, 0);

export function headFiguresOf(
  staff: StaffWorld,
  book: WorkBook,
  work: WorkStore | null,
  period: Period,
  today: DayKey,
  now: number,
  tracking: TrackingStore | null,
  people: Map<string, Totals>,
): HeadFigures {
  const { now: r, before, against } = comparedOf(period, today);
  const worked = sumTotals(people);
  const comparable = comparableOf(period, today) && !!cutAt(before, today);
  const was = comparable ? sumTotals(peopleTotalsOf(staff, before, today, now, tracking)) : 0;
  const counts = taskCountsOf(book, r.from, r.to);
  // Tasks the admin made here count from the day they were made.
  const added = (work?.tasks.added ?? []).filter((t) => t.createdOn >= r.from && t.createdOn <= r.to);
  const end = r.to < today ? r.to : today;
  const here = staff.members.filter((m) => worksOnDay(m, end));
  return {
    worked,
    change: changeOf(worked, was),
    against,
    comparable: comparable && was > 0,
    created: counts.created + added.length,
    completed: counts.completed + added.filter((t) => t.status === "done").length,
    employees: here.length,
    newEmployees: here.filter((m) => m.joined >= r.from && m.joined <= end).length,
  };
}

// ── Top 5 ────────────────────────────────────────────────────────────────────

export type PersonFigure = { m: StaffMember; t: Totals; activity: number };

const activityOf = (t: Totals) => (t.worked > 0 ? Math.round((t.active / t.worked) * 100) : 0);

/** The five who tracked the most time in the period. */
export function topByTimeOf(staff: StaffWorld, people: Map<string, Totals>): PersonFigure[] {
  return [...people.entries()]
    .map(([id, t]) => ({ m: staff.byId.get(id) as StaffMember, t, activity: activityOf(t) }))
    .filter((p) => p.m)
    .sort((a, b) => b.t.worked - a.t.worked || a.m.name.localeCompare(b.m.name))
    .slice(0, 5);
}

/** The five most active (active share of their tracked time), among those who worked at least half of the
 *  period's working days so far (one good day doesn't make a top five). */
export function topByActivityOf(staff: StaffWorld, people: Map<string, Totals>, r: DayRange, today: DayKey): PersonFigure[] {
  const least = Math.max(1, Math.ceil(workdaysIn(r, today) / 2));
  return [...people.entries()]
    .map(([id, t]) => ({ m: staff.byId.get(id) as StaffMember, t, activity: activityOf(t) }))
    .filter((p) => p.m && p.t.days >= least)
    .sort((a, b) => b.t.active / b.t.worked - a.t.active / a.t.worked || b.t.worked - a.t.worked)
    .slice(0, 5);
}

// ── Underperforming ──────────────────────────────────────────────────────────

/** Under this average activity in the period, someone is underperforming. */
export const UNDERPERFORMING_BELOW = 50;

export type Underperformer = PersonFigure & { daily: number; monthly: number };

/** Everyone whose average activity in the period is under 50%, the lowest first. Avg. Daily Hr. Working is
 *  their tracked time per day worked; Avg. Monthly Hr. Working is that day's time over the working days of
 *  the month the period ends in. */
export function underperformersOf(staff: StaffWorld, people: Map<string, Totals>, r: DayRange, today: DayKey): Underperformer[] {
  const end = r.to < today ? r.to : today;
  const m = monthKeyOf(end);
  let monthDays = 0;
  for (let i = 0, d = monthStartOf(m); i < daysInMonth(m); i += 1, d = addDays(d, 1)) if (isWorkday(d)) monthDays += 1;
  return [...people.entries()]
    .map(([id, t]) => ({ m: staff.byId.get(id) as StaffMember, t, activity: activityOf(t) }))
    .filter((p) => p.m && p.activity < UNDERPERFORMING_BELOW)
    .map((p) => ({ ...p, daily: p.t.worked / p.t.days, monthly: (p.t.worked / p.t.days) * monthDays }))
    .sort((a, b) => a.activity - b.activity || a.m.name.localeCompare(b.m.name));
}

// ── Employee Activity Report ─────────────────────────────────────────────────

export const REPORT_PARTS = ["Active Time", "Neutral Time", "Idle Time", "Inactive Time"] as const;
export type ReportBucket = { minutes: [number, number, number, number]; shares: [number, number, number, number]; office: number };

/** Each day, week or month as shares of the office hours due (8 a day for everyone due at work): active,
 *  neutral and idle time tracked, and inactive = the office time not tracked (late and half days, leave,
 *  not clocked in). Whole days only: today counts once it is over. */
export function reportOf(staff: StaffWorld, buckets: Bucket[], today: DayKey, tracking: TrackingStore | null): ReportBucket[] {
  return buckets.map((b) => {
    let active = 0;
    let neutral = 0;
    let idle = 0;
    let office = 0;
    for (let d = b.range.from; d <= b.range.to && d < today; d = addDays(d, 1)) {
      const t = pastDayTotalsOf(staff, d, tracking);
      active += t.active;
      neutral += t.neutral;
      idle += t.idle;
      office += t.office;
    }
    const inactive = Math.max(0, office - active - neutral - idle);
    const minutes: [number, number, number, number] = [active, neutral, idle, inactive];
    const shares = (office > 0 ? sharesOf(minutes) : [0, 0, 0, 0]) as [number, number, number, number];
    return { minutes, shares, office };
  });
}

// ── Tasks ────────────────────────────────────────────────────────────────────

export type TaskFigure = { id: string; name: string; minutes: number; owner: string };

/** The five tasks with the most tracked time in the period (today's so far). */
export function topTasksOf(book: WorkBook, work: WorkStore | null, period: Period, today: DayKey, now: number, tracking: TrackingStore | null): TaskFigure[] {
  const r = comparedOf(period, today).now;
  const cut = cutAt(r, today);
  if (!cut) return [];
  const before = addDays(cut.from, -1);
  const yesterday = addDays(today, -1);
  const lastFull = cut.to < today ? cut.to : yesterday;
  // Today's minutes on each task, from the day's time sheet so far.
  const todayMinutes = new Map<string, number>();
  if (cut.to >= today)
    for (const m of book.members) {
      const w = trackedDayOf(m.id, today, today, now, tracking);
      if (!w) continue;
      for (const x of timeSheetOf(book, w)) todayMinutes.set(x.task, (todayMinutes.get(x.task) ?? 0) + x.minutes);
    }
  const out: TaskFigure[] = [];
  for (const t of book.tasks) {
    if (!t.started || t.started > cut.to || (t.finished && t.finished < cut.from)) continue;
    const past = lastFull >= cut.from ? workedOf(book, t, lastFull) - (before >= "2025-01-01" ? workedOf(book, t, before) : 0) : 0;
    const minutes = Math.max(0, past) + (todayMinutes.get(t.id) ?? 0);
    if (minutes > 0) out.push({ id: t.id, name: work?.tasks.edits[t.id]?.name ?? t.name, minutes, owner: t.owner });
  }
  return out.sort((a, b) => b.minutes - a.minutes || (a.id < b.id ? -1 : 1)).slice(0, 5);
}

export type OngoingTask = { id: string; name: string; assignees: string[]; progress: number | null; due: DayKey | null };

/** Tasks in progress now (the admin's changes on Tasks included), the soonest due first. Progress is the
 *  share of the task's hours already tracked (none for a task made here: nothing is tracked on it yet). */
export function ongoingTasksOf(book: WorkBook, work: WorkStore | null, today: DayKey): OngoingTask[] {
  const out: OngoingTask[] = [];
  const statusOf = (t: StaffTask): TaskStatus => (work?.tasks.edits[t.id]?.status as TaskStatus | undefined) ?? taskStatusOf(t, today);
  for (const t of book.tasks) {
    if (statusOf(t) !== "progress") continue;
    const e = work?.tasks.edits[t.id];
    out.push({
      id: t.id,
      name: e?.name ?? t.name,
      assignees: e?.assignees ?? t.assignees,
      progress: Math.min(99, Math.round((workedOf(book, t) / t.effort) * 100)),
      due: e?.due ?? t.due,
    });
  }
  for (const t of work?.tasks.added ?? []) if (t.status === "progress") out.push({ id: t.id, name: t.name, assignees: t.assignees, progress: null, due: t.due });
  return out.sort((a, b) => ((a.due ?? "9999") < (b.due ?? "9999") ? -1 : (a.due ?? "9999") > (b.due ?? "9999") ? 1 : a.id < b.id ? -1 : 1));
}

// ── Payroll's people ─────────────────────────────────────────────────────────

export type Upcoming = { id: string; name: string; joined: DayKey; date: DayKey };

/** Increments (and promotions with one) Payroll has dated after today, the soonest first, for people still
 *  here. */
export function upcomingIncrementsOf(world: World, today: DayKey): Upcoming[] {
  const byId = new Map(world.employees.map((e) => [e.id, e]));
  return world.changes
    .filter((c) => c.date > today && isUp(c.type))
    .flatMap((c) => {
      const e = byId.get(c.employee);
      return e && (!e.left || e.left >= c.date) ? [{ id: e.id, name: e.name, joined: e.joined, date: c.date }] : [];
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name)))
    .slice(0, 5);
}

/** Payroll's latest joiners up to today. */
export function recentJoinersOf(world: World, today: DayKey): { id: string; name: string; joined: DayKey }[] {
  return world.employees
    .filter((e) => e.joined <= today)
    .sort((a, b) => (a.joined > b.joined ? -1 : a.joined < b.joined ? 1 : a.id > b.id ? -1 : 1))
    .slice(0, 5)
    .map((e) => ({ id: e.id, name: e.name, joined: e.joined }));
}

// ── Words ────────────────────────────────────────────────────────────────────

export const roleWordOf = (m: StaffMember) => ROLE_TYPE_WORD[m.roleType];
export const areaOf = (m: StaffMember) => workAreaOf(m);

/** Is someone clocked in right now (not on a break)? The Figma's presence dot. */
export function workingNow(id: string, today: DayKey, now: number): boolean {
  const w = workDayOf(id, today);
  return !!w && isWorkingAt(w, now);
}
