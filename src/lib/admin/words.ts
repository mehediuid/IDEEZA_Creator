// Small words the Super Admin's sample lists share: a day, a count, someone's initials and sample e-mail.
// In a file of their own so the lists can read each other (User Management counts Projects & Products'
// rows, which name User Management's people) without either having to load first.
//
// Relative imports only (node:test loads this).

import type { DayKey } from "../blog/date-range";

/** "13 Dec 2026" from a day. */
export function dayWords(k: DayKey): string {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const DAY = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
/** "13-Dec-2026": the day as Finance, Blog, Legal and the mailbox write it. */
export const panelDayWords = (d: DayKey) =>
  DAY.format(new Date(`${d}T00:00:00`))
    .replace(/ /g, "-")
    .replace("Sept", "Sep");

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "40 sample orders of 119,219": how many of the platform's the page lists, and how many there are. */
export const sampleWords = (n: number, what: string, of: number) => `${n.toLocaleString("en-US")} sample ${what} of ${of.toLocaleString("en-US")}`;

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

export const emailOf = (name: string) => `${name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z\s-]/g, "").trim().replace(/[\s-]+/g, ".")}@example.com`;
