// Members Manage: one person's working day as the tracker records it — clock in and out, time worked
// (active, neutral and idle), the 30-minute slots the Screen Tracker shows with their screenshots, and the
// apps and sites used. Figma Super Admin V2 › Members Manage (Live Activity, Time & Activity, Apps & URL,
// a member's Activity Details).
//
// Prototype only, and in step with Finance › Payroll: a month's paid leave, unpaid leave, half days and late
// days are Payroll's own counts (monthDrawOf), placed on days of the month here, so the days someone
// tracked add up to the hours on their payslip:
//  - a full day is 8 hours tracked, a late day 7 (clocked in an hour later), a half day 4;
//  - paid leave is one run of days, sick or casual; unpaid leave and half days are single days.
// Times are minutes after midnight, office time. Screenshots are IDEEZA's own screens (the app the person
// works in). Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { unit } from "./dashboard-data";
import { employeeOf, isWorkday, monthDrawOf, monthEndOf, monthKeyOf, monthStartOf, type MonthKey } from "./payroll";
import { staffOn, type Craft, type StaffMember } from "./staff";

// ── The month placed on days ─────────────────────────────────────────────────

export type LeaveKind = "sick" | "casual" | "half" | "unpaid";
export const LEAVE_KIND_WORD: Record<LeaveKind, string> = { sick: "Sick Leave", casual: "Casual Leave", half: "Half day", unpaid: "Unpaid Leave" };
export const LEAVE_KINDS: readonly LeaveKind[] = ["sick", "casual", "half", "unpaid"];

/** What a working day was for one person. */
export type DayPlan = { kind: "full" | "late" } | { kind: "half" } | { kind: "leave"; leave: "sick" | "casual" | "unpaid" };

const plans = new Map<string, Map<DayKey, DayPlan>>();

/** A person's working days in a month with what each one was, from Payroll's counts. */
export function monthPlanOf(id: string, m: MonthKey): Map<DayKey, DayPlan> {
  const key = `${id}:${m}`;
  const hit = plans.get(key);
  if (hit) return hit;
  const out = new Map<DayKey, DayPlan>();
  const e = employeeOf(id);
  const draw = e ? monthDrawOf(e, m) : null;
  if (draw) {
    const days: DayKey[] = [];
    for (let d = draw.from; d <= draw.to; d = addDays(d, 1)) if (isWorkday(d)) days.push(d);
    const free = new Set(days);
    // Paid leave: one run of days, all sick or all casual.
    if (draw.paidLeave > 0) {
      const start = Math.floor(unit(`leave-start:${key}`) * (days.length - draw.paidLeave + 1));
      const leave = unit(`leave-kind:${key}`) < 0.5 ? "sick" : "casual";
      for (const d of days.slice(start, start + draw.paidLeave)) {
        out.set(d, { kind: "leave", leave });
        free.delete(d);
      }
    }
    // The rest, each on its own day: unpaid leave, half days, late days.
    const rest = [...free].sort((a, b) => unit(`day-pick:${key}:${a}`) - unit(`day-pick:${key}:${b}`));
    let at = 0;
    for (let i = 0; i < draw.unpaidLeave && at < rest.length; i += 1) out.set(rest[at++], { kind: "leave", leave: "unpaid" });
    for (let i = 0; i < draw.half && at < rest.length; i += 1) out.set(rest[at++], { kind: "half" });
    for (let i = 0; i < draw.late && at < rest.length; i += 1) out.set(rest[at++], { kind: "late" });
    for (const d of days) if (!out.has(d)) out.set(d, { kind: "full" });
  }
  plans.set(key, out);
  return out;
}

/** A day's plan for a person, or null when it isn't one of their working days (weekend, holiday, before
 *  they joined, after they left). */
export const dayPlanOf = (id: string, day: DayKey): DayPlan | null => monthPlanOf(id, monthKeyOf(day)).get(day) ?? null;

// ── A worked day ─────────────────────────────────────────────────────────────

/** Hours tracked on a worked day, as Payroll counts them. */
export const WORKED_MINUTES = { full: 480, late: 420, half: 240 } as const;

