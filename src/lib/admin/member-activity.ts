// Members Manage: one member's tracked time as their Profile Details, Activity Calendar View, Activity
// Details, Live Activity and Apps & URL pages show it (Figma Super Admin V2 › Members Manage › Members
// frames 11–19, Live Activity 11611:5515, Apps & URL 11611:34000).
//
// Prototype only. Everything here reads the days work-day.ts gives (in step with Finance › Payroll) and
// the tracking settings the admin set (staff-tracking.ts):
//  - a day the member's own Control Tracking was off, or they were deactivated, is not tracked: nothing to
//    show for it;
//  - today is only what was tracked by now (soFarOf);
//  - screenshots: Screenshot Tracking off on a day = none that day; otherwise each 30-minute slot holds
//    the shots its frequency gives, spread evenly over the minutes tracked in it, minus a slot the admin
//    deleted (one picture per slot, so deleting it takes the slot's shots).
// Relative imports only (node:test loads this).

import { addDays, dateOf, weekStart, type DayKey } from "../blog/date-range";
import { BASE_WORLD, holidayOf, type World } from "./payroll";
import { LEAVE_KIND_WORD, dayPlanOf, shotsIn, slotsOf, soFarOf, workDayOf, type Slot, type WorkDay } from "./work-day";
import { isTrackedOn, memberSettingsOn, perTenOf, shotKey, type TrackingStore } from "./staff-tracking";
import { type StaffTask } from "./staff-work";

// ── A day as tracked ─────────────────────────────────────────────────────────

/** Someone's day as the pages show it: null when it isn't tracked (not a working day for them, leave,
 *  tracking off, a day to come, today before they clocked in); today cut at `nowMin`. */
export function trackedDayOf(s: TrackingStore, id: string, day: DayKey, today: DayKey, nowMin: number, w: World = BASE_WORLD): WorkDay | null {
  if (day > today) return null;
  if (!isTrackedOn(s, id, day)) return null;
  const d = workDayOf(id, day, w);
  if (!d) return null;
  return day === today ? soFarOf(d, nowMin) : d;
}

/** Why a day has nothing tracked, in words ("Weekend", "Sick Leave", "Victory Day"…). */
export function noWorkWordsOf(
  s: TrackingStore,
  m: { id: string; joined: DayKey; left: DayKey | null },
  day: DayKey,
  today: DayKey,
  dayWords: (d: DayKey) => string,
  world: World = BASE_WORLD,
): string {
  if (day > today) return "This day hasn't come yet.";
  if (day < m.joined) return `Not at IDEEZA yet: joined on ${dayWords(m.joined)}.`;
  if (m.left && day > m.left) return `Left IDEEZA on ${dayWords(m.left)}.`;
  if (!isTrackedOn(s, m.id, day)) return "Tracking was off for this member on this day.";
  const plan = dayPlanOf(m.id, day, world);
  if (plan?.kind === "leave") return `On ${LEAVE_KIND_WORD[plan.leave]}.`;
  if (!plan) {
    const holiday = holidayOf(day);
    if (holiday) return `${holiday}: a public holiday.`;
    const w = dateOf(day).getDay();
    if (w === 5 || w === 6) return "Weekend.";
    return "Nothing tracked on this day.";
  }
  if (day === today) return "Hasn't clocked in yet today.";
  return "Nothing tracked on this day.";
}

/** The latest `n` days someone tracked time, newest first (today so far counts once they clocked in). */
export function lastTrackedDaysOf(s: TrackingStore, id: string, joined: DayKey, today: DayKey, nowMin: number, n = 5, world: World = BASE_WORLD): WorkDay[] {
  const out: WorkDay[] = [];
  for (let d = today, i = 0; out.length < n && d >= joined && i < 120; d = addDays(d, -1), i += 1) {
    const w = trackedDayOf(s, id, d, today, nowMin, world);
    if (w) out.push(w);
  }
  return out;
}

export type Tracked = { worked: number; active: number; neutral: number; idle: number; days: number };
const NONE: Tracked = { worked: 0, active: 0, neutral: 0, idle: 0, days: 0 };

