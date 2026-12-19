// Service Provider › Analytics's figures (Figma Super Admin V2 › Service Provider › Analythics, 396:69746).
//
// Prototype only, worked out the Dashboard's way (lib/admin/dashboard-data.ts): from the calendar day,
// never at random, so the page reads the same on every visit and agrees with the Dashboard. The order
// totals are the Dashboard's (orderStatesOf); the Manufacturer and Freelancer cards are its cards; the
// maps split the same people by country; the top tables are the creator side's own sample people (the
// Freelance and Send to Manufacture samples) with their own ratings, earning and finishing orders at
// their own pace (a freelancer's profile, a manufacturer's orders and its budgets on Users › Orders).
//
// Fixed from the Figma: the order totals add up (its 46,352 against parts of 13,140); IDEEZA's fee is
// its real rule, 10% on top of freelance work and nothing on manufacturing (its tooltip took 10% of
// everything); each map splits its own people (it showed one legend twice, and lit Asia for the USA).
//
// Relative imports only (node:test loads this).

import { sumsIn } from "./income";
import { addDays, type DayKey } from "../blog/date-range";
import { FEE_PCT } from "../freelance/money";
import { FREELANCERS } from "../freelance/people";
import { PROFILES } from "../freelance/profile-data";
import { MANUFACTURERS, placeOf } from "../manufacturing/manufacturers";
import { bucketsOf, comparedOf, LAUNCH, orderStatesOf, peopleBy, sumOf, unit, valuesOf, type Bucket, type Period } from "./dashboard-data";
import { EMPTY_ORDERS, ordersOf } from "./orders";
import { byCountryOf, type Demography } from "./users-data";

// ── The totals ───────────────────────────────────────────────────────────────

/** The five totals: every order service providers got since launch and where each stands today. */
export const providerTotalsOf = (today: DayKey) => orderStatesOf(today);

// ── Service Provider Cashflow ────────────────────────────────────────────────

/** IDEEZA's fee on what a freelancer is paid (the Freelance rule: 10% on top, the freelancer gets it all). */
export const feeOnFreelance = (dollars: number) => Math.round((dollars * FEE_PCT) / 100);

export type ProviderCashflow = { buckets: Bucket[]; earning: number[]; freelance: number[]; manufacturing: number[]; fees: number[] };

/** What freelancers and manufacturers were paid in each bucket, and IDEEZA's fee on it: 10% of the
 *  freelance work, none on manufacturing (Send to Manufacture takes no fee). */
export function providerCashflowOf(p: Period, today: DayKey): ProviderCashflow {
  const buckets = bucketsOf(p, today);
  const freelance = valuesOf("freelanceEarning", buckets, today);
  const manufacturing = valuesOf("mfgEarning", buckets, today);
  return {
    buckets,
    freelance,
    manufacturing,
    earning: freelance.map((v, i) => v + manufacturing[i]),
    // Income Sources › Service Providers' fees: 10% of the work, less what was refunded.
    fees: buckets.map((b) => sumsIn("providers", b.range, today).earning / 100),
  };
}

// ── Where they are ───────────────────────────────────────────────────────────

/** Where IDEEZA's manufacturers are, as sample weights: factories where boards and cases are made, the
 *  sample manufacturers' countries among them (China, Vietnam, Taiwan, India, Germany, the US, Malaysia). */
