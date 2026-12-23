// The work of the panel's sample service providers: every job a sample freelancer was paid for and every
// order a sample manufacturer finished on IDEEZA since it opened, each on its day. One set for every page:
// Service Providers' details (lifetime), Service Provider Analytics' Top tables (a period), and Income
// Sources › Service Providers (the freelancers' jobs are rows of its days' payments, and their histories).
//
// Prototype only. The lifetime figures are the creator side's own: a freelancer's profile (jobs completed,
// earned, member since) and a manufacturer's card (orders done, at the average budget of its orders on
// Users › Orders). People may have joined before the platform's sample counts begin (LAUNCH): what they did
// before is in their lifetime figures only, by the share of their time here. The jobs since launch have fixed
// days, so a period is the jobs in it and never adds up to more than a lifetime. The creator side's figures
// are reached on the sample day; those still working go on at their own pace after it.
//
// Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey, type DayRange } from "../blog/date-range";
import { FREELANCERS } from "../freelance/people";
import { PROFILES } from "../freelance/profile-data";
import { MANUFACTURERS } from "../manufacturing/manufacturers";
import { dayValue, LAUNCH, unit, type MetricKey } from "./dashboard-data";
import { EMPTY_ORDERS, ordersOf } from "./orders";
import { SAMPLE_ANCHOR } from "./sample-day";

export type WorkerKind = "freelancer" | "manufacturer";

/** Two freelancers and two manufacturers creators can't find any more, with what they did until then
 *  (Service Providers lists them as suspended or closed). */
export type FormerWorker = { id: string; kind: WorkerKind; name: string; contact?: string; role?: string; tone: string; joined: DayKey; until: DayKey; completed: number; earned: number };
export const FORMER_WORKERS: readonly FormerWorker[] = [
  { id: "sp-victor-hale", kind: "freelancer", name: "Victor Hale", role: "Embedded Developer", tone: "var(--color-teal-600)", joined: "2025-04-17", until: "2026-11-28", completed: 19, earned: 14_300 },
  { id: "sp-nordic-proto", kind: "manufacturer", name: "Nordic Proto Works", contact: "Ingrid Solberg", tone: "var(--color-orange-600)", joined: "2025-03-09", until: "2026-12-02", completed: 210, earned: 612_400 },
  { id: "sp-leah-brooks", kind: "freelancer", name: "Leah Brooks", role: "Hardware Reviewer", tone: "var(--color-violet-500)", joined: "2025-06-02", until: "2026-11-30", completed: 6, earned: 8_950 },
  { id: "sp-gulf-circuits", kind: "manufacturer", name: "Gulf Circuits LLC", contact: "Omar Haddad", tone: "var(--color-gray-600)", joined: "2025-05-21", until: "2026-12-04", completed: 130, earned: 338_200 },
];

/** The day a sample provider joined IDEEZA: a freelancer's "Member since", a manufacturer's own day in
 *  IDEEZA's first months. The Joining date on Service Providers, and (never before launch) the day of their
 *  agreement pack on Documents and of a manufacturer's first verified capability. */
export function joinedOnOf(id: string): DayKey {
  const f = FREELANCERS.find((x) => x.id === id);
  if (f) return dayKey(f.memberSince);
  return FORMER_WORKERS.find((x) => x.id === id)?.joined ?? addDays(LAUNCH, 3 + Math.floor(unit(`${id}:joined`) * 200));
}

/** What is on IDEEZA's record of them starts here: the day they joined, or their first days on it for those
 *  who were members before launch. */
export function recordStartOf(id: string): DayKey {
  const joined = joinedOnOf(id);
  return joined >= LAUNCH ? joined : addDays(LAUNCH, 3 + Math.floor(unit(`${id}:record`) * 20));
}

/** `ends`: their last day here; null for those still working. */
type Worker = { id: string; kind: WorkerKind; joined: DayKey; until: DayKey; ends: DayKey | null; completed: number; earned: number };