/** Time tracked between two days (inclusive), today so far. */
export function trackedBetween(s: TrackingStore, id: string, from: DayKey, to: DayKey, today: DayKey, nowMin: number, world: World = BASE_WORLD): Tracked {
  let t = NONE;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const w = trackedDayOf(s, id, d, today, nowMin, world);
    if (w) t = { worked: t.worked + w.worked, active: t.active + w.active, neutral: t.neutral + w.neutral, idle: t.idle + w.idle, days: t.days + 1 };
  }
  return t;
}

/** A change between two amounts, whole percent ("16" up, "-16" down); null when there's nothing to
 *  compare with. */
export const changeOf = (now: number, before: number): number | null => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

/** The profile's week cards: the week so far (Monday first) against last week up to the same weekday, and
 *  last week against the week before (whole weeks). Minutes. */
export function weekStatsOf(s: TrackingStore, id: string, joined: DayKey, today: DayKey, nowMin: number, world: World = BASE_WORLD) {
  const thisStart = weekStart(today);
  const lastStart = addDays(thisStart, -7);
  const beforeStart = addDays(thisStart, -14);
  const from = (d: DayKey) => (d < joined ? joined : d);
  const sum = (a: DayKey, b: DayKey) => (b < joined ? 0 : trackedBetween(s, id, from(a), b, today, nowMin, world).worked);
  const sinceMonday = Math.round((dateOf(today).getTime() - dateOf(thisStart).getTime()) / 86_400_000);
  const thisWeek = sum(thisStart, today);
  const lastSoFar = sum(lastStart, addDays(lastStart, sinceMonday));
  const lastWeek = sum(lastStart, addDays(thisStart, -1));
  const weekBefore = sum(beforeStart, addDays(lastStart, -1));
  return { thisWeek, thisChange: changeOf(thisWeek, lastSoFar), lastWeek, lastChange: changeOf(lastWeek, weekBefore) };
}

/** The next work anniversary after today: Payroll's increments and promotions fall on it. */
export function nextAnniversaryOf(joined: DayKey, today: DayKey): DayKey {
  const [y, m, d] = joined.split("-");
  let year = Number(today.slice(0, 4));
  const on = (yr: number) => {
    // A 29 February start keeps its anniversary on the 28th in other years.
    const day = m === "02" && d === "29" && !(yr % 4 === 0 && (yr % 100 !== 0 || yr % 400 === 0)) ? "28" : d;
    return `${yr}-${m}-${day}`;
  };
  if (Number(y) >= year) year = Number(y) + 1;
  while (on(year) <= today) year += 1;
  return on(year);
}

// ── The Activity Calendar View ───────────────────────────────────────────────

export type CalendarKind = "met" | "under" | "half" | "leave" | "off" | "none";
export const CALENDAR_WORD: Record<CalendarKind, string> = {
  met: "Met the daily minimum",
  under: "Under the daily minimum",
  half: "Half day",
  leave: "Leave",
  off: "Weekend or holiday",
  none: "Nothing tracked",
};

/** What a calendar day was for someone: its colour's meaning and the time tracked (today so far). */
export function calendarDayOf(
  s: TrackingStore,
  m: { id: string; joined: DayKey; left: DayKey | null },
  day: DayKey,
  today: DayKey,
  nowMin: number,
  world: World = BASE_WORLD,
): { kind: CalendarKind; minutes: number } {
  const w = day >= m.joined && (!m.left || day <= m.left) ? trackedDayOf(s, m.id, day, today, nowMin, world) : null;
  if (w) {
    if (w.kind === "half") return { kind: "half", minutes: w.worked };
    const min = memberSettingsOn(s, m.id, day).dailyMin * 60;
    return { kind: w.worked >= min ? "met" : "under", minutes: w.worked };
  }
  if (day > today || day < m.joined || (m.left && day > m.left)) return { kind: "none", minutes: 0 };
  const plan = dayPlanOf(m.id, day, world);
  if (plan?.kind === "leave") return { kind: "leave", minutes: 0 };
  if (!plan) return { kind: "off", minutes: 0 };
  return { kind: "none", minutes: 0 };
}

