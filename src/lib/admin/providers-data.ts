// Service Provider › Analytics's figures (Figma Super Admin V2 › Service Provider › Analythics, 396:69746).
//
// Prototype only, worked out the Dashboard's way (lib/admin/dashboard-data.ts): from the calendar day,
// never at random, so the page reads the same on every visit and agrees with the Dashboard. The order
// totals are the Dashboard's (orderStatesOf); the Manufacturer and Freelancer cards are its cards; the
// maps split the same people by country; the top tables are the creator side's own sample people (the
// Freelance and Send to Manufacture samples) with their own ratings and the work Service Providers and
// Income Sources count for them: the orders each finished in the period and what they were paid
// (provider-work.ts).
//
// Fixed from the Figma: the order totals add up (its 46,352 against parts of 13,140); IDEEZA's fee is
// its real rule, 10% on top of freelance work and nothing on manufacturing (its tooltip took 10% of
// everything); each map splits its own people (it showed one legend twice, and lit Asia for the USA).
//
// Relative imports only (node:test loads this).

import { sumsIn } from "./income";
import type { DayKey } from "../blog/date-range";
import { FEE_PCT } from "../freelance/money";
import { bucketsOf, comparedOf, orderStatesOf, peopleBy, sumOf, valuesOf, type Bucket, type Period } from "./dashboard-data";
import { SAMPLE_FREELANCERS, workIn } from "./provider-work";
import { EMPTY_PROVIDERS, providersOf, type AdminProvidersStore } from "./service-providers";
import { byCountryOf, type Demography } from "./users-data";

// ── The totals ───────────────────────────────────────────────────────────────

/** The five totals: every order service providers got since launch and where each stands today. */
export const providerTotalsOf = (today: DayKey) => orderStatesOf(today);

// ── Service Provider Cashflow ────────────────────────────────────────────────

/** IDEEZA's fee on what a freelancer is paid (the Freelance rule: 10% on top, the freelancer gets it all). */
export const feeOnFreelance = (dollars: number) => Math.round((dollars * FEE_PCT) / 100);

export type ProviderCashflow = { buckets: Bucket[]; earning: number[]; freelance: number[]; manufacturing: number[]; fees: number[]; totals: { freelance: number; manufacturing: number; fees: number } };

/** What freelancers and manufacturers were paid in each bucket, and IDEEZA's fee on it: 10% of the
 *  freelance work, none on manufacturing (Send to Manufacture takes no fee). */
export function providerCashflowOf(p: Period, today: DayKey): ProviderCashflow {
  const buckets = bucketsOf(p, today);
  const { now } = comparedOf(p, today);
  const freelance = valuesOf("freelanceEarning", buckets, today);
  const manufacturing = valuesOf("mfgEarning", buckets, today);
  return {
    buckets,
    freelance,
    manufacturing,
    earning: freelance.map((v, i) => v + manufacturing[i]),
    // Income Sources › Service Providers' fees: 10% of the work, less what was refunded.
    fees: buckets.map((b) => sumsIn("providers", b.range, today).earning / 100),
    // The whole period, not its rounded buckets added up.
    totals: { freelance: sumOf("freelanceEarning", now, today), manufacturing: sumOf("mfgEarning", now, today), fees: sumsIn("providers", now, today).earning / 100 },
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

/** The five who earned the most in the period's days so far, then who finished the most orders, of every
 *  provider with an account (a suspended one too; an application, an invitation or a closed account isn't).
 *  Each figure is their own work on those days, so a longer period never shows less. Someone who finished
 *  nothing in it isn't listed, unless nobody did. */
export function topProvidersOf(kind: ProviderKind, p: Period, today: DayKey, store: AdminProvidersStore = EMPTY_PROVIDERS, count = 5): TopProvider[] {
  const { now } = comparedOf(p, today);
  const rows = providersOf(store, today)
    .filter((x) => x.kind === kind && x.status !== "pending" && x.status !== "closed" && x.rating !== null)
    .map((x) => {
      const { completed, earned } = workIn(x.id, now);
      return {
        id: x.id,
        name: x.name,
        initials: x.initials,
        color: x.color,
        caption: kind === "freelancer" ? (SAMPLE_FREELANCERS.find((f) => f.id === x.id)?.role ?? x.location) : x.location,
        rating: x.rating ?? 0,
        reviews: x.reviews,
        earning: earned,
        completed,
      };
    })
    .sort((a, b) => b.earning - a.earning || b.completed - a.completed || a.name.localeCompare(b.name));
  const worked = rows.filter((x) => x.completed > 0);
  return (worked.length ? worked : rows).slice(0, count);
}