export const MANUFACTURER_COUNTRIES: readonly (readonly [code: string, name: string, weight: number])[] = [
  ["CN", "China", 30],
  ["IN", "India", 9],
  ["US", "United States", 7],
  ["VN", "Vietnam", 7],
  ["TW", "Taiwan", 6],
  ["MY", "Malaysia", 6],
  ["DE", "Germany", 5],
  ["MX", "Mexico", 4],
  ["KR", "South Korea", 3.5],
  ["TH", "Thailand", 3.5],
  ["PL", "Poland", 3],
  ["TR", "Türkiye", 3],
  ["BD", "Bangladesh", 2.5],
  ["JP", "Japan", 2.5],
  ["ID", "Indonesia", 2],
  ["CZ", "Czechia", 1.5],
  ["IT", "Italy", 1.5],
  ["GB", "United Kingdom", 1.2],
  ["PH", "Philippines", 1.2],
  ["BR", "Brazil", 1.2],
  ["HU", "Hungary", 1],
  ["RO", "Romania", 1],
  ["CA", "Canada", 1],
  ["PK", "Pakistan", 0.8],
  ["EG", "Egypt", 0.6],
];

/** Where IDEEZA's freelancers are, as sample weights, the sample freelancers' countries among them
 *  (the US, Sweden, Bangladesh, India, Germany, Canada, Japan, Australia). */
export const FREELANCER_COUNTRIES: readonly (readonly [code: string, name: string, weight: number])[] = [
  ["IN", "India", 14],
  ["BD", "Bangladesh", 11],
  ["US", "United States", 10],
  ["PK", "Pakistan", 8],
  ["PH", "Philippines", 6],
  ["NG", "Nigeria", 5],
  ["GB", "United Kingdom", 4.5],
  ["UA", "Ukraine", 4],
  ["DE", "Germany", 3.5],
  ["CA", "Canada", 3.5],
  ["BR", "Brazil", 3],
  ["ID", "Indonesia", 3],
  ["KE", "Kenya", 3],
  ["EG", "Egypt", 2.5],
  ["VN", "Vietnam", 2.5],
  ["ET", "Ethiopia", 2.2],
  ["AU", "Australia", 2],
  ["PL", "Poland", 2],
  ["SE", "Sweden", 1.6],
  ["JP", "Japan", 1.5],
  ["ES", "Spain", 1.5],
  ["MX", "Mexico", 1.5],
  ["AR", "Argentina", 1.3],
  ["LK", "Sri Lanka", 1.2],
  ["NP", "Nepal", 1],
];

export type ProviderKind = "manufacturer" | "freelancer";

/** Every manufacturer or freelancer on IDEEZA today, by country: the same people the cards count. */
export function providerDemographyOf(kind: ProviderKind, today: DayKey): Demography {
  return byCountryOf(peopleBy(kind, today, today), kind === "manufacturer" ? MANUFACTURER_COUNTRIES : FREELANCER_COUNTRIES);
}

// ── The top tables ───────────────────────────────────────────────────────────

export type TopProvider = {
  id: string;
  name: string;
  initials: string;
  /** The avatar colour, a DS token. */
  color: string;
  /** Under the name: a freelancer's role, a manufacturer's city. */
  caption: string;
  rating: number;
  reviews: number;
  /** Paid in the period's days so far, in dollars. */
  earning: number;
  /** Orders they finished in those days. */
  completed: number;
};

/** Of the finished orders, how many were freelance work (the rest were made by manufacturers). */
export const FREELANCE_ORDER_SHARE = 0.6;
const orderShare = (kind: ProviderKind) => (kind === "freelancer" ? FREELANCE_ORDER_SHARE : 1 - FREELANCE_ORDER_SHARE);

/** The panel's sample day (the Orders and Projects samples count back from it): the year up to it is
 *  the one the sample people's own pace is measured against. */
const REF_DAY: DayKey = "2026-12-13";
const YEAR_MS = 365.25 * 86400000;
const yearsTo = (from: number) => Math.max(0.5, (Date.parse(REF_DAY) - from) / YEAR_MS);

/** A person's own pace a year: what they earn and the orders they finish. */
type Base = Omit<TopProvider, "earning" | "completed"> & { earnPerYear: number; ordersPerYear: number };

