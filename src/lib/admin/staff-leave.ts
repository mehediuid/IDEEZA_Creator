// Members Manage › Leave Request: staff asking for leave, and the decisions on it (Figma Super Admin V2 ›
// Members Manage › Leave 1542:573471).
//
// Prototype only. The requests are the leave on Finance › Payroll's payslips: every run of paid leave
// (sick or casual), every unpaid day and every half day of a month is one request, made
// a little before (sick leave on the morning itself). Those are Approved, so the payslip and the request
// agree. Requests for days still to come are Pending until a decision. A few more were turned down: those
// days were worked (they're not on the payslip). Two steps decide a request: the person's team manager (a
// Super Technician, or the department head), then the Super Admin here. The Super Admin's decision changes the
// days it covers from the day it is made (leaveMovesOf): the calendar, the tracked time and the payslip read
// them. A sample request keeps its number whoever is hired or removed.
// The year's allowance: 14 days of sick leave, 10 of casual leave and 12 half days (counted as half days,
// not days); unpaid leave has none.
// Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey } from "../blog/date-range";
import { unit } from "./dashboard-data";
import { BASE_WORLD, PAID_LEAVE_A_YEAR, employeeIn, employeeOf, isWorkday, monthDaysOf, monthKeyOf, shiftMonthKey, type DayMove, type DayWord, type Employee, type World } from "./payroll";
import { ROLE_TYPE_WORD, staffOn, type RoleType, type StaffWorld } from "./staff";
import { LEAVE_KIND_WORD, type LeaveKind } from "./work-day";

export type LeaveStatus = "pending" | "approved" | "rejected";
export const LEAVE_STATUSES: readonly LeaveStatus[] = ["pending", "approved", "rejected"];
export const LEAVE_STATUS_WORD: Record<LeaveStatus, string> = { pending: "Pending", approved: "Approved", rejected: "Rejected" };

/** Days a year for each kind (null: no allowance). */
export const ALLOWANCE: Record<LeaveKind, number | null> = { ...PAID_LEAVE_A_YEAR, half: 12, unpaid: null };

export type LeaveRequest = {
  id: string;
  member: string;
  kind: LeaveKind;
  from: DayKey;
  to: DayKey;
  /** Working days it covers (a half day counts as one request of half a day). */
  days: number;
  requestedOn: DayKey;
  reason: string;
  attachments: number;
  /** The team manager's step, and the sample's own decision (before the admin's). */
  manager: string | null;
  managerStatus: LeaveStatus;
  status: LeaveStatus;
};

const REASONS: Record<LeaveKind, readonly string[]> = {
  sick: [
    "I have a fever since last night and the doctor asked me to rest.",
    "Food poisoning. I'll be back as soon as I can keep anything down.",
    "Migraine since the morning; I can't look at a screen today.",
    "I have a doctor's appointment and a test I can't move.",
  ],
  casual: [
    "My sister's wedding in Sylhet. I'll hand over my tasks before I go.",
    "Family trip home for a few days. My tasks are up to date.",
    "Moving to a new flat; I need the days to shift everything.",
    "My child's school event and a family visit.",
  ],
  half: [
    "Bank and passport office work in the afternoon.",
    "I need to take my mother to the doctor after lunch.",
    "Picking up my visa documents; back online in the evening.",
  ],
  unpaid: ["Extra days for a family matter after my casual leave ran out.", "Personal reasons. I'd rather not say, but it can't wait."],
};

const pick = <T>(list: readonly T[], word: string): T => list[Math.floor(unit(word) * list.length)];

/** The day before a day that's a working day (for when someone asked). */
function workdayBefore(day: DayKey, n: number): DayKey {
  let d = day;
  let left = n;
  while (left > 0) {
    d = addDays(d, -1);
    if (isWorkday(d)) left -= 1;
  }
  return d;
}

/** A request before it has a number, and the day it would have been asked for if they had been here then
 *  (the order the numbers are given in). */
type Asked = Omit<LeaveRequest, "id"> & { order: DayKey };

/** Who decides first: the lead of the team they were in when they asked (nobody over a lead themselves). */
function managerFor(staff: StaffWorld, member: string, day: DayKey): string | null {
  const team = staff.teamOn(member, day);
  const manager = team ? staff.managerOn(team, day) : null;
  return manager && manager !== member ? manager : null;
}

