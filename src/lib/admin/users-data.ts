// Users › User Analytics's figures (Figma Super Admin V2 › Analythics, 1156:8017).
//
// Prototype only, worked out the Dashboard's way (lib/admin/dashboard-data.ts): from the calendar day,
// never at random, so the page reads the same on every visit and agrees with the Dashboard. Total users
// is the Dashboard's "Total user"; User Overview splits the same people its User card does; Order
// Overview's Active and Finished are Service Provider Dynamics' Active + Pending and Complete; Reports
// are the ones Report Activities counts.
//
// Fixed from the Figma (plan https://claude.ai/artifact/NxyiZJcoXoMRKN6VARo86P, owner 2026-12-13 "all
// recommended"): every user in one group (the Figma's 40 + 20 + 40 + 10 made 110 %); a card's parts add
// up to its figure; the plans are IDEEZA's own (D3); the countries add up to Total users.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey, type DayRange } from "../blog/date-range";
import { CREATORS } from "../feed";
import {
  changeOf,
  comparedOf,
  joinedBy,
  LAUNCH,
  peopleGroupsOf,
  slicesOf,
  sumOf,
  unit,
  USERS_AT_LAUNCH,
  type Period,
  type Slice,
} from "./dashboard-data";

const ALL = (today: DayKey): DayRange => ({ from: LAUNCH, to: today });

// ── The totals ───────────────────────────────────────────────────────────────

/** Everyone with an account today, and a month ago. */
export const totalUsersOf = (today: DayKey) => joinedBy("newUsers", today, today, USERS_AT_LAUNCH);

/** The five totals: users (against a month ago), the waitlist today, and what users made since launch. */
export function userTotalsOf(today: DayKey) {
  const users = totalUsersOf(today);
  const monthAgo = joinedBy("newUsers", addDays(today, -30), today, USERS_AT_LAUNCH);
  // Who is waiting today: the last six weeks' sign-ups, and a few older ones not let in yet.
  const recent = sumOf("waitlistJoins", { from: addDays(today, -44), to: today }, today);
  const older = sumOf("waitlistJoins", { from: LAUNCH, to: addDays(today, -45) }, today);
  return {
    users: { value: users, change: changeOf(users, monthAgo) },
    waitlist: recent + Math.round(older * 0.06),
    successStories: sumOf("successStories", ALL(today), today),
    reports: sumOf("reports", ALL(today), today),
    blogPosts: sumOf("blogPosts", ALL(today), today),
  };
}

// ── The overview cards ───────────────────────────────────────────────────────

export type Overview = { value: number; change: number; slices: Slice[] };

/** User Overview (D2): everyone in one group for the period — New (joined in it), Recurring (joined
 *  before, came back in it), Inactive (joined before, didn't come). The figure is Active = New +
 *  Recurring, against the same days one span earlier. */
export function userOverview(p: Period, today: DayKey): Overview & { total: number } {
  const { now, before } = comparedOf(p, today);
  const g = peopleGroupsOf("user", now, today);
  const was = peopleGroupsOf("user", before, today);
  const active = g.fresh + g.back;
  return {
    value: active,
    total: g.total,
    change: changeOf(active, was.fresh + was.back),
    slices: slicesOf([["New", g.fresh], ["Recurring", g.back], ["Inactive", g.away]]),
  };
}

/** Order Overview (D4): the orders users placed in the period with a manufacturer or a freelancer.
 *  Active holds the ones still waiting (the Dashboard's Active + Pending); Finished are complete;
 *  Rejected were declined or cancelled. */
export function orderOverview(p: Period, today: DayKey): Overview {
  const { now, before } = comparedOf(p, today);
  const parts = (r: DayRange): [string, number][] => [
    ["Active", sumOf("ordersActive", r, today) + sumOf("ordersPending", r, today)],
    ["Finished", sumOf("ordersComplete", r, today)],
    ["Rejected", sumOf("ordersRejected", r, today)],
  ];
  const total = (r: DayRange) => parts(r).reduce((a, [, v]) => a + v, 0);
  return { value: total(now), change: changeOf(total(now), total(before)), slices: slicesOf(parts(now)) };
}

/** IDEEZA's plans, in the order Plan & pricing lists them (D3: the Figma's Explorer · Creator ·
 *  Innovator · Team were older names; the first three are XP stages now and there is no Team plan). */
export const PLANS = ["Free", "Tinkerer", "Builder", "Disruptor"] as const;
export type PlanName = (typeof PLANS)[number];

const PLAN_WEIGHTS = [0.78, 0.12, 0.08, 0.02];

/** Everyone with an account by a day, by the plan they were on (in PLANS' order): the users who had
 *  joined, split by weights that move a little from month to month, gliding from one month's to the
 *  next's across the month so no plan jumps on the 1st. Finance › Analytics reads its subscribers and
 *  MRR from here. */
export function planCountsOn(day: DayKey, today: DayKey): number[] {
  const users = joinedBy("newUsers", day, today, USERS_AT_LAUNCH);
  const [y, m, d] = day.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const month = day.slice(0, 7);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const f = (d - 1) / days;
  const weightOf = (i: number, mo: string) => PLAN_WEIGHTS[i] * (0.9 + 0.2 * unit(`plan:${i}:${mo}`));
  return apportion(users, PLAN_WEIGHTS.map((_, i) => weightOf(i, month) + (weightOf(i, next) - weightOf(i, month)) * f));
}

/** Subscription Overview: everyone with an account today, by the plan they're on; the change is the
 *  whole against a month ago. The period doesn't change it. */
export function subscriptionOverview(today: DayKey): Overview {
  const users = totalUsersOf(today);
  const was = joinedBy("newUsers", addDays(today, -30), today, USERS_AT_LAUNCH);
  const counts = planCountsOn(today, today);
  return { value: users, change: changeOf(users, was), slices: withShares(PLANS.map((name, i) => [name, counts[i]])) };
}