let WORKERS: Map<string, Worker> | null = null;
function workers(): Map<string, Worker> {
  if (WORKERS) return WORKERS;
  const orders = ordersOf(EMPTY_ORDERS, SAMPLE_ANCHOR);
  const meanOf = (rows: typeof orders) => rows.reduce((a, o) => a + o.budgetCents, 0) / Math.max(1, rows.length) / 100;
  const overall = meanOf(orders);
  const all: Worker[] = [
    ...FREELANCERS.map((f) => ({ id: f.id, kind: "freelancer" as const, joined: joinedOnOf(f.id), until: SAMPLE_ANCHOR, ends: null, completed: PROFILES[f.id]?.jobsCompleted ?? f.reviews, earned: Math.round(f.earned / 100) })),
    ...MANUFACTURERS.map((m) => {
      const theirs = orders.filter((o) => o.provider.id === m.id);
      return { id: m.id, kind: "manufacturer" as const, joined: joinedOnOf(m.id), until: SAMPLE_ANCHOR, ends: null, completed: m.ordersDone, earned: Math.round(m.ordersDone * (theirs.length ? meanOf(theirs) : overall)) };
    }),
    ...FORMER_WORKERS.map(({ id, kind, joined, until, completed, earned }) => ({ id, kind, joined, until, ends: until, completed, earned })),
  ];
  return (WORKERS = new Map(all.map((w) => [w.id, w])));
}

/** Everything a sample provider did and was paid (whole dollars) on IDEEZA by a day, before launch too: the
 *  creator side's own figures on the sample day. */
export function lifetimeOf(id: string, today: DayKey = SAMPLE_ANCHOR): { completed: number; earned: number } {
  const w = workers().get(id);
  if (!w) return { completed: 0, earned: 0 };
  const since = workIn(id, { from: addDays(w.until, 1), to: today });
  return { completed: w.completed + since.completed, earned: w.earned + since.earned };
}
export const lifetimeEarnedOf = (id: string, today: DayKey = SAMPLE_ANCHOR): number => lifetimeOf(id, today).earned;

/** How far on their work is laid out. */
const HORIZON: DayKey = addDays(SAMPLE_ANCHOR, 731);

const daysBetween = (a: DayKey, b: DayKey) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** One day's finished work: how many jobs or orders, and the dollars paid for them. */
export type WorkDay = { day: DayKey; completed: number; earned: number };

/** What was done since launch, of a lifetime: the share of their days here that came after it. */
function sinceLaunchOf(w: Worker): { completed: number; earned: number } {
  if (w.joined >= LAUNCH) return { completed: w.completed, earned: w.earned };
  const share = daysBetween(LAUNCH, w.until) / daysBetween(w.joined, w.until);
  return { completed: Math.round(w.completed * share), earned: Math.round(w.earned * share) };
}

/** A freelancer's jobs: spread over their time here, a job a day, each paid its own size, then on at the
 *  same pace. */
function jobsOf(w: Worker): WorkDay[] {
  const { completed, earned } = sinceLaunchOf(w);
  const from = addDays(recordStartOf(w.id), 5);
  const span = Math.max(1, daysBetween(from, w.until));
  const sizeOf = (i: number) => 0.5 + unit(`${w.id}:job:${i}:size`);
  const all = Array.from({ length: completed }, (_, i) => sizeOf(i)).reduce((a, x) => a + x, 0);
  const dayOf = (i: number) => addDays(from, Math.floor(((i + unit(`${w.id}:job:${i}:day`)) / completed) * span));
  const out: WorkDay[] = [];
  let paid = 0;
  let upTo = 0;
  for (let i = 0; i < completed; i++) {
    upTo += sizeOf(i);
    const next = i === completed - 1 ? earned : Math.round((earned * upTo) / all);
    out.push({ day: dayOf(i), completed: 1, earned: next - paid });
    paid = next;
  }
  for (let i = completed; !w.ends; i++) {
    const day = addDays(dayOf(i), 1);
    if (day > HORIZON) break;
    out.push({ day, completed: 1, earned: Math.round((earned * sizeOf(i)) / all) });
  }
  return out;
}