export type WorkDay = {
  id: string;
  day: DayKey;
  kind: "full" | "late" | "half";
  /** Clock in and out, and the break between (minutes after midnight). */
  clockIn: number;
  clockOut: number;
  breakFrom: number | null;
  breakTo: number | null;
  /** Minutes tracked, split into active (typing, clicking), neutral (on the computer without input, under
   *  the idle limit: reading, a call) and idle (away past the idle limit). active + neutral + idle = worked. */
  worked: number;
  active: number;
  neutral: number;
  idle: number;
  /** Active share of the tracked time, 0–100. */
  activity: number;
};

/** How focused a person is in general (some are well below the rest): their usual active share. */
export const focusOf = (id: string) => 0.38 + 0.52 * unit(`focus:${id}`);

/** A person's tracked day, or null when they didn't work it (worked out each time: cheap, and too many to
 *  keep). */
export function workDayOf(id: string, day: DayKey): WorkDay | null {
  const key = `${id}:${day}`;
  const plan = dayPlanOf(id, day);
  let out: WorkDay | null = null;
  if (plan && plan.kind !== "leave") {
    const kind = plan.kind;
    const worked = WORKED_MINUTES[kind];
    const clockIn =
      kind === "late" ? 10 * 60 + 5 + Math.floor(unit(`in:${key}`) * 35) : 8 * 60 + 52 + Math.floor(unit(`in:${key}`) * 33);
    const breakLen = kind === "half" ? 0 : 35 + Math.floor(unit(`break:${key}`) * 26);
    const breakFrom = kind === "half" ? null : Math.max(clockIn + 180, 13 * 60 + Math.floor(unit(`break-at:${key}`) * 20));
    const breakTo = breakFrom === null ? null : breakFrom + breakLen;
    const clockOut = clockIn + worked + breakLen;
    const share = Math.min(0.95, Math.max(0.15, focusOf(id) + (unit(`day-focus:${key}`) - 0.5) * 0.24));
    const idle = unit(`idle:${key}`) < 0.55 ? 0 : 5 + Math.floor(unit(`idle-len:${key}`) * 16);
    let active = Math.round(worked * share);
    let neutral = worked - active - idle;
    if (neutral < 0) {
      active += neutral;
      neutral = 0;
    }
    out = { id, day, kind, clockIn, clockOut, breakFrom, breakTo, worked, active, neutral, idle, activity: Math.round((active / worked) * 100) };
  }
  return out;
}

/** A tracked day cut at a moment (minutes after midnight): what had been tracked by then, for today's Live
 *  Activity. Null when they hadn't clocked in yet. */
export function soFarOf(d: WorkDay, now: number): WorkDay | null {
  if (now <= d.clockIn) return null;
  if (now >= d.clockOut) return d;
  const breakPart = d.breakFrom === null || now <= d.breakFrom ? 0 : Math.min(now, d.breakTo as number) - d.breakFrom;
  const worked = now - d.clockIn - breakPart;
  const f = worked / d.worked;
  const active = Math.round(d.active * f);
  const idle = Math.round(d.idle * f);
  return { ...d, clockOut: now, worked, active, idle, neutral: worked - active - idle, activity: worked > 0 ? Math.round((active / worked) * 100) : 0 };
}

/** Still clocked in at a moment (not on a break). */
export const isWorkingAt = (d: WorkDay, now: number) => now > d.clockIn && now < d.clockOut && !(d.breakFrom !== null && now >= d.breakFrom && now < (d.breakTo as number));

// ── Slots and screenshots ────────────────────────────────────────────────────

export type Slot = {
  /** Minutes after midnight. */
  from: number;
  to: number;
  /** Minutes tracked in the slot, and the active ones. */
  tracked: number;
  active: number;
  activity: number;
};

/** The day in 30-minute slots from the hour or half hour it started (the break left out), each with its
 *  active minutes; the slots' active minutes add up to the day's. */