function requestOf(e: Employee, kind: LeaveKind, days: DayKey[], today: DayKey, staff: StaffWorld, extra = false): Asked {
  const from = days[0];
  const to = days[days.length - 1];
  const word = `${e.id}:${from}:${kind}`;
  const ahead = kind === "sick" ? 0 : kind === "half" ? 1 + Math.floor(unit(`ahead:${word}`) * 3) : kind === "casual" ? 3 + Math.floor(unit(`ahead:${word}`) * 12) : 2 + Math.floor(unit(`ahead:${word}`) * 6);
  const order = ahead === 0 ? from : workdayBefore(from, ahead);
  // Nobody asks before they have joined.
  const requestedOn = order < e.joined ? e.joined : order;
  const manager = managerFor(staff, e.id, requestedOn);
  let status: LeaveStatus;
  let managerStatus: LeaveStatus;
  if (extra) {
    status = "rejected";
    managerStatus = unit(`mgr:${word}`) < 0.5 ? "rejected" : "approved";
  } else if (from > today && today.slice(0, 7) !== from.slice(0, 7) && requestedOn >= addDays(today, -6)) {
    status = "pending";
    managerStatus = unit(`mgr:${word}`) < 0.6 ? "approved" : "pending";
  } else {
    status = "approved";
    managerStatus = "approved";
  }
  return {
    member: e.id,
    kind,
    from,
    to,
    days: kind === "half" ? 0.5 : days.length,
    requestedOn,
    order,
    reason: pick(REASONS[kind], `reason:${word}`),
    attachments: kind === "sick" ? (unit(`files:${word}`) < 0.7 ? 1 + Math.floor(unit(`files-n:${word}`) * 3) : 0) : unit(`files:${word}`) < 0.15 ? 1 : 0,
    manager,
    managerStatus: manager === null ? "approved" : managerStatus,
    status,
  };
}

/** One person's requests from the day they joined to next month's: those already made. */
function askedBy(e: Employee, today: DayKey, staff: StaffWorld): Asked[] {
  const out: Asked[] = [];
  const last = shiftMonthKey(monthKeyOf(today), 1);
  for (let mk = monthKeyOf(e.joined); mk <= last; mk = shiftMonthKey(mk, 1)) {
    if (e.left && mk > monthKeyOf(e.left)) break;
    const runs: { kind: LeaveKind; days: DayKey[] }[] = [];
    const worked: DayKey[] = [];
    for (const [day, word] of [...monthDaysOf(e, mk)].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      if (word === "full" || word === "late") worked.push(day);
      else {
        const prev = runs[runs.length - 1];
        if ((word === "sick" || word === "casual") && prev && prev.kind === word) prev.days.push(day);
        else runs.push({ kind: word, days: [day] });
      }
    }
    for (const x of runs) out.push(requestOf(e, x.kind, x.days, today, staff));
    // Now and then a request that was turned down: that day was worked.
    if (worked.length && unit(`turned-down:${e.id}:${mk}`) < 0.06) {
      const day = worked[Math.floor(unit(`turned-down-day:${e.id}:${mk}`) * worked.length)];
      if (day <= addDays(today, 30)) out.push(requestOf(e, unit(`turned-down-kind:${e.id}:${mk}`) < 0.5 ? "casual" : "half", [day], today, staff, true));
    }
  }
  // A request is there once it was made: nobody has asked yet for sick leave still to come.
  return out.filter((r) => r.requestedOn <= today).sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

function numbered(asked: Asked, id: string): LeaveRequest {
  const r: LeaveRequest & { order?: DayKey } = { ...asked, id };
  delete r.order;
  return r;
}
const newestFirst = (list: LeaveRequest[]) => list.sort((a, b) => (a.requestedOn > b.requestedOn ? -1 : a.requestedOn < b.requestedOn ? 1 : a.id > b.id ? -1 : 1));

const cache = new WeakMap<World, { today: DayKey; list: LeaveRequest[] }>();

/** Every leave request from launch to next month's, newest first: the samples', less what someone removed
 *  here won't take any more, and those of the people hired here. */
export function leaveRequestsOf(today: DayKey, w: World = BASE_WORLD): LeaveRequest[] {
  const hit = cache.get(w);
  if (hit && hit.today === today) return hit.list;
  const staff = staffOn(today, w);
  let list: LeaveRequest[];
  if (w === BASE_WORLD) {
    const made = w.employees.flatMap((e) => askedBy(e, today, staff));
    made.sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : a.from < b.from ? -1 : a.from > b.from ? 1 : a.member < b.member ? -1 : a.member > b.member ? 1 : 0));
    list = made.map((r, i) => numbered(r, `LV-${String(i + 1).padStart(5, "0")}`));
  } else {
    list = [];
    for (const r of leaveRequestsOf(today)) {
      const left = employeeIn(w, r.member)?.left;
      if (left && (r.from > left || r.requestedOn > left)) continue;
      const manager = managerFor(staff, r.member, r.requestedOn);
      const cut = left && r.to > left ? { to: left, days: workdaysOf(r.from, left).length } : {};
      list.push({ ...r, ...cut, manager, managerStatus: manager === null ? "approved" : r.managerStatus });
    }
    for (const e of w.employees) {
      if (employeeOf(e.id)) continue;
      askedBy({ ...e, left: null }, today, staff).forEach((r, i) => {
        if (!e.left || (r.from <= e.left && r.requestedOn <= e.left)) list.push(numbered(r, `LV-${e.id.slice(4)}${String(i + 1).padStart(2, "0")}`));
      });
    }
  }
  newestFirst(list);
  cache.set(w, { today, list });
  return list;
}

