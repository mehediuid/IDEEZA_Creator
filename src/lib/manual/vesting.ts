// Vesting an Owner's share (owner, 2026-12-13; the old Figma's "Enable Vesting" + a date per part +
// "Add Another Vesting"). An Owner can be given their share in parts that become theirs over time:
// 10 % might be 5 % after 3 months and the other 5 % 3 months after that. Each part counts from the
// day they were added (the contributor's `addedAt`), in whole months.
//
// What it changes: the whole share is set aside for them at once (nobody else can be given it, and
// it can't be sold), but a part only counts as theirs from its date. Until then a sale pays that
// part to you (payout.ts shareOfSale reads `vestedShareAt`).
//
// Pure, relative imports only, so node:test loads the compiled module.

import { formatDate } from "./project-summary";
import type { Contributor } from "./p2-types";

/** One part: `share` percent becomes theirs `months` whole months after they were added. */
export type VestingPart = { months: number; share: number };
/** Oldest first; the parts add up to the contributor's share. */
export type Vesting = { parts: VestingPart[] };

/** The form's rows, as typed. */
export type VestingRow = { months: string; share: string };

/** The most parts a schedule takes, and the furthest a part can be (10 years). */
export const VESTING_MAX_PARTS = 12;
export const VESTING_MAX_MONTHS = 120;
/** A first part waits this long unless changed: the owner's own example. */
export const VESTING_FIRST_MONTHS = 3;

/** `from` plus `months` calendar months, on the same day (the month's last day when it is shorter). */
export function vestDateOf(from: number, months: number): number {
  const d = new Date(from);
  const day = d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + months, 1, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(day, last));
  return t.getTime();
}

type Vested = Pick<Contributor, "share" | "addedAt" | "vesting">;

/** The parts with their dates, oldest first. */
export function vestingDatesOf(c: Vested): { at: number; share: number; months: number }[] {
  return (c.vesting?.parts ?? []).map((p) => ({ at: vestDateOf(c.addedAt, p.months), share: p.share, months: p.months }));
}

/** How much of their share is theirs at `at`: all of it without vesting, else the parts whose date has come. */
export function vestedShareAt(c: Vested, at: number): number {
  if (!c.vesting?.parts.length) return c.share;
  return vestingDatesOf(c).reduce((sum, p) => (p.at <= at ? sum + p.share : sum), 0);
}

/** "5% on Mar 13, 2027" */
const partWords = (p: { at: number; share: number }) => `${p.share}% on ${formatDate(p.at)}`;

/** The line under an Owner's share: null without vesting. "Vests 5% on Mar 13, 2027 · 5% on Jun 13, 2027",
 *  "5% is theirs · 5% on Jun 13, 2027" once a part has come, "Fully vested" once all have. */
export function vestingLineOf(c: Vested, now: number): string | null {
  const parts = vestingDatesOf(c);
  if (!parts.length) return null;
  const due = parts.filter((p) => p.at > now);
  if (!due.length) return "Fully vested";
  const vested = vestedShareAt(c, now);
  const rest = due.map(partWords).join(" · ");
  return vested > 0 ? `${vested}% is theirs · ${rest}` : `Vests ${rest}`;
}

/** The same line as its pieces, one per line where a table has little room. */
export function vestingLinesOf(c: Vested, now: number): string[] {
  return vestingLineOf(c, now)?.split(" · ") ?? [];
}

/** The form's rows for a contributor's schedule (or a first row holding the whole share). */
export function rowsOf(vesting: Vesting | undefined, share: string): VestingRow[] {
  if (vesting?.parts.length) return vesting.parts.map((p) => ({ months: String(p.months), share: String(p.share) }));
  return [{ months: String(VESTING_FIRST_MONTHS), share }];
}

/** The next row Add another vesting puts in: three months after the last, holding what is still unplaced. */
export function nextRowOf(rows: readonly VestingRow[], share: number): VestingRow {
  const lastMonths = Number(rows[rows.length - 1]?.months) || 0;
  const placed = rows.reduce((sum, r) => sum + (Number(r.share) || 0), 0);
  const left = Math.max(0, share - placed);
  return { months: String(Math.min(VESTING_MAX_MONTHS, lastMonths + VESTING_FIRST_MONTHS)), share: left > 0 ? String(left) : "" };
}

/** The rows checked against the share: the schedule, or the first thing wrong with it, in the form's words. */
export function checkVesting(rows: readonly VestingRow[], share: number): { ok: true; vesting: Vesting } | { ok: false; error: string } {
  if (!rows.length) return { ok: false, error: "Add at least one part, or turn vesting off." };
  const parts: VestingPart[] = [];
  let before = 0;
  for (const r of rows) {
    const months = Number(r.months);
    if (r.months.trim() === "" || !Number.isInteger(months) || months < 1 || months > VESTING_MAX_MONTHS) {
      return { ok: false, error: `Set when each part vests: 1 to ${VESTING_MAX_MONTHS} months after they're added.` };
    }
    if (months <= before) return { ok: false, error: "Each part has to come later than the one before it." };
    const s = Number(r.share);
    if (r.share.trim() === "" || !Number.isFinite(s) || s <= 0) return { ok: false, error: "Give each part a share." };
    if (!Number.isInteger(s)) return { ok: false, error: "Use whole numbers for each part, like 5." };
    parts.push({ months, share: s });
    before = months;
  }
  const total = parts.reduce((sum, p) => sum + p.share, 0);
  if (share > 0 && total !== share) {
    return { ok: false, error: `The parts add up to ${total}%. They need to add up to the ${share}% share.` };
  }
  return { ok: true, vesting: { parts } };
}

/** A stored schedule, or undefined when it isn't one (an old or broken record vests nothing). */
export function normalizeVesting(raw: unknown): Vesting | undefined {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { parts?: unknown }).parts)) return undefined;
  const parts = ((raw as { parts: unknown[] }).parts)
    .filter((p): p is VestingPart => !!p && typeof p === "object" && Number.isInteger((p as VestingPart).months) && Number.isFinite((p as VestingPart).share))
    .map((p) => ({ months: p.months, share: p.share }));
  return parts.length ? { parts } : undefined;
}