export function slotsOf(d: WorkDay): Slot[] {
  const raw: { from: number; to: number; tracked: number; weight: number }[] = [];
  const startAt = Math.floor(d.clockIn / 30) * 30;
  for (let s = startAt; s < d.clockOut; s += 30) {
    const a = Math.max(s, d.clockIn);
    const b = Math.min(s + 30, d.clockOut);
    let tracked = b - a;
    if (d.breakFrom !== null && d.breakTo !== null) tracked -= Math.max(0, Math.min(b, d.breakTo) - Math.max(a, d.breakFrom));
    if (tracked <= 0) continue;
    raw.push({ from: s, to: s + 30, tracked, weight: tracked * (0.45 + unit(`slot:${d.id}:${d.day}:${s}`)) });
  }
  const total = raw.reduce((x, r) => x + r.weight, 0) || 1;
  let left = d.active;
  const out = raw.map((r, i) => {
    const want = i === raw.length - 1 ? left : Math.min(r.tracked, Math.round((d.active * r.weight) / total));
    const active = Math.max(0, Math.min(r.tracked, want, left));
    left -= active;
    return { from: r.from, to: r.to, tracked: r.tracked, active, activity: Math.round((active / r.tracked) * 100) };
  });
  // Whatever rounding left over goes to the slots with room for it.
  for (const s of out) {
    if (left <= 0) break;
    const room = s.tracked - s.active;
    const add = Math.min(room, left);
    s.active += add;
    left -= add;
    s.activity = Math.round((s.active / s.tracked) * 100);
  }
  return out;
}

/** Screenshots in a slot at a frequency (shots in every ten minutes; 0.5 = one in twenty). */
export const shotsIn = (s: Slot, perTen: number) => Math.max(0, Math.round((s.tracked / 10) * perTen));

/** A day's screenshots at a frequency. */
export const shotsOf = (d: WorkDay, perTen: number) => slotsOf(d).reduce((a, s) => a + shotsIn(s, perTen), 0);

/** IDEEZA's own screens, as the pictures a screenshot of someone's work shows. */
const SCREENS: Readonly<Record<string, readonly string[]>> = {
  pcb: ["/landing/real/board.webp", "/landing/real/schematic.webp", "/landing/real/mfg-design.webp"],
  code: ["/landing/real/code.webp", "/landing/real/ui-engineer.webp"],
  "3d": ["/landing/real/model.webp", "/landing/real/mfg-production.webp"],
  design: ["/landing/real/ui-ai.webp", "/landing/real/ui-market.webp", "/landing/real/ui-ownership.webp", "/landing/real/idea.webp"],
  dev: ["/landing/real/code.webp", "/landing/real/ui-ai.webp", "/landing/real/ui-freelance.webp"],
  engineering: ["/landing/real/schematic.webp", "/landing/real/board.webp", "/landing/real/model.webp"],
  office: ["/landing/real/ui-mfg.webp", "/landing/real/mfg-quotes.webp", "/landing/real/market.webp", "/landing/real/mfg-choose.webp"],
};

/** What a person mostly works on, for their screens and apps. */
export function workKindOf(m: Pick<StaffMember, "crafts" | "department">): string {
  if (m.crafts.length) return m.crafts[0];
  if (m.department === "UX Design") return "design";
  if (m.department === "Frontend Development" || m.department === "Backend Development") return "dev";
  if (m.department === "Engineering") return "engineering";
  return "office";
}

/** The picture of a slot's screenshot. */
export function screenOf(kind: string, id: string, day: DayKey, slotFrom: number): string {
  const list = SCREENS[kind] ?? SCREENS.office;
  return list[Math.floor(unit(`screen:${id}:${day}:${Math.floor(slotFrom / 60)}`) * list.length)];
}

// ── Apps and sites ───────────────────────────────────────────────────────────

export type AppUse = { name: string; icon: string; minutes: number; share: number };

