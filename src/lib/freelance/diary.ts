// The hourly work diary (C20–C25, D5, Prototype only): no tracker app exists, so every hourly
// order's diary is drawn from its id and the day — the same day always reads the same, and every
// total (the stat cards, This Week · Last Week · Since Start, Dispute Hours, the weekly charge rows)
// adds up the same blocks.
// - A sample order's days are drawn back to its start.
// - A contract you start yourself (owner 2026-11-26: "Hire korle order a data asena"): the sample
//   freelancer starts tracking at the hire, as the other sample moves land on their own (sim.ts) —
//   a 10-minute slot opens at the hire and its screenshot lands TRACK_LAG later, one every 10
//   minutes for a first session of 1½–3 hours; then weekdays between 9 and 5. It never logs before
//   the hire, after the contract ends, past the weekly limit, or manual time while that is off.
// Pure, relative imports.

import { HOUR_MS, addDays, chargeFor, dayStart, feeOf, usd2, weekStart, withFee } from "./money";
import type { Order, Payment } from "./types";

const TEN_MIN = 10 * 60 * 1000;
/** A slot's screenshot lands this long after the slot opens (the first one 12 s after the hire,
 *  as a sample delivery lands 12 s after funding). */
export const TRACK_LAG = 12_000;
/** The hours a working day's blocks may start at. */
const WORK_HOURS = [9, 10, 11, 13, 14, 15, 16] as const;

export type DiaryCell = { at: number; activity: number; shot: number };
/** One hour session of the diary (its start is its id). `live`: still being tracked (the first
 *  session's current hour), so it can't be reviewed yet. */
export type DiaryHour = { start: number; kind: "tracked" | "manual"; memo: string; cells: DiaryCell[]; live?: true };

const MEMOS: readonly string[] = [
  "Routing the power plane and checking return paths",
  "Placing the MCU and decoupling capacitors",
  "Reviewing the BOM against stock at two suppliers",
  "Writing the sensor driver and its unit tests",
  "Fixing the ground pour clearance errors from DRC",
  "Updating the schematic after your notes",
  "Bring-up notes and a short video of the board",
  "Tidying silkscreen and assembly drawings",
];

const MANUAL_MEMOS: readonly string[] = [
  "Call with the client about the enclosure fit",
  "Bench testing away from the computer",
];

/** A small deterministic generator from a string seed. */
function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Every hourly order has a diary (a sample one, or one the sample freelancer fills from the hire). */
export const hasDiary = (order: Order): boolean => order.payType === "hourly";

/** The blocks logged on `day` (any time in it), up to `now`. */
export function diaryDay(order: Order, day: number, now: number): DiaryHour[] {
  if (!hasDiary(order)) return [];
  if (!order.sample) {
    const start = dayStart(day);
    const week = weekStart(start);
    return liveWeek(order, week, now)[Math.round((start - week) / (24 * HOUR_MS))] ?? [];
  }
  const start = dayStart(day);
  if (start < dayStart(order.createdAt) || start > now) return [];
  const dow = new Date(start).getDay();
  if (dow === 0 || dow === 6) return [];
  if (order.paused && order.endedAt === undefined && start >= dayStart(now)) return [];
  const r = rng(`${order.id}:${start}`);
  const hours = [9, 10, 11, 13, 14, 15, 16].filter(() => r() < 0.62).slice(0, 5);
  const manualAt = r() < 0.35 ? hours[hours.length - 1] : -1;
  const out: DiaryHour[] = [];
  hours.forEach((h, i) => {
    const hourStart = start + h * HOUR_MS;
    const cellsN = i === hours.length - 1 && r() < 0.5 ? 4 : 6;
    if (hourStart + cellsN * 10 * 60 * 1000 > now) return;
    const manual = h === manualAt;
    out.push({
      start: hourStart,
      kind: manual ? "manual" : "tracked",
      memo: manual ? MANUAL_MEMOS[Math.floor(r() * MANUAL_MEMOS.length)] : MEMOS[Math.floor(r() * MEMOS.length)],
      cells: Array.from({ length: cellsN }, (_, c) => ({
        at: hourStart + c * 10 * 60 * 1000,
        activity: manual ? 0 : 40 + Math.floor(r() * 56),
        shot: Math.floor(r() * 6),
      })),
    });
  });
  return out;
}