// ── Screenshots ──────────────────────────────────────────────────────────────

export type ShotSlot = {
  slot: Slot;
  /** Screenshots taken in it (0: none at this frequency, or screenshots were off). */
  shots: number;
  /** The admin deleted this slot's screenshots. */
  deleted: boolean;
  key: string;
};

/** A day's slots with their screenshots, at the member's frequency that day. */
export function shotSlotsOf(s: TrackingStore, d: WorkDay): ShotSlot[] {
  const set = memberSettingsOn(s, d.id, d.day);
  const perTen = set.screenshots ? perTenOf(set.frequency) : 0;
  const gone = new Set(s.deletedShots);
  return slotsOf(d).map((slot) => {
    const key = shotKey(d.id, d.day, slot.from);
    return { slot, shots: perTen > 0 ? shotsIn(slot, perTen) : 0, deleted: gone.has(key), key };
  });
}

/** The 2-hour groups the Screen Tracker draws ("10:00 am - 12:00 pm"), each with its 30-minute slots. */
export function trackerGroupsOf(slots: ShotSlot[]): { from: number; to: number; slots: ShotSlot[] }[] {
  const out: { from: number; to: number; slots: ShotSlot[] }[] = [];
  for (const x of slots) {
    const from = Math.floor(x.slot.from / 120) * 120;
    const last = out[out.length - 1];
    if (last && last.from === from) last.slots.push(x);
    else out.push({ from, to: from + 120, slots: [x] });
  }
  return out;
}

/** The screenshots a day kept (not deleted), and the moment the last one was taken (minutes after
 *  midnight: the slot's shots spread evenly over its tracked minutes). */
export function shotsSummaryOf(d: WorkDay, slots: ShotSlot[]): { count: number; last: number | null; lastSlot: ShotSlot | null } {
  let count = 0;
  let lastSlot: ShotSlot | null = null;
  for (const x of slots) {
    if (x.deleted || x.shots === 0) continue;
    count += x.shots;
    lastSlot = x;
  }
  if (!lastSlot) return { count, last: null, lastSlot: null };
  const a = Math.max(lastSlot.slot.from, d.clockIn);
  const b = Math.min(lastSlot.slot.to, d.clockOut);
  const step = (b - a) / lastSlot.shots;
  return { count, last: Math.floor(a + step * (lastSlot.shots - 0.5)), lastSlot };
}

// ── Activity bars ────────────────────────────────────────────────────────────

/** The Figma's three bar colours by activity (it gives no thresholds; these are ours). */
export type ActivityTone = "success" | "warning" | "error";
export const activityToneOf = (pct: number): ActivityTone => (pct >= 60 ? "success" : pct >= 30 ? "warning" : "error");
export const ACTIVITY_LEGEND = "Activity: 60% or more is good, 30–59% is fair, under 30% is low.";

// ── Tasks by age (the Activity tab) ──────────────────────────────────────────

export type AgeGroup = "today" | "week" | "month" | "older";
export const AGE_GROUPS: readonly AgeGroup[] = ["today", "week", "month", "older"];
export const AGE_WORD: Record<AgeGroup, string> = { today: "Today", week: "In the past week", month: "In the past month", older: "Older" };

/** The last day anything happened on a task (finished, started, else made), up to today. */
export function lastMovedOf(t: Pick<StaffTask, "finished" | "started" | "createdOn">, today: DayKey): DayKey {
  const d = t.finished && t.finished <= today ? t.finished : t.started && t.started <= today ? t.started : t.createdOn;
  return d > today ? today : d;
}

export function ageGroupOf(day: DayKey, today: DayKey): AgeGroup {
  if (day >= today) return "today";
  if (day > addDays(today, -7)) return "week";
  if (day > addDays(today, -30)) return "month";
  return "older";
}

// ── Words ────────────────────────────────────────────────────────────────────

/** "+16%" / "−16%" with a real minus. */
export const changeWords = (pct: number) => `${pct >= 0 ? "+" : "\u2212"}${Math.abs(pct)}%`;

/** "1 screenshot", "12 screenshots". */
export const shotsWords = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "screenshot" : "screenshots"}`;
