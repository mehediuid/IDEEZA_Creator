// A sample freelancer's public profile (plan SvLA8d9dXxoBGBi3gGNPuS): the Freelancer Panel's own
// Profile as a client sees it. The content is in profile-data.ts; this file adds what is worked
// out from it:
// - every review behind "Show all" (D2): the newest as written, the older ones from the
//   discipline's lines, the same every time (a seed of their id), so the list is exactly their
//   review count and its stars are exactly the profile's star counts (which average to the rating);
// - each star's share, the local time and its GMT offset, the country for "Dhaka, Bangladesh".
// Prototype only. Pure, relative imports.

import { CLIENTS, PROFILES, REVIEW_POOLS } from "./profile-data";
import type { Freelancer, FreelancerProfile, ProfileReview } from "./types";

const DAY = 86_400_000;
/** Reviews written from the lines end here when nobody's newest review is given (stable, never "today"). */
const LINES_UNTIL = new Date(2026, 9, 31).getTime();

export function profileOf(id: string): FreelancerProfile | null {
  return PROFILES[id] ?? null;
}

/** mulberry32 over a hash of the seed: one fixed stream of numbers. */
function streamOf(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(list: readonly T[], r: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Walks a shuffled copy and starts over when it runs out, so nothing repeats before it must. */
function cycler<T>(list: readonly T[], r: () => number): () => T {
  let deck: T[] = [];
  return () => {
    if (!deck.length) deck = shuffled(list, r);
    return deck.pop() as T;
  };
}

/** A project's price by its size, as a share of the person's average job. */
const SIZE: Record<"s" | "m" | "l", [number, number]> = { s: [0.35, 0.8], m: [0.8, 1.5], l: [1.5, 2.6] };

/** Every review, newest first: the written ones, then the older ones up to the review count. */
export function reviewsOf(f: Pick<Freelancer, "id" | "reviews" | "earned" | "memberSince">): ProfileReview[] {
  const p = PROFILES[f.id];
  if (!p) return [];
  const pinned = [...p.pinnedReviews].sort((a, b) => b.at - a.at);
  const pool = REVIEW_POOLS[p.discipline];
  const left = Math.max(0, f.reviews - pinned.length);
  if (!left || !pool || !CLIENTS.length) return pinned.slice(0, f.reviews);

  const r = streamOf(`reviews:${f.id}`);
  // The stars still owed once the written reviews are counted, dealt in a fixed shuffled order.
  const owed = p.stars.map((n, i) => n - pinned.filter((rv) => rv.stars === 5 - i).length);
  const deck = shuffled(
    owed.flatMap((n, i) => Array.from({ length: Math.max(0, n) }, () => (5 - i) as ProfileReview["stars"])),
    r,
  );
  while (deck.length < left) deck.push(5);

  const projects = cycler(pool.subjects.flatMap((s) => pool.tasks.map((t) => ({ title: `${s} ${t.task}`, size: t.size }))), r);
  const opener = cycler(pool.openers, r);
  const detail = cycler(pool.details, r);
  const closer = cycler(pool.closers, r);
  const catcher = cycler(pool.catches, r);
  const mixed = cycler(pool.mixed, r);
  const poor = cycler(pool.poor, r);
  const client = cycler(CLIENTS, r);

  // Older than the oldest written review, back to a week after they joined.
  const until = (pinned.length ? pinned[pinned.length - 1].at : LINES_UNTIL) - 9 * DAY;
  const from = f.memberSince + 7 * DAY;
  const span = Math.max(left * DAY, until - from);
  const average = (f.earned * 0.85) / Math.max(1, f.reviews);

  const older: ProfileReview[] = [];
  for (let i = 0; i < left; i++) {
    const stars = deck[i];
    const job = projects();
    const who = client();
    const [lo, hi] = SIZE[job.size];
    const amount = Math.max(5_000, Math.round((average * (lo + r() * (hi - lo))) / 1_000) * 1_000);
    const text =
      stars === 5
        ? [opener(), detail(), ...(r() < 0.7 ? [closer()] : [])].join(" ")
        : stars === 4
          ? // No closer: the closers are five-star words ("Five stars without hesitation.").
            [detail(), catcher()].join(" ")
          : stars === 3
            ? mixed()
            : poor();
    const at = until - Math.round(((i + r() * 0.8) / left) * span);
    older.push({ client: who.name, country: who.country, stars, at, text, project: job.title.charAt(0).toUpperCase() + job.title.slice(1), amount });
  }
  return [...pinned, ...older];
}

/** Each star's share of the reviews, five down to one, in whole percent (the panel's bars). */
export function starSharesOf(p: Pick<FreelancerProfile, "stars">): number[] {
  const total = p.stars.reduce((s, n) => s + n, 0);
  return p.stars.map((n) => (total ? Math.round((n / total) * 100) : 0));
}

/** The average the star counts give. */
export function averageOf(p: Pick<FreelancerProfile, "stars">): number {
  const total = p.stars.reduce((s, n) => s + n, 0);
  return total ? p.stars.reduce((s, n, i) => s + n * (5 - i), 0) / total : 0;
}

/** "9:41 PM" where they are. */
export function localTimeOf(timeZone: string, now: number): string {
  try {
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(now);
  } catch {
    return "";
  }
}

/** "GMT+6" for their zone, as the panel's Availability writes it. */
export function gmtOffsetOf(timeZone: string, now: number): string {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
      .formatToParts(now)
      .find((x) => x.type === "timeZoneName");
    return part?.value ?? "";
  } catch {
    return "";
  }
}

const COUNTRY: Record<string, string> = {
  US: "United States",
  UK: "United Kingdom",
  GB: "United Kingdom",
  SE: "Sweden",
  IN: "India",
  DE: "Germany",
  CA: "Canada",
  JP: "Japan",
  BD: "Bangladesh",
  AU: "Australia",
};

/** "Dhaka, BD" → "Dhaka, Bangladesh", as the panel's header writes the place. */
export function placeOf(location: string): string {
  const m = /^(.*),\s*([A-Z]{2})$/.exec(location.trim());
  return m && COUNTRY[m[2]] ? `${m[1]}, ${COUNTRY[m[2]]}` : location;
}

/** "$64k+" — the stats strip's Total earned. */
export function earnedShort(cents: number): string {
  const d = Math.floor(cents / 100);
  return d >= 1000 ? `$${Math.floor(d / 1000)}k+` : `$${d}`;
}

/** "Apr 2026" — a review's month. */
export const reviewMonth = (ms: number): string => new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric" });

/** "LS" from "Liam Smith", "MT" from "Mark T.". */
export function initialsOf(name: string): string {
  const p = name.replace(/\./g, "").trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p[1]?.[0] ?? "")).toUpperCase() || "•";
}
