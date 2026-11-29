// The hourly order screens' small rules (C20–C26, C29–C31, C40): which day the work diary opens
// on, the time zones it can be written in, how logged time reads, and how the typed numbers of
// Change Limit are read. Pure, relative imports.

import { diaryDay } from "./diary";
import { addDays, dayStart } from "./money";
import { zoneOffsetOf } from "../people/time-zones";
import type { Order } from "./types";

/** How far back the diary looks for the last day with logged time. */
const LOOKBACK_DAYS = 21;

/** C20: the diary opens on the newest day with logged time (today when nothing is logged in the
 *  last three weeks, or the contract started today). */
export function latestLoggedDay(order: Order, now: number): number {
  const today = dayStart(now);
  const first = dayStart(order.createdAt);
  for (let i = 0; i < LOOKBACK_DAYS; i++) {
    const day = addDays(today, -i);
    if (day < first) break;
    if (diaryDay(order, day, now).length) return day;
  }
  return today;
}

/** A few zones anyone hiring is likely to want, after your own (C20). */
export const COMMON_ZONES: readonly string[] = [
  "UTC",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Singapore",
  "Asia/Tokyo",
  "America/New_York",
  "America/Los_Angeles",
];

export type ZoneChoice = { value: string; label: string; sub: string };

/**
 * C20's Time Zone choices: your own zone first — `own.value` is what the formatter takes (the
 * app's zone, or "device" while it follows this device) and `own.zone` its IANA name — then the
 * common zones. Each reads "(GMT+6)" as the Figma writes it, with the zone's name under it.
 */
export function diaryZoneChoices(own: { value: string; zone: string | null; device: boolean }, at: number): ZoneChoice[] {
  const name = (z: string) => z.replace(/_/g, " ");
  const out: ZoneChoice[] = [];
  if (own.zone) {
    out.push({ value: own.value, label: `(${zoneOffsetOf(own.zone, at)})`, sub: `${name(own.zone)} · ${own.device ? "this device" : "your time zone"}` });
  }
  for (const z of COMMON_ZONES) {
    if (z === own.zone) continue;
    out.push({ value: z, label: `(${zoneOffsetOf(z, at)})`, sub: name(z) });
  }
  return out;
}

/** Logged time on the diary and in Dispute Hours: "2h 40m", "40m", "0h" when nothing is logged. */
export function loggedText(minutes: number): string {
  if (minutes <= 0) return "0h";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** "4:30" — Order Details' hours without the unit (the Spending bar's "4:30 / 40 hrs"). */
export const clockOf = (minutes: number): string => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

/** A whole number typed in a field, or null (empty, a fraction, a sign, letters). */
export function wholeOf(typed: string): number | null {
  const t = typed.trim();
  return /^\d{1,4}$/.test(t) ? Number(t) : null;
}