/**
 * A contract you started: its week's days, Monday first, drawn in order so the weekly limit counts
 * what the earlier days logged.
 */
function liveWeek(order: Order, week: number, now: number): DiaryHour[][] {
  const hireDay = dayStart(order.createdAt);
  const end = order.endedAt ?? Infinity;
  const manualOk = order.hourly?.manualAllowed ?? true;
  const cap = (order.hourly?.weeklyLimit ?? 40) * 60;
  let used = 0;
  const days: DiaryHour[][] = [];
  for (let i = 0; i < 7; i++) {
    const start = addDays(week, i);
    const next = addDays(week, i + 1);
    const out: DiaryHour[] = [];
    days.push(out);
    if (start < hireDay || start > now) continue;
    if (order.paused && start >= dayStart(now)) continue;
    const r = rng(`${order.id}:${start}`);
    if (start === hireDay) {
      // The first session: from the hire, a screenshot every 10 minutes.
      const slots = 9 + Math.floor(r() * 10);
      for (let k = 0; k * 6 < slots; k++) {
        const hourStart = order.createdAt + k * HOUR_MS;
        const memo = MEMOS[Math.floor(r() * MEMOS.length)];
        const cells: DiaryCell[] = [];
        let waiting = false;
        for (let c = 0; c < 6 && k * 6 + c < slots; c++) {
          const at = hourStart + c * TEN_MIN;
          const activity = 40 + Math.floor(r() * 56);
          const shot = Math.floor(r() * 6);
          if (at + TRACK_LAG > now && at < next && at < end && used + 10 <= cap) waiting = true;
          if (at >= next || at >= end || at + TRACK_LAG > now || used + 10 > cap) break;
          cells.push({ at, activity, shot });
          used += 10;
        }
        if (cells.length) out.push({ start: hourStart, kind: "tracked", memo, cells, ...(waiting ? { live: true as const } : null) });
      }
      continue;
    }
    // A later weekday: blocks between 9 and 5, each shown once its last slot has passed.
    const dow = new Date(start).getDay();
    if (dow === 0 || dow === 6) continue;
    const hours = WORK_HOURS.filter(() => r() < 0.62).slice(0, 5);
    const wantsManual = r() < 0.35;
    const manualAt = manualOk && wantsManual ? hours[hours.length - 1] : -1;
    for (let j = 0; j < hours.length; j++) {
      const hourStart = start + hours[j] * HOUR_MS;
      const cellsN = j === hours.length - 1 && r() < 0.5 ? 4 : 6;
      const manual = hours[j] === manualAt;
      const memo = manual ? MANUAL_MEMOS[Math.floor(r() * MANUAL_MEMOS.length)] : MEMOS[Math.floor(r() * MEMOS.length)];
      const cells: DiaryCell[] = Array.from({ length: cellsN }, (_, c) => ({
        at: hourStart + c * TEN_MIN,
        activity: manual ? 0 : 40 + Math.floor(r() * 56),
        shot: Math.floor(r() * 6),
      }));
      if (hourStart + cellsN * TEN_MIN > now || hourStart + cellsN * TEN_MIN > end || used + cellsN * 10 > cap) continue;
      out.push({ start: hourStart, kind: manual ? "manual" : "tracked", memo, cells });
      used += cellsN * 10;
    }
  }
  return days;
}

/**
 * When a contract you started next logs something (the page wakes then), or null: the first
 * session's next screenshot, or on a later weekday the next 10-minute mark between 9 and 5.
 */