/** Each kind of work's apps (name, icon key, usual share of the day) — the browser is always one. */
const APPS: Readonly<Record<string, readonly [string, string, number][]>> = {
  pcb: [["IDEEZA PCB Editor", "pcb", 40], ["IDEEZA Schematic", "schematic", 18], ["Browser", "browser", 16], ["Team chat", "chat", 9], ["Mail", "mail", 6], ["PDF reader", "pdf", 7], ["Calendar", "calendar", 4]],
  code: [["IDEEZA Code Editor", "code", 42], ["Terminal", "terminal", 14], ["Browser", "browser", 18], ["Team chat", "chat", 9], ["Mail", "mail", 5], ["Serial monitor", "serial", 8], ["Calendar", "calendar", 4]],
  "3d": [["IDEEZA 3D Studio", "cube", 44], ["Slicer", "slicer", 12], ["Browser", "browser", 16], ["Team chat", "chat", 10], ["Mail", "mail", 5], ["IDEEZA PCB Editor", "pcb", 9], ["Calendar", "calendar", 4]],
  design: [["Design tool", "design", 44], ["IDEEZA Web App", "ideeza", 14], ["Browser", "browser", 16], ["Team chat", "chat", 11], ["Mail", "mail", 6], ["Image editor", "image", 5], ["Calendar", "calendar", 4]],
  dev: [["Code editor", "code", 44], ["Terminal", "terminal", 14], ["Browser", "browser", 18], ["Team chat", "chat", 10], ["Mail", "mail", 5], ["API client", "api", 5], ["Calendar", "calendar", 4]],
  engineering: [["IDEEZA PCB Editor", "pcb", 30], ["Circuit simulator", "simulator", 18], ["Browser", "browser", 18], ["Team chat", "chat", 10], ["Mail", "mail", 7], ["IDEEZA 3D Studio", "cube", 12], ["Calendar", "calendar", 5]],
  office: [["Spreadsheet", "sheet", 30], ["Documents", "doc", 18], ["Browser", "browser", 20], ["Team chat", "chat", 12], ["Mail", "mail", 12], ["IDEEZA Admin", "ideeza", 4], ["Calendar", "calendar", 4]],
};

/** Each kind of work's sites in the browser. */
const SITES: Readonly<Record<string, readonly string[]>> = {
  pcb: ["ideeza.com/projects", "docs.ideeza.com/pcb", "parts.ideeza.com", "ideeza.com/manufacturing", "status.ideeza.com", "ideeza.com/messages", "help.ideeza.com"],
  code: ["docs.ideeza.com/firmware", "ideeza.com/projects", "parts.ideeza.com", "status.ideeza.com", "ideeza.com/messages", "help.ideeza.com", "ideeza.com/innovations"],
  "3d": ["ideeza.com/projects", "docs.ideeza.com/3d", "ideeza.com/manufacturing", "parts.ideeza.com", "ideeza.com/messages", "help.ideeza.com", "status.ideeza.com"],
  design: ["ideeza.com", "ideeza.com/innovations", "ideeza.com/marketplace", "docs.ideeza.com/design", "ideeza.com/messages", "help.ideeza.com", "status.ideeza.com"],
  dev: ["admin.ideeza.com", "status.ideeza.com", "docs.ideeza.com/api", "ideeza.com", "ideeza.com/messages", "help.ideeza.com", "ideeza.com/marketplace"],
  engineering: ["docs.ideeza.com/pcb", "parts.ideeza.com", "ideeza.com/projects", "ideeza.com/manufacturing", "ideeza.com/messages", "help.ideeza.com", "status.ideeza.com"],
  office: ["admin.ideeza.com", "admin.ideeza.com/finance", "ideeza.com/messages", "docs.ideeza.com", "help.ideeza.com", "ideeza.com", "status.ideeza.com"],
};

/** Split minutes over weights jittered for a day, as whole minutes adding up to the total. */
function splitMinutes(total: number, weights: number[], word: string): number[] {
  const w = weights.map((x, i) => x * (0.7 + 0.6 * unit(`${word}:${i}`)));
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  const out = w.map((x) => Math.floor((total * x) / sum));
  let left = total - out.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i = (i + 1) % out.length, left -= 1) out[i] += 1;
  return out;
}

/** The day's apps, most used first: their minutes add up to the time tracked. */
export function appsOf(d: WorkDay, kind: string): AppUse[] {
  const list = APPS[kind] ?? APPS.office;
  const minutes = splitMinutes(d.worked, list.map((a) => a[2]), `apps:${d.id}:${d.day}`);
  return list
    .map(([name, icon], i) => ({ name, icon, minutes: minutes[i], share: Math.round((minutes[i] / d.worked) * 100) }))
    .sort((a, b) => b.minutes - a.minutes);
}

export type SiteUse = { url: string; minutes: number; share: number };