// ── Where users are (D6–D8) ──────────────────────────────────────────────────

/** Where IDEEZA's users are, as sample weights: the Figma's five first, in its order (USA, Australia,
 *  Bangladesh, India, Pakistan), then the rest. Codes are ISO 3166 alpha-2, as the map's dots carry. */
export const COUNTRIES: readonly (readonly [code: string, name: string, weight: number])[] = [
  ["US", "United States", 20],
  ["AU", "Australia", 12],
  ["BD", "Bangladesh", 10],
  ["IN", "India", 8],
  ["PK", "Pakistan", 5.2],
  ["GB", "United Kingdom", 4.6],
  ["DE", "Germany", 4.2],
  ["CA", "Canada", 3.9],
  ["NG", "Nigeria", 3.4],
  ["ET", "Ethiopia", 3.1],
  ["KE", "Kenya", 2.6],
  ["BR", "Brazil", 2.5],
  ["ID", "Indonesia", 2.3],
  ["JP", "Japan", 2.1],
  ["FR", "France", 1.9],
  ["AE", "United Arab Emirates", 1.7],
  ["SG", "Singapore", 1.5],
  ["NL", "Netherlands", 1.3],
  ["MX", "Mexico", 1.2],
  ["TR", "Türkiye", 1.1],
  ["EG", "Egypt", 1],
  ["KR", "South Korea", 0.9],
  ["MY", "Malaysia", 0.9],
  ["SA", "Saudi Arabia", 0.8],
  ["ZA", "South Africa", 0.8],
  ["PH", "Philippines", 0.7],
  ["VN", "Vietnam", 0.7],
  ["IT", "Italy", 0.6],
  ["ES", "Spain", 0.6],
  ["SE", "Sweden", 0.5],
];

export type CountryCount = { code: string; name: string; value: number; share: number };

/** Everyone with an account today, by country (D7: since launch, so the map is the whole community).
 *  Counts are whole and add up to Total users; `top` is the first five and "Other countries". */
export function demographyOf(today: DayKey): Demography {
  return byCountryOf(totalUsersOf(today), COUNTRIES);
}

export type Demography = { total: number; countries: CountryCount[]; top: Slice[] };

/** A whole split over sample countries by their weights: whole counts that add up to it, most first,
 *  and the first five with "Other countries" (Service Provider Analytics splits its people so too). */
export function byCountryOf(total: number, weights: readonly (readonly [code: string, name: string, weight: number])[]): Demography {
  const counts = apportion(total, weights.map(([, , w]) => w));
  const countries = weights
    .map(([code, name], i) => ({ code, name, value: counts[i], share: 0 }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .map((c) => ({ ...c, share: total ? Math.round((c.value / total) * 1000) / 10 : 0 }));
  const five = countries.slice(0, 5);
  const rest = total - five.reduce((a, c) => a + c.value, 0);
  return { total, countries, top: withShares([...five.map((c) => [c.name, c.value] as [string, number]), ["Other countries", rest]]) };
}

// ── Top Active User (D9) ─────────────────────────────────────────────────────

/** The sample people (the creators the Feed shows), with the headline from their profile and their plan.
 *  User Management lists them too, so the two pages agree. */
export const PEOPLE: { id: string; headline: string; plan: PlanName; pace: number; writes: number }[] = [
  { id: "c1", headline: "Hardware engineer", plan: "Builder", pace: 1.1, writes: 0.5 },
  { id: "c2", headline: "Firmware developer", plan: "Disruptor", pace: 1.2, writes: 0.3 },
  { id: "c3", headline: "Industrial designer", plan: "Free", pace: 0.6, writes: 0.7 },
  { id: "c4", headline: "Robotics maker", plan: "Builder", pace: 0.9, writes: 0.4 },
  { id: "c5", headline: "Electronics student", plan: "Free", pace: 0.5, writes: 0.2 },
  { id: "c6", headline: "Product designer", plan: "Tinkerer", pace: 0.8, writes: 0.9 },
  { id: "c7", headline: "Embedded engineer", plan: "Free", pace: 0.7, writes: 0.1 },
  { id: "c8", headline: "IoT maker", plan: "Builder", pace: 1, writes: 0.6 },
];

export type ActiveUser = {
  id: string;
  name: string;
  initials: string;
  color: string;
  headline: string;
  plan: PlanName;
  products: number;
  blogPosts: number;
};

/** The five who made the most in the period's days so far: products created first, then blog posts. */
export function topActiveUsers(p: Period, today: DayKey, count = 5): ActiveUser[] {
  const { now } = comparedOf(p, today);
  const days = Math.round((Date.parse(now.to) - Date.parse(now.from)) / 86400000) + 1;
  return PEOPLE.map((person) => {
    const c = CREATORS.find((x) => x.id === person.id);
    const word = `${person.id}:${now.from}:${now.to}`;
    return {
      id: person.id,
      name: c?.name ?? person.id,
      initials: c?.initials ?? "",
      color: c?.color ?? "",
      headline: person.headline,
      plan: person.plan,
      products: Math.round(person.pace * (days / 7) * (0.6 + 0.8 * unit(`${word}:p`))),
      blogPosts: Math.round(person.writes * (days / 14) * (0.5 + unit(`${word}:b`))),
    };
  })
    .sort((a, b) => b.products - a.products || b.blogPosts - a.blogPosts || a.name.localeCompare(b.name))
    .slice(0, count);
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Split a whole number by weights into whole numbers that add up to it (largest remainder). */
export function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/** Named whole numbers as slices, their shares adding up to 100. */
const withShares = (parts: [string, number][]): Slice[] => slicesOf(parts);