export function nextDiaryAt(order: Order, now: number): number | null {
  if (order.payType !== "hourly" || order.sample || order.paused || order.endedAt !== undefined) return null;
  let at = Infinity;
  const slots = 9 + Math.floor(rng(`${order.id}:${dayStart(order.createdAt)}`)() * 10);
  const sinceFirst = now - (order.createdAt + TRACK_LAG);
  const k = sinceFirst < 0 ? 0 : Math.floor(sinceFirst / TEN_MIN) + 1;
  if (k < slots) at = order.createdAt + TRACK_LAG + k * TEN_MIN;
  const today = dayStart(now);
  const dow = new Date(today).getDay();
  if (today > dayStart(order.createdAt) && dow !== 0 && dow !== 6) {
    const mark = Math.floor(now / TEN_MIN) * TEN_MIN + TEN_MIN;
    if (mark >= today + 9 * HOUR_MS && mark <= today + 17 * HOUR_MS) at = Math.min(at, mark);
  }
  return at === Infinity ? null : at;
}

export const blockMinutes = (h: DiaryHour): number => h.cells.length * 10;

// ─────────────────────────── review: each hour session ───────────────────────────
// The plan's hourly order: "Charged weekly for hours approved Mon–Wed". Each hour session of the
// diary waits for you (pending review): you approve it, or dispute it (Dispute Hours, IDEEZA's
// review team decides). A session you leave is approved on its own once the Wednesday after its
// week ends. Approving pays nothing: the week's charge row does (weeklyCharges), and a disputed
// session is held out of it until IDEEZA decides.

/** When a week's sessions you left are approved on their own: the end of the Wednesday after it. */
export const autoApproveAt = (week: number): number => addDays(week, 10);

export type SessionState = "live" | "pending" | "approved" | "disputed" | "auto";

/** Where one session stands: still being tracked, waiting for you, approved by you, disputed, or
 *  approved on its own. */
export function sessionStateOf(order: Order, block: DiaryHour, now: number): SessionState {
  if (block.live) return "live";
  const review = order.hourly?.reviews?.[String(block.start)];
  if (review) return review.state;
  return autoApproveAt(weekStart(block.start)) <= now ? "auto" : "pending";
}

/** Every logged session of a week, visible by `now`. */
function weekBlocks(order: Order, week: number, now: number): DiaryHour[] {
  const out: DiaryHour[] = [];
  for (let i = 0; i < 7; i++) out.push(...diaryDay(order, addDays(week, i), now));
  return out;
}

/**
 * The sessions waiting for your review (oldest first), their minutes, and when the earliest of
 * them is approved on its own. All 0 / empty when nothing waits.
 */
export function pendingReview(order: Order, now: number): { minutes: number; sessions: number[]; blocks: DiaryHour[]; autoAt: number } {
  const blocks: DiaryHour[] = [];
  let autoAt = Infinity;
  if (order.payType === "hourly") {
    const thisWeek = weekStart(now);
    for (let w = weekStart(order.createdAt); w <= thisWeek; w = addDays(w, 7)) {
      if (autoApproveAt(w) <= now) continue;
      for (const b of weekBlocks(order, w, now)) {
        if (sessionStateOf(order, b, now) !== "pending") continue;
        blocks.push(b);
        autoAt = Math.min(autoAt, autoApproveAt(w));
      }
    }
  }
  const minutes = blocks.reduce((s, b) => s + blockMinutes(b), 0);
  return { minutes, sessions: blocks.map((b) => b.start), blocks, autoAt: blocks.length ? autoAt : 0 };
}

/** "1h 10m at $60/hr = $70.00 · $7.00 platform fee (10%)" (a weekly charge's line; the row's
 *  amount is both: the freelancer gets the hours in full, the fee is added on top). */