function workdaysOf(from: DayKey, to: DayKey): DayKey[] {
  const out: DayKey[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (isWorkday(d)) out.push(d);
  return out;
}

/** Days of one kind someone had taken in a year before a request (approved requests that started earlier),
 *  and the days left of the year's allowance. */
export function balanceOf(all: LeaveRequest[], r: Pick<LeaveRequest, "member" | "kind" | "from" | "id">, statusOf: (x: LeaveRequest) => LeaveStatus): { used: number; left: number | null } {
  const year = r.from.slice(0, 4);
  let used = 0;
  for (const x of all) {
    if (x.member !== r.member || x.kind !== r.kind || x.id === r.id || x.from.slice(0, 4) !== year || x.from >= r.from) continue;
    if (statusOf(x) !== "approved") continue;
    // Half days are counted as half days (the allowance is 12 of them), the rest in days.
    used += x.kind === "half" ? 1 : x.days;
  }
  const allowance = ALLOWANCE[r.kind];
  return { used, left: allowance === null ? null : Math.max(0, allowance - used) };
}

export const leaveKindWord = (k: LeaveKind) => LEAVE_KIND_WORD[k];
export const roleWord = (t: RoleType) => ROLE_TYPE_WORD[t];

/** "6 May 2025 To 10 May 2025" or one day. */
export function leaveDatesWords(r: Pick<LeaveRequest, "from" | "to">, dayWords: (d: DayKey) => string): string {
  return r.from === r.to ? dayWords(r.from) : `${dayWords(r.from)} To ${dayWords(r.to)}`;
}

// ── The admin's decisions (this browser) ─────────────────────────────────────

export type LeaveStore = { v: 1; decisions: Record<string, { status: LeaveStatus; at: number }>; deleted: string[] };
export const LEAVE_KEY = "ideeza:admin:members:leave";
export const EMPTY_LEAVE: LeaveStore = { v: 1, decisions: {}, deleted: [] };

export function leaveStoreOf(raw: unknown): LeaveStore {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return EMPTY_LEAVE;
  const r = raw as Record<string, unknown>;
  const decisions: LeaveStore["decisions"] = {};
  if (r.decisions && typeof r.decisions === "object")
    for (const [k, v] of Object.entries(r.decisions as Record<string, unknown>)) {
      const d = v as { status?: unknown; at?: unknown };
      if (d && (d.status === "approved" || d.status === "rejected" || d.status === "pending") && typeof d.at === "number") decisions[k] = { status: d.status, at: d.at };
    }
  const deleted = Array.isArray(r.deleted) ? r.deleted.filter((x): x is string => typeof x === "string") : [];
  return { v: 1, decisions, deleted };
}

/** A request's status with the admin's decision on top. */
export const statusIn = (s: LeaveStore, r: LeaveRequest): LeaveStatus => s.decisions[r.id]?.status ?? r.status;

export const decided = (s: LeaveStore, id: string, status: LeaveStatus, at: number): LeaveStore => ({ ...s, decisions: { ...s.decisions, [id]: { status, at } } });
export const withoutRequest = (s: LeaveStore, id: string): LeaveStore => ({ ...s, deleted: s.deleted.includes(id) ? s.deleted : [...s.deleted, id] });

/** The days the Super Admin's decisions changed, by person: leave turned down is worked, a request approved
 *  after all is leave, each from the day it was decided (a day already gone stays as it was). `w` is
 *  Payroll's world without these. */
export function leaveMovesOf(s: LeaveStore, today: DayKey, w: World = BASE_WORLD): Map<string, Map<DayKey, DayMove>> {
  const out = new Map<string, Map<DayKey, DayMove>>();
  if (Object.keys(s.decisions).length === 0) return out;
  for (const r of leaveRequestsOf(today, w)) {
    const d = s.decisions[r.id];
    if (!d || d.status === r.status || d.status === "pending") continue;
    // Leave not decided yet is already kept free for them: approving it changes nothing.
    if (d.status === "approved" && r.status !== "rejected") continue;
    const e = employeeIn(w, r.member);
    if (!e) continue;
    const decidedOn = dayKey(d.at);
    for (const day of workdaysOf(r.from > decidedOn ? r.from : decidedOn, r.to)) {
      const was = monthDaysOf({ ...e, left: null }, monthKeyOf(day)).get(day);
      if (!was) continue;
      const now: DayWord = d.status === "approved" ? r.kind : "full";
      const mine = out.get(r.member) ?? new Map<DayKey, DayMove>();
      mine.set(day, { was, now });
      out.set(r.member, mine);
    }
  }
  return out;
}

/** Why an action can't be taken on a request now (null when it can). */
export function decisionHoldOf(s: LeaveStore, r: LeaveRequest, action: "approve" | "reject", today: DayKey): string | null {
  const status = statusIn(s, r);
  if (action === "approve" && status === "approved") return "This request is approved already.";
  if (action === "reject" && status === "rejected") return "This request is rejected already.";
  if (action === "reject" && status === "approved" && r.to < today) return "These days have passed: the leave was taken.";
  if (action === "approve" && r.to < today) return "These days have passed: they were worked.";
  return null;
}
