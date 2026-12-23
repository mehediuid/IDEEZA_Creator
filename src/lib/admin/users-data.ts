// Users › User Analytics's figures (Figma Super Admin V2 › Analythics, 1156:8017).
//
// Prototype only, worked out the Dashboard's way (lib/admin/dashboard-data.ts): from the calendar day,
// never at random, so the page reads the same on every visit and agrees with the Dashboard. Total users
// is the Dashboard's "Total user"; User Overview splits the same people its User card does; Order
// Overview counts the orders Service Provider Dynamics does, each where it stands today; Reports
// are the ones Report Activities counts.
//
// Fixed from the Figma (plan https://claude.ai/artifact/NxyiZJcoXoMRKN6VARo86P, owner 2026-12-13 "all
// recommended"): every user in one group (the Figma's 40 + 20 + 40 + 10 made 110 %); a card's parts add
// up to its figure; the plans are IDEEZA's own (D3); the countries add up to Total users.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey, type DayRange } from "../blog/date-range";
import {
  apportion,
  changeOf,
  comparedOf,
  joinedBy,
  LAUNCH,
  orderStatesIn,
  peopleGroupsOf,
  slicesOf,
  sumOf,
  unit,
  USERS_AT_LAUNCH,
  type Period,
  type Slice,
} from "./dashboard-data";

/** Splitting a whole into whole parts (dashboard-data.ts), for the pages and libs that read it from here. */
export { apportion };

const ALL = (today: DayKey): DayRange => ({ from: LAUNCH, to: today });

// ── The totals ───────────────────────────────────────────────────────────────

/** Everyone with an account today, and a month ago. */
export const totalUsersOf = (today: DayKey) => joinedBy("newUsers", today, today, USERS_AT_LAUNCH);

/** The five totals: users (against a month ago), the waitlist today, and the reports since launch (blog
 *  posts are counted on the Blog page's own list: blog.ts blogPostsOf). */
export function userTotalsOf(today: DayKey) {
  const users = totalUsersOf(today);
  const monthAgo = joinedBy("newUsers", addDays(today, -30), today, USERS_AT_LAUNCH);
  // Who is waiting today: the last six weeks' sign-ups, and a few older ones not let in yet.
  const recent = sumOf("waitlistJoins", { from: addDays(today, -44), to: today }, today);
  const older = sumOf("waitlistJoins", { from: LAUNCH, to: addDays(today, -45) }, today);
  return {
    users: { value: users, change: changeOf(users, monthAgo) },
    waitlist: recent + Math.round(older * 0.06),
    reports: sumOf("reports", ALL(today), today),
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

/** Order Overview (D4): the orders users placed in the period with a manufacturer or a freelancer, each
 *  where it stands today (orderStatesIn, as the Dashboard's tiles and Service Provider Analytics have
 *  them). Active holds the ones still waiting, pending and in progress; Finished are complete; Rejected
 *  were declined or cancelled. */
export function orderOverview(p: Period, today: DayKey): Overview {
  const { now, before } = comparedOf(p, today);
  const o = orderStatesIn(now, today);
  return {
    value: o.total,
    change: changeOf(o.total, orderStatesIn(before, today).total),
    slices: slicesOf([["Active", o.pending + o.inProgress], ["Finished", o.complete], ["Rejected", o.rejected]]),
  };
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

// ── The sample creators ──────────────────────────────────────────────────────

/** The sample people (the creators the Feed shows), with the headline from their profile and their plan.
 *  User Management lists them (and Top Active User ranks its accounts: topActiveUsers there). */
export const PEOPLE: { id: string; headline: string; plan: PlanName }[] = [
  { id: "c1", headline: "Hardware engineer", plan: "Builder" },
  { id: "c2", headline: "Firmware developer", plan: "Disruptor" },
  { id: "c3", headline: "Industrial designer", plan: "Tinkerer" },
  { id: "c4", headline: "Robotics maker", plan: "Builder" },
  { id: "c5", headline: "Electronics student", plan: "Tinkerer" },
  { id: "c6", headline: "Product designer", plan: "Tinkerer" },
  { id: "c7", headline: "Embedded engineer", plan: "Tinkerer" },
  { id: "c8", headline: "IoT maker", plan: "Builder" },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Named whole numbers as slices, their shares adding up to 100. */
const withShares = (parts: [string, number][]): Slice[] => slicesOf(parts);