// Freelancers: their profile's earnings and finished jobs over the years since they joined.
const FREELANCER_BASE: Base[] = FREELANCERS.map((f) => {
  const years = yearsTo(f.memberSince);
  return {
    id: f.id,
    name: f.name,
    initials: f.initials,
    color: f.tone,
    caption: f.role,
    rating: f.rating,
    reviews: f.reviews,
    earnPerYear: f.earned / 100 / years,
    ordersPerYear: (PROFILES[f.id]?.jobsCompleted ?? f.reviews) / years,
  };
});

// Manufacturers: the orders their card says they have made on IDEEZA since launch, at the average budget
// of their orders on Users › Orders.
let manufacturerBase: Base[] | null = null;
function manufacturersBase(): Base[] {
  if (manufacturerBase) return manufacturerBase;
  const orders = ordersOf(EMPTY_ORDERS, REF_DAY);
  const meanOf = (rows: typeof orders) => rows.reduce((a, o) => a + o.budgetCents, 0) / Math.max(1, rows.length) / 100;
  const overall = meanOf(orders);
  const years = yearsTo(Date.parse(LAUNCH));
  manufacturerBase = MANUFACTURERS.map((m) => {
    const theirs = orders.filter((o) => o.provider.id === m.id);
    const perYear = m.ordersDone / years;
    return {
      id: m.id,
      name: m.name,
      initials: m.initials,
      color: m.tone,
      caption: placeOf(m),
      rating: m.rating,
      reviews: m.reviews,
      earnPerYear: perYear * (theirs.length ? meanOf(theirs) : overall),
      ordersPerYear: perYear,
    };
  });
  return manufacturerBase;
}

/** What a sample provider has earned on IDEEZA so far, in dollars: a freelancer's profile figure, a
 *  manufacturer's finished orders at its average budget (the pace the Top tables measure). */
export function lifetimeEarnedOf(kind: ProviderKind, id: string): number {
  if (kind === "freelancer") {
    const f = FREELANCERS.find((x) => x.id === id);
    return f ? Math.round(f.earned / 100) : 0;
  }
  const b = manufacturersBase().find((x) => x.id === id);
  return b ? Math.round(b.earnPerYear * yearsTo(Date.parse(LAUNCH))) : 0;
}

/** All of a kind in the year up to the sample day: what was earned, and the orders finished. */
function referenceYear(kind: ProviderKind) {
  const year = { from: addDays(REF_DAY, -364), to: REF_DAY };
  return {
    earned: sumOf(kind === "freelancer" ? "freelanceEarning" : "mfgEarning", year, REF_DAY),
    finished: sumOf("ordersComplete", year, REF_DAY) * orderShare(kind),
  };
}

/** The five who earned the most in the period's days so far, then who finished the most orders. Each
 *  keeps their own pace as a share of all the work of their kind, so a period follows the platform's
 *  seasons and growth, the year to the sample day reads their own pace, and the five never come to more
 *  than everyone of their kind. */
export function topProvidersOf(kind: ProviderKind, p: Period, today: DayKey, count = 5): TopProvider[] {
  const { now } = comparedOf(p, today);
  const base = kind === "freelancer" ? FREELANCER_BASE : manufacturersBase();
  const ref = referenceYear(kind);
  const earned = sumOf(kind === "freelancer" ? "freelanceEarning" : "mfgEarning", now, today);
  const finished = sumOf("ordersComplete", now, today) * orderShare(kind);
  // Moved a little from period to period (at most a quarter either way).
  const sway = (id: string, what: string) => 0.75 + 0.5 * unit(`${kind}:${id}:${what}:${now.from}:${now.to}`);
  return base
    .map(({ earnPerYear, ordersPerYear, ...person }) => ({
      ...person,
      earning: Math.round(earned * (earnPerYear / ref.earned) * sway(person.id, "earn")),
      completed: Math.round(finished * (ordersPerYear / ref.finished) * sway(person.id, "orders")),
    }))
    .sort((a, b) => b.earning - a.earning || b.completed - a.completed || a.name.localeCompare(b.name))
    .slice(0, count);
}