/** A manufacturer's finished orders: its share of the platform's own day, so it is never more than all of them. */
function ordersDoneOf(w: Worker): WorkDay[] {
  const { completed, earned } = sinceLaunchOf(w);
  const last = w.ends ?? HORIZON;
  const days: DayKey[] = [];
  for (let d = addDays(recordStartOf(w.id), 5); d <= last; d = addDays(d, 1)) days.push(d);
  const parts = (total: number, key: MetricKey) => {
    const values = days.map((d) => dayValue(key, d, last));
    const all = values.reduce((a, v, i) => a + (days[i] <= w.until ? v : 0), 0);
    let run = 0;
    let given = 0;
    return values.map((v) => {
      run += v;
      const next = Math.round((total * run) / all);
      const part = next - given;
      given = next;
      return part;
    });
  };
  const n = parts(completed, "ordersComplete");
  const money = parts(earned, "mfgEarning");
  // A day with no finished order has no money: it is paid with the next one (with the last one on the day
  // the lifetime figures are reached).
  let held = 0;
  const out: WorkDay[] = [];
  days.forEach((day, i) => {
    held += money[i];
    if (n[i]) {
      out.push({ day, completed: n[i], earned: held });
      held = 0;
    } else if (day === w.until && held && out.length) {
      out[out.length - 1].earned += held;
      held = 0;
    }
  });
  return out;
}

const WORK = new Map<string, readonly WorkDay[]>();
/** A sample provider's work since launch, oldest first (nothing for anyone else). */
export function workOf(id: string): readonly WorkDay[] {
  const hit = WORK.get(id);
  if (hit) return hit;
  const w = workers().get(id);
  const rows = !w ? [] : w.kind === "freelancer" ? jobsOf(w) : ordersDoneOf(w);
  WORK.set(id, rows);
  return rows;
}

/** What a sample provider finished and was paid in a range. */
export function workIn(id: string, r: DayRange): { completed: number; earned: number } {
  const out = { completed: 0, earned: 0 };
  for (const x of workOf(id)) {
    if (x.day < r.from || x.day > r.to) continue;
    out.completed += x.completed;
    out.earned += x.earned;
  }
  return out;
}

/** The sample freelancers in Income Sources' order: the creator side's ten, then the two former ones. */
export const SAMPLE_FREELANCERS: readonly { id: string; name: string; initials: string; email: string | null; role: string; tone: string }[] = [
  ...FREELANCERS.map((f) => ({ id: f.id, name: f.name, initials: f.initials, email: f.email ?? null, role: f.role, tone: f.tone })),
  ...FORMER_WORKERS.filter((x) => x.kind === "freelancer").map((x) => ({
    id: x.id,
    name: x.name,
    initials: x.name
      .split(" ")
      .map((w) => w[0]!)
      .join(""),
    email: null,
    role: x.role ?? "Freelancer",
    tone: x.tone,
  })),
];

let JOBS: Map<DayKey, { n: number; dollars: number }[]> | null = null;
/** The sample freelancers' jobs paid on a day, by their number in SAMPLE_FREELANCERS (Income Sources puts
 *  them among the day's payments). */
export function freelanceJobsOn(day: DayKey): readonly { n: number; dollars: number }[] {
  if (!JOBS) {
    JOBS = new Map();
    SAMPLE_FREELANCERS.forEach((f, n) => {
      for (const x of workOf(f.id)) JOBS!.set(x.day, [...(JOBS!.get(x.day) ?? []), { n, dollars: x.earned }]);
    });
  }
  return JOBS.get(day) ?? [];
}
