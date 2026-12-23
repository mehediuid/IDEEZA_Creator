// What the tracker recorded, as Members Manage › Analytics and Time & Activity count it (Prototype only):
// the samples' days (lib/admin/work-day.ts) up to today, today cut at the minute now (Live Activity's rule:
// only the time tracked so far), and nothing on a day the admin had someone's tracking off (Settings ›
// Tracking Individual Member) or had them deactivated. The world is Payroll's, where the people come from.

import { addDays, type DayKey, type DayRange } from "@/lib/blog/date-range";
import { isWorkday, monthEndOf, monthKeyOf, monthStartOf, shiftMonthKey, type World } from "@/lib/admin/payroll";
import { worksOnDay, type StaffMember, type StaffWorld } from "@/lib/admin/staff";
import { anyUntrackedDays, hasUntrackedDays, memberSettingsOn, isTrackedOn, type TrackingStore } from "@/lib/admin/staff-tracking";
import { addTotals, appsOf, dayTotalsOf, monthTotalsOf, sitesOf, soFarOf, workDayOf, workKindOf, type Totals, type WorkDay } from "@/lib/admin/work-day";

export const NO_TOTALS: Totals = { worked: 0, active: 0, neutral: 0, idle: 0, days: 0 };

/** The days of a range that have come: up to today. Null when none have. */
export function cutAt(r: DayRange, today: DayKey): DayRange | null {
  const to = r.to < today ? r.to : today;
  return to < r.from ? null : { from: r.from, to };
}

/** Has anyone gone untracked here (so the cached sums can't be used)? */
const anyOff = (s: TrackingStore | null) => !!s && anyUntrackedDays(s);
const offFor = (s: TrackingStore | null, id: string) => !!s && hasUntrackedDays(s, id);

/** One person's tracked day as the pages show it: null when they didn't work it, weren't tracked, or (today)
 *  hadn't clocked in by now. */
export function trackedDayOf(id: string, day: DayKey, today: DayKey, now: number, tracking: TrackingStore | null, world: World): WorkDay | null {
  if (day > today) return null;
  if (tracking && !isTrackedOn(tracking, id, day)) return null;
  const w = workDayOf(id, day, world);
  if (!w) return null;
  return day === today ? soFarOf(w, now) : w;
}

/** One person's tracked time over a range (whole past months from the cache). */
export function personTotalsOf(id: string, r: DayRange, today: DayKey, now: number, tracking: TrackingStore | null, world: World): Totals {
  const cut = cutAt(r, today);
  if (!cut) return NO_TOTALS;
  const cached = !offFor(tracking, id);
  let t = NO_TOTALS;
  let d = cut.from;
  while (d <= cut.to) {
    const m = monthKeyOf(d);
    if (cached && d === monthStartOf(m) && monthEndOf(m) <= cut.to && monthEndOf(m) < today) {
      const mt = monthTotalsOf(id, m, world);
      t = { worked: t.worked + mt.worked, active: t.active + mt.active, neutral: t.neutral + mt.neutral, idle: t.idle + mt.idle, days: t.days + mt.days };
      d = monthStartOf(shiftMonthKey(m, 1));
      continue;
    }
    const w = trackedDayOf(id, d, today, now, tracking, world);
    if (w) t = addTotals(t, w);
    d = addDays(d, 1);
  }
  return t;
}

/** Everyone's tracked time over a range, by person (only those who tracked any). */
export function peopleTotalsOf(staff: StaffWorld, r: DayRange, today: DayKey, now: number, tracking: TrackingStore | null): Map<string, Totals> {
  const out = new Map<string, Totals>();
  const cut = cutAt(r, today);
  if (!cut) return out;
  for (const m of staff.members) {
    if (m.joined > cut.to || (m.left && m.left < cut.from)) continue;
    const t = personTotalsOf(m.id, cut, today, now, tracking, staff.world);
    if (t.days > 0) out.set(m.id, t);
  }
  return out;
}

/** Everyone's tracked time on a past day, with the office hours due that day (8 a day for everyone due at
 *  work, leave included): the samples' cached sum unless someone's tracking was off. */
export function pastDayTotalsOf(staff: StaffWorld, day: DayKey, tracking: TrackingStore | null) {
  const base = dayTotalsOf(day, staff.world);
  if (!anyOff(tracking) || !isWorkday(day)) return base;
  let t = { ...base };
  for (const m of staff.members) {
    if (!worksOnDay(m, day) || !offFor(tracking, m.id) || isTrackedOn(tracking as TrackingStore, m.id, day)) continue;
    const w = workDayOf(m.id, day, staff.world);
    if (!w) continue;
    t = { ...t, worked: t.worked - w.worked, active: t.active - w.active, neutral: t.neutral - w.neutral, idle: t.idle - w.idle, people: t.people - 1 };
  }
  return t;
}

/** The days of a range that are working days and have come (Fridays, Saturdays and holidays left out). */
export function workdaysIn(r: DayRange, today: DayKey): number {
  const cut = cutAt(r, today);
  if (!cut) return 0;
  let n = 0;
  for (let d = cut.from; d <= cut.to; d = addDays(d, 1)) if (isWorkday(d)) n += 1;
  return n;
}

// ── Apps and sites ───────────────────────────────────────────────────────────

/** Minutes in each app and site over someone's tracked days in a range, most used first. The browser is
 *  shown as the sites visited in it when URLs were tracked that day; a day the apps weren't tracked adds
 *  nothing. The minutes add up to the time the apps were tracked. */
export function appsAndSitesOf(m: Pick<StaffMember, "id" | "crafts" | "department">, r: DayRange, today: DayKey, now: number, tracking: TrackingStore | null, world: World): { name: string; minutes: number }[] {
  const cut = cutAt(r, today);
  const sum = new Map<string, number>();
  if (!cut) return [];
  const kind = workKindOf(m);
  for (let d = cut.from; d <= cut.to; d = addDays(d, 1)) {
    const w = trackedDayOf(m.id, d, today, now, tracking, world);
    if (!w || w.worked <= 0) continue;
    const settings = tracking ? memberSettingsOn(tracking, m.id, d) : null;
    if (settings && !settings.apps) continue;
    const urls = !settings || settings.urls;
    for (const a of appsOf(w, kind)) {
      if (a.icon === "browser" && urls) continue;
      sum.set(a.name, (sum.get(a.name) ?? 0) + a.minutes);
    }
    if (urls) for (const s of sitesOf(w, kind)) sum.set(s.url, (sum.get(s.url) ?? 0) + s.minutes);
  }
  return [...sum.entries()].map(([name, minutes]) => ({ name, minutes })).filter((x) => x.minutes > 0).sort((a, b) => b.minutes - a.minutes);
}

/** Someone's last worked days up to a day (newest first), as many as asked for, looking back a year. */
export function lastWorkedDaysOf(id: string, upTo: DayKey, today: DayKey, now: number, tracking: TrackingStore | null, world: World, count = 7): WorkDay[] {
  const out: WorkDay[] = [];
  const end = upTo < today ? upTo : today;
  for (let d = end, i = 0; out.length < count && i < 366; d = addDays(d, -1), i += 1) {
    const w = trackedDayOf(id, d, today, now, tracking, world);
    if (w) out.push(w);
  }
  return out;
}

/** Minutes after midnight now, for a moment (ms). */
export function minuteOf(at: number): number {
  const d = new Date(at);
  return d.getHours() * 60 + d.getMinutes();
}