export function hoursNoteOf(minutes: number, rate: number): string {
  const hours = chargeFor(minutes, rate);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m at ${usd2(rate).replace(/\.00$/, "")}/hr = ${usd2(hours)} · ${usd2(feeOf(hours))} platform fee (10%)`;
}

/** Minutes on `day`, split tracked / manual. */
export function dayMinutes(order: Order, day: number, now: number): { total: number; tracked: number; manual: number } {
  const blocks = diaryDay(order, day, now);
  const tracked = blocks.filter((b) => b.kind === "tracked").reduce((s, b) => s + blockMinutes(b), 0);
  const manual = blocks.filter((b) => b.kind === "manual").reduce((s, b) => s + blockMinutes(b), 0);
  return { total: tracked + manual, tracked, manual };
}

/** Minutes from `from` (a day) for `days` days. */
export function minutesBetween(order: Order, from: number, days: number, now: number): number {
  let sum = 0;
  for (let i = 0; i < days; i++) sum += dayMinutes(order, addDays(from, i), now).total;
  return sum;
}

/** C29: This Week · Last Week · Since Start, in minutes and what they cost. */
export function hourlyTotals(order: Order, now: number): {
  thisWeek: number;
  lastWeek: number;
  sinceStart: number;
  thisWeekCost: number;
  lastWeekCost: number;
  sinceStartCost: number;
  lastWeekStart: number;
} {
  const rate = order.hourly?.rate ?? 0;
  const thisStart = weekStart(now);
  const lastStart = addDays(thisStart, -7);
  const thisWeek = minutesBetween(order, thisStart, 7, now);
  const lastWeek = minutesBetween(order, lastStart, 7, now);
  const begin = dayStart(order.createdAt);
  const days = Math.max(0, Math.round((dayStart(now) - begin) / (24 * HOUR_MS)) + 1);
  const sinceStart = (order.hourly?.baseMinutes ?? 0) + minutesBetween(order, begin, days, now);
  return {
    thisWeek,
    lastWeek,
    sinceStart,
    thisWeekCost: chargeFor(thisWeek, rate),
    lastWeekCost: chargeFor(lastWeek, rate),
    sinceStartCost: chargeFor(sinceStart, rate),
    lastWeekStart: lastStart,
  };
}

/**
 * An hourly contract's weekly charges, from its diary: each week's logged hours but its disputed
 * sessions (held, named in the note, until IDEEZA decides), the running week In Progress, an ended
 * week Scheduled until it is charged once its review (Mon–Wed after it) ends (autoApproveAt), then
 * Done. Records only, as the plan's Payments rows: the demo wallet is not debited weekly. The
 * running week is dated by its last logged screenshot.
 */
export function weeklyCharges(order: Order, now: number, o: { idPrefix: string }): Omit<Payment, "sample">[] {
  const rate = order.hourly?.rate ?? 0;
  const out: Omit<Payment, "sample">[] = [];
  const thisWeek = weekStart(now);
  for (let w = weekStart(order.createdAt); w <= thisWeek; w = addDays(w, 7)) {
    const blocks = weekBlocks(order, w, now);
    const held = blocks.filter((b) => order.hourly?.reviews?.[String(b.start)]?.state === "disputed");
    const heldMinutes = held.reduce((s, b) => s + blockMinutes(b), 0);
    const cells = blocks.filter((b) => !held.includes(b)).flatMap((b) => b.cells);
    const minutes = cells.length * 10;
    if (!minutes && !heldMinutes) continue;
    const running = w === thisWeek;
    const chargeDay = autoApproveAt(w);
    const label = new Date(w).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const lastAt = cells.reduce((m, c) => Math.max(m, c.at), w);
    out.push({
      id: `${o.idPrefix}${order.id}-${w}`,
      at: running ? lastAt : chargeDay,
      orderId: order.id,
      freelancerId: order.freelancerId,
      type: "hourly",
      status: running ? "inProgress" : chargeDay <= now ? "done" : "scheduled",
      description: `Week of ${label} — ${order.title}`,
      note: `${hoursNoteOf(minutes, rate)}${heldMinutes ? ` · ${Math.floor(heldMinutes / 60)}h ${heldMinutes % 60}m held in a dispute` : ""}`,
      amount: withFee(chargeFor(minutes, rate)),
    });
  }
  return out;
}