/** The sites visited in the browser that day: their minutes add up to the browser's. */
export function sitesOf(d: WorkDay, kind: string): SiteUse[] {
  const browser = appsOf(d, kind).find((a) => a.icon === "browser")?.minutes ?? 0;
  const list = SITES[kind] ?? SITES.office;
  const minutes = splitMinutes(browser, list.map((_, i) => 7 - i), `sites:${d.id}:${d.day}`);
  return list
    .map((url, i) => ({ url, minutes: minutes[i], share: browser > 0 ? Math.round((minutes[i] / browser) * 100) : 0 }))
    .filter((s) => s.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

// ── Sums over days ───────────────────────────────────────────────────────────

export type Totals = { worked: number; active: number; neutral: number; idle: number; days: number };
const ZERO: Totals = { worked: 0, active: 0, neutral: 0, idle: 0, days: 0 };
export const addTotals = (a: Totals, d: Pick<WorkDay, "worked" | "active" | "neutral" | "idle">): Totals => ({
  worked: a.worked + d.worked,
  active: a.active + d.active,
  neutral: a.neutral + d.neutral,
  idle: a.idle + d.idle,
  days: a.days + 1,
});

/** One person's tracked time between two days (inclusive). */
export function totalsOf(id: string, from: DayKey, to: DayKey): Totals {
  let t = ZERO;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const w = workDayOf(id, d);
    if (w) t = addTotals(t, w);
  }
  return t;
}

/** A month's tracked time for one person (cached): sums the payslip's hours. */
const monthTotals = new Map<string, Totals>();
export function monthTotalsOf(id: string, m: MonthKey): Totals {
  const key = `${id}:${m}`;
  const hit = monthTotals.get(key);
  if (hit) return hit;
  const t = totalsOf(id, monthStartOf(m), monthEndOf(m));
  monthTotals.set(key, t);
  return t;
}

/** Everyone's tracked time on a day (cached), with how many worked and how many office hours were due. */
export type DayTotals = Totals & { people: number; office: number };
const dayTotals = new Map<DayKey, DayTotals>();
export function dayTotalsOf(day: DayKey): DayTotals {
  const hit = dayTotals.get(day);
  if (hit) return hit;
  let t: DayTotals = { ...ZERO, people: 0, office: 0 };
  if (isWorkday(day))
    for (const m of staffOn(day).members) {
      if (m.joined > day || (m.left && m.left < day)) continue;
      const plan = dayPlanOf(m.id, day);
      if (!plan) continue;
      t = { ...t, office: t.office + WORKED_MINUTES.full };
      const w = workDayOf(m.id, day);
      if (w) t = { ...addTotals(t, w), people: t.people + 1, office: t.office };
    }
  dayTotals.set(day, t);
  return t;
}

// ── Words ────────────────────────────────────────────────────────────────────

/** "09:56 AM" from minutes after midnight. */
export function clockOf(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const mm = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "10:00 am" (the Screen Tracker's lower-case times). */
export const clockLowerOf = (min: number) => clockOf(min).toLowerCase();

/** "10h 26m" from minutes ("0h 00m" for none). */
export function hoursOf(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min - h * 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** "28 Minutes", "1 Minute". */
export const minutesWords = (min: number) => `${min} ${min === 1 ? "Minute" : "Minutes"}`;

/** Minutes after midnight now, in this browser's clock. */
export function nowMinutes(at: number = Date.now()): number {
  const d = new Date(at);
  return d.getHours() * 60 + d.getMinutes();
}

export type { Craft };

/** Everyone's working days between two days by what they were: worked (full, late or half), paid leave,
 *  unpaid leave — the Dashboard's Employee Activity (Present, On Leave, Absent). */
export function presenceOf(from: DayKey, to: DayKey): { present: number; leave: number; absent: number } {
  let present = 0;
  let leave = 0;
  let absent = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!isWorkday(d)) continue;
    for (const m of staffOn(d).members) {
      const plan = dayPlanOf(m.id, d);
      if (!plan) continue;
      if (plan.kind !== "leave") present += 1;
      else if (plan.leave === "unpaid") absent += 1;
      else leave += 1;
    }
  }
  return { present, leave, absent };
}
