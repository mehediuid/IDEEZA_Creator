// Finance › Income Sources (Figma Super Admin V2 › "IDEEZA Earning", 7540:130579): every payment IDEEZA
// earns from, one row each.
//
// Prototype only, worked out the Dashboard's way: from the calendar day, never at random on each load, so
// a page reads the same on every visit. The rows ARE the money the rest of Finance counts: a day's
// revenue from a source (lib/admin/finance-data.ts revenueOf, so the Dashboard, Finance Analytics, the
// Journal's daily receipts, Profit & Loss and the Balance Sheet) is the sum of that day's rows here.
//
// What IDEEZA earns from, as the creator side charges for it:
//   • Subscription: plan payments. Each paying subscriber pays on the day they joined, every month (or
//     every year at Plan & pricing's 20% off), at their plan's price, a coupon off the first payment
//     sometimes. How many pay a plan on a day follows User Analytics' Tinkerer, Builder and Disruptor
//     users, so Total Active Subscribers and MRR are Finance Analytics' own.
//   • AI Credits: credit packs (Starter, Pro, Power) and custom amounts, at their prices less the
//     buyer's plan discount (credit-pricing.ts). Credits last VALIDITY_MONTHS.
//   • Premium Parts: premium parts and Agile Modules bought for a project's board. IDEEZA sells them, so
//     the whole price is IDEEZA's (the Figma shows no maker, fee or payout).
//   • Service Providers: IDEEZA's 10% on freelance work, one row a payment released from escrow, the
//     work adding up to Service Provider Analytics' freelancer earnings. The sample freelancers' jobs
//     (provider-work.ts) are among them, so a history here and their details count the same work. Send to Manufacture takes no
//     fee, so manufacturers earn IDEEZA nothing and have no rows.
//   • Marketplace: the 2.5% fee on every sale, one row a sale of the marketplace's ledger
//     (market-ledger.ts), so NFT Marketplace › Purchase History, User Analytics' Users' sales and the
//     Dashboard's NFTs sold are these same sales. The Figma has no page for it; the Report lists it so
//     its total is everything IDEEZA earned.
// A failed payment brings nothing; a refunded one brings nothing either (the money went back).
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, type DayKey, type DayRange } from "../blog/date-range";
import { COUPONS, couponSaving, type PaidTier } from "../create/coupons";
import { CREDIT_PACKS, CUSTOM_RATE, VALIDITY_MONTHS, discountFor, type BillingCycle } from "../create/credit-pricing";
import { priceOf } from "../create/plans";
import { PROJECTS } from "../feed";
import { MODULE_CATALOG, PART_CATALOG } from "../pcb/part-catalog";
import { dayValue, LAUNCH } from "./dashboard-data";
import { ledgerOf, namedPersonOf } from "./market-ledger";
import { freelanceJobsOn, SAMPLE_FREELANCERS } from "./provider-work";
import { COUNTRIES, planCountsOn } from "./users-data";
import { emailOf } from "./words";

// ── Words ────────────────────────────────────────────────────────────────────

export type IncomeSource = "subscription" | "credits" | "parts" | "providers" | "marketplace";
/** In the menu's order (Report · Subscriptions · Premium Parts · Service Providers · AI Credits), then the
 *  Marketplace fee the Report adds. */
export const INCOME_SOURCES: readonly IncomeSource[] = ["subscription", "parts", "providers", "credits", "marketplace"];
export const SOURCE_WORD: Record<IncomeSource, string> = {
  subscription: "Subscription",
  parts: "Premium Parts",
  providers: "Service Providers",
  credits: "AI Credits",
  marketplace: "Marketplace",
};
/** What IDEEZA earns from each, as a card or a chart line names it. */
export const EARNING_WORD: Record<IncomeSource, string> = {
  subscription: "Subscription Sales",
  parts: "Premium Part Sales",
  providers: "Service Provider Fees",
  credits: "AI Credit Sales",
  marketplace: "Marketplace Fees",
};

export type TxStatus = "success" | "failed" | "refunded";
export const TX_STATUS_WORD: Record<TxStatus, string> = { success: "Success", failed: "Failed", refunded: "Refunded" };
/** Why a payment failed: one of the three the Figma's tooltip names, the payment's own. */
export const FAIL_REASONS = ["Card expired", "Insufficient funds", "Bank decline"] as const;
export type FailReason = (typeof FAIL_REASONS)[number];

// ── Sample numbers from a seed ───────────────────────────────────────────────

/** A number in [0, 1) from small whole numbers: the same numbers, the same result. */
export function mix(a: number, b = 0, c = 0, d = 0): number {
  let h = 0x9e3779b9 ^ Math.imul(a | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) ^ Math.imul(b | 0, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 13), 0x85ebca6b) ^ Math.imul(d | 0, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const pick = <T>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];

const DAY_MS = 86400000;
const LAUNCH_MS = dateOf(LAUNCH).getTime();
/** Days since launch (launch is 0). */
export const dayNoOf = (d: DayKey) => Math.round((dateOf(d).getTime() - LAUNCH_MS) / DAY_MS);
const dayOfNo = (n: number) => addDays(LAUNCH, n);
const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();
const ymd = (d: DayKey) => d.split("-").map(Number) as [number, number, number];
/** "TXN-261218-S31842": the day and the source, so an id never repeats. */
const idOf = (d: DayKey, letter: string, n: number | string) => `TXN-${d.slice(2, 4)}${d.slice(5, 7)}${d.slice(8, 10)}-${letter}${n}`;

/** The moment a row happened on its day: the day's start plus a second of the day from the seed. On the
 *  calendar's today the seconds spread over the part of the day gone by, so no payment is later than now
 *  (the day's rows and sums stay the same). */
const atOf = (d: DayKey, u: number) => {
  const start = dateOf(d).getTime();
  const now = Date.now();
  const span = now >= start && now < start + DAY_MS ? Math.max(60000, now - start) : DAY_MS;
  return start + Math.floor(u * (span - 60000));
};

// ── People ───────────────────────────────────────────────────────────────────

const FIRST = [
  "Maya",
  "Leo",
  "Amara",
  "Rafi",
  "Sofia",
  "Kenji",
  "Nadia",
  "Omar",
  "Lena",
  "Arjun",
  "Elena",
  "Tomas",
  "Priya",
  "Yusuf",
  "Hana",
  "Diego",
  "Ines",
  "Kwame",
  "Mira",
  "Sam",
  "Aisha",
  "Jonas",
  "Lucia",
  "Tariq",
  "Freya",
  "Mateo",
  "Zara",
  "Ibrahim",
  "Clara",
  "Daniel",
  "Fatima",
  "Noah",
  "Rina",
  "Victor",
  "Selin",
  "Kai",
  "Amelia",
  "Hassan",
  "Julia",
  "Ravi",
  "Nora",
  "Felix",
  "Layla",
  "Bruno",
  "Eva",
  "Samir",
  "Chloe",
  "Imran",
  "Anika",
  "Marco",
  "Grace",
  "Tanvir",
  "Lina",
  "Oscar",
  "Rhea",
  "Adam",
  "Yara",
  "Ethan",
  "Sana",
  "Lucas",
] as const;
const LAST = [
  "Karim",
  "Okafor",
  "Lindgren",
  "Haque",
  "Moreno",
  "Tanaka",
  "Rahman",
  "Fischer",
  "Novak",
  "Mehta",
  "Rossi",
  "Berg",
  "Iyer",
  "Demir",
  "Kowalski",
  "Mensah",
  "Silva",
  "Ahmed",
  "Larsen",
  "Nguyen",
  "Costa",
  "Weber",
  "Chowdhury",
  "Park",
  "Dubois",
  "Hossain",
  "Mwangi",
  "Ortiz",
  "Varga",
  "Sato",
  "Bianchi",
  "Khan",
  "Petrov",
  "Alvarez",
  "Jensen",
  "Islam",
  "Laurent",
  "Reyes",
  "Kaur",
  "Wagner",
  "Sultana",
  "Murphy",
  "Abbasi",
  "Yilmaz",
  "Kim",
  "Santos",
  "Holm",
  "Banerjee",
  "Oyelaran",
  "Marsh",
  "Ito",
  "Farah",
  "Quinn",
  "Duarte",
  "Nakamura",
  "Ali",
  "Hughes",
  "Sharma",
  "Ekwueme",
  "Popescu",
] as const;
const STREETS = [
  "Lake Road",
  "Harbour Street",
  "Station Road",
  "Mill Lane",
  "Park Avenue",
  "Hill Street",
  "Garden Row",
  "River Walk",
  "Market Street",
  "Oak Drive",
] as const;
/** A few towns for the countries most users are in; elsewhere the country alone. */
const TOWNS: Record<string, readonly string[]> = {
  US: ["Austin", "Chicago", "Seattle", "Denver", "Boston"],
  AU: ["Sydney", "Melbourne", "Brisbane", "Perth"],
  BD: ["Dhaka", "Chattogram", "Sylhet", "Khulna"],
  IN: ["Pune", "Bengaluru", "Chennai", "Hyderabad"],
  PK: ["Lahore", "Karachi", "Islamabad"],
  GB: ["Leeds", "Bristol", "Manchester"],
  DE: ["Berlin", "Munich", "Hamburg"],
  CA: ["Toronto", "Vancouver", "Ottawa"],
};
const COUNTRY_TOTAL = COUNTRIES.reduce((a, c) => a + c[2], 0);
function countryOf(u: number): (typeof COUNTRIES)[number] {
  let t = u * COUNTRY_TOTAL;
  for (const c of COUNTRIES) {
    t -= c[2];
    if (t < 0) return c;
  }
  return COUNTRIES[COUNTRIES.length - 1];
}

export type Person = {
  id: number;
  name: string;
  initials: string;
  email: string;
  country: string;
  countryCode: string;
  city: string | null;
  address: string;
  postalCode: string;
};

const PEOPLE = new Map<number, Person>();
/** A sample person from their number: the same number, the same person, everywhere. Below zero is someone the
 *  marketplace's samples name (a creator or demo buyer of Users › Projects & Products). */
export function personOf(id: number): Person {
  const hit = PEOPLE.get(id);
  if (hit) return hit;
  const first = pick(FIRST, mix(id, 1));
  const last = pick(LAST, mix(id, 2));
  const [code, country] = countryOf(mix(id, 3));
  const towns = TOWNS[code];
  const p: Person = {
    id,
    name: `${first} ${last}`,
    initials: `${first[0]}${last[0]}`,
    email: `${first}.${last}${id % 10000}@example.com`.toLowerCase(),
    country,
    countryCode: code,
    city: towns ? pick(towns, mix(id, 4)) : null,
    address: `${10 + Math.floor(mix(id, 5) * 190)} ${pick(STREETS, mix(id, 6))}`,
    postalCode: String(10000 + Math.floor(mix(id, 7) * 89999)),
  };
  const known = namedPersonOf(id);
  if (known) Object.assign(p, { name: known.name, initials: known.initials, email: known.email ?? `${known.name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com` });
  if (PEOPLE.size > 20000) PEOPLE.clear();
  PEOPLE.set(id, p);
  return p;
}

export type PayKind = "visa" | "mastercard" | "paypal" | "usdt" | "idz";
export const PAY_KIND_WORD: Record<PayKind, string> = { visa: "VISA", mastercard: "Mastercard", paypal: "PayPal", usdt: "USDT", idz: "IDZ" };
export type PayMethod = { kind: PayKind; words: string };

/** How a person pays: one card, PayPal account or wallet each, as their checkout keeps it. */
export function methodOf(personId: number): PayMethod {
  const u = mix(personId, 8);
  const kind: PayKind = u < 0.3 ? "visa" : u < 0.55 ? "mastercard" : u < 0.8 ? "paypal" : u < 0.92 ? "usdt" : "idz";
  if (kind === "visa" || kind === "mastercard") return { kind, words: `•••• ${String(1000 + Math.floor(mix(personId, 9) * 8999))}` };
  if (kind === "paypal") {
    const email = personOf(personId).email;
    return { kind, words: `${email.slice(0, 2)}***@${email.split("@")[1]}` };
  }
  const hex = (n: number) =>
    Math.floor(mix(personId, n) * 0xffff)
      .toString(16)
      .padStart(4, "0");
  return { kind, words: `0x${hex(10)}…${hex(11)}` };
}

// ── Subscriptions ────────────────────────────────────────────────────────────

/** The share of subscribers who pay by the year (Plan & pricing's 20% off). */
export const YEARLY_SHARE = 0.35;
export const PAID_TIERS: readonly PaidTier[] = ["tinkerer", "builder", "disruptor"];
export const TIER_WORD: Record<PaidTier | "free", string> = { free: "Free", tinkerer: "Tinkerer", builder: "Builder", disruptor: "Disruptor" };
export const CYCLE_WORD: Record<BillingCycle, string> = { monthly: "Monthly", yearly: "Yearly" };
/** Six kinds of subscriber: each paid plan, by the month and by the year. */
const SLOTS = PAID_TIERS.flatMap((tier) => (["monthly", "yearly"] as const).map((cycle) => ({ tier, cycle })));
/** A subscriber's person: slot and place in the slot, interleaved so every number is someone. */
const subscriberPerson = (slot: number, k: number) => k * SLOTS.length + slot;

type SlotDays = { n: Int32Array; hi: Int32Array; today: DayKey };
let slotDays: SlotDays | null = null;

/** Every day's subscribers per slot (n) and the most there had been by then (hi): a subscriber k joined on
 *  the first day hi passed k, and pays while k is below n. */
function slotsOf(today: DayKey): SlotDays {
  if (slotDays?.today === today) return slotDays;
  const days = Math.max(0, dayNoOf(today)) + 1;
  const n = new Int32Array(days * SLOTS.length);
  const hi = new Int32Array(days * SLOTS.length);
  for (let t = 0; t < days; t++) {
    const counts = planCountsOn(dayOfNo(t), today);
    PAID_TIERS.forEach((_, i) => {
      const all = counts[i + 1];
      const monthly = Math.round(all * (1 - YEARLY_SHARE));
      const at = t * SLOTS.length + i * 2;
      n[at] = monthly;
      n[at + 1] = all - monthly;
      for (const s of [at, at + 1]) hi[s] = Math.max(n[s], t ? hi[s - SLOTS.length] : 0);
    });
  }
  slotDays = { n, hi, today };
  return slotDays;
}
const nOf = (s: SlotDays, t: number, slot: number) => (t < 0 ? 0 : s.n[t * SLOTS.length + slot]);
const hiOf = (s: SlotDays, t: number, slot: number) => (t < 0 ? 0 : s.hi[t * SLOTS.length + slot]);

/** Subscribers there before launch joined over the 30 (monthly) or 365 (yearly) days before it (the
 *  monthly ones from 1 December, so the 1st has its renewals too). */
const seedJoinOf = (slot: number, k: number): DayKey =>
  addDays(LAUNCH, (SLOTS[slot].cycle === "monthly" ? -2 : -1) - (k % (SLOTS[slot].cycle === "monthly" ? 30 : 365)));
/** Those join days' month and day, one per place in the cycle. */
const SEED_DAYS = {
  monthly: Array.from({ length: 30 }, (_, k) => ymd(addDays(LAUNCH, -2 - k))),
  yearly: Array.from({ length: 365 }, (_, k) => ymd(addDays(LAUNCH, -1 - k))),
};

/** The day a subscriber joined. */
export function joinDayOf(slot: number, k: number, today: DayKey): DayKey {
  const s = slotsOf(today);
  if (k < nOf(s, 0, slot)) return seedJoinOf(slot, k);
  let lo = 0;
  let up = dayNoOf(today);
  if (hiOf(s, up, slot) <= k) return addDays(today, 1);
  while (lo < up) {
    const mid = (lo + up) >> 1;
    if (hiOf(s, mid, slot) > k) up = mid;
    else lo = mid + 1;
  }
  return dayOfNo(lo);
}

/** The days a subscriber joined on whose renewals fall on `d`, as [first k, last k + 1) ranges. */
function payingOn(d: DayKey, slot: number, today: DayKey): { from: number; to: number; first: boolean }[] {
  const s = slotsOf(today);
  const t = dayNoOf(d);
  const active = nOf(s, t, slot);
  const seeds = nOf(s, 0, slot);
  const [y, m, dd] = ymd(d);
  const monthly = SLOTS[slot].cycle === "monthly";
  const out: { from: number; to: number; first: boolean }[] = [];
  const add = (from: number, to: number, first: boolean) => {
    const a = Math.max(from, seeds);
    const b = Math.min(to, active);
    if (b > a) out.push({ from: a, to: b, first });
  };
  // Who joined on this day pays for the first time.
  add(hiOf(s, t - 1, slot), hiOf(s, t, slot), true);
  // Who joined on the same day of an earlier month (or year) renews; a day a month lacks moves to its last.
  const lastOfMonth = dd === daysInMonth(y, m);
  if (monthly) {
    for (let back = 1; ; back++) {
      const mm = ((((m - 1 - back) % 12) + 12) % 12) + 1;
      const yy = y + Math.floor((m - 1 - back) / 12);
      const first = `${yy}-${String(mm).padStart(2, "0")}-01`;
      if (addDays(first, daysInMonth(yy, mm) - 1) < LAUNCH) break;
      const top = lastOfMonth ? daysInMonth(yy, mm) : Math.min(dd, daysInMonth(yy, mm));
      for (let day = dd; day <= top; day++) {
        if (day > daysInMonth(yy, mm)) break;
        const x = `${yy}-${String(mm).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        if (x < LAUNCH) continue;
        const tx = dayNoOf(x);
        add(hiOf(s, tx - 1, slot), hiOf(s, tx, slot), false);
      }
    }
  } else {
    for (let yy = y - 1; `${yy}-12-31` >= LAUNCH; yy--) {
      const top = m === 2 && dd === 28 ? Math.min(29, daysInMonth(yy, 2)) : dd;
      for (let day = dd; day <= top; day++) {
        const x = `${yy}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        if (x < LAUNCH) continue;
        const tx = dayNoOf(x);
        add(hiOf(s, tx - 1, slot), hiOf(s, tx, slot), false);
      }
    }
  }
  // Those there before launch renew on their own day (a day the month lacks moves to its last).
  const seedDays = monthly ? SEED_DAYS.monthly : SEED_DAYS.yearly;
  const dim = daysInMonth(y, m);
  const top = Math.min(seeds, active);
  seedDays.forEach(([, jm, jd], k0) => {
    if ((!monthly && jm !== m) || Math.min(jd, dim) !== dd) return;
    for (let k = k0; k < top; k += seedDays.length) out.push({ from: k, to: k + 1, first: false });
  });
  return out;
}

export type SubscriptionTx = {
  source: "subscription";
  id: string;
  day: DayKey;
  at: number;
  status: TxStatus;
  failReason: FailReason | null;
  person: number;
  method: PayMethod;
  /** Cents charged (the plan's price less any coupon). */
  amount: number;
  /** Cents IDEEZA keeps: the amount, unless it failed or was refunded. */
  earning: number;
  tier: PaidTier;
  cycle: BillingCycle;
  /** The plan's price before any coupon, in cents. */
  list: number;
  coupon: { code: string; saving: number } | null;
  slot: number;
  k: number;
  joined: DayKey;
  autoRenew: boolean;
  nextBilling: DayKey;
};

const addMonthsTo = (d: DayKey, months: number): DayKey => {
  const [y, m, dd] = ymd(d);
  const total = y * 12 + (m - 1) + months;
  const yy = Math.floor(total / 12);
  const mm = (total % 12) + 1;
  return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(dd, daysInMonth(yy, mm))).padStart(2, "0")}`;
};

/** Whole months from one day to a later one (a renewal falls a whole number of them after joining). */
const monthsBetween = (a: DayKey, b: DayKey) => {
  const [ay, am] = ymd(a);
  const [by, bm] = ymd(b);
  return (by - ay) * 12 + (bm - am);
};

/** A status from a seed: about 1 in 80 fails, 1 in 200 is refunded. */
function statusOf(u: number, failShare: number, refundShare: number): TxStatus {
  return u < failShare ? "failed" : u < failShare + refundShare ? "refunded" : "success";
}

function subscriptionTx(slot: number, k: number, d: DayKey, first: boolean, today: DayKey): SubscriptionTx {
  const { tier, cycle } = SLOTS[slot];
  const t = dayNoOf(d);
  const person = subscriberPerson(slot, k);
  const list = Math.round(priceOf(tier, cycle).period * 100);
  let coupon: SubscriptionTx["coupon"] = null;
  if (first && mix(person, t, 21) < 0.16) {
    const open = COUPONS.filter((c) => d <= c.ends && (c.plans === "all" || c.plans.includes(tier)));
    if (open.length) {
      const c = pick(open, mix(person, t, 22));
      coupon = { code: c.code, saving: Math.round(couponSaving(c, list / 100) * 100) };
    }
  }
  const amount = list - (coupon?.saving ?? 0);
  const status = statusOf(mix(person, t, 23), 0.012, 0.005);
  const joined = first ? d : joinDayOf(slot, k, today);
  return {
    source: "subscription",
    id: idOf(d, "S", `${slot}${k}`),
    day: d,
    at: atOf(d, mix(person, 24)),
    status,
    failReason: status === "failed" ? pick(FAIL_REASONS, mix(person, t, 25)) : null,
    person,
    method: methodOf(person),
    amount,
    earning: status === "success" ? amount : 0,
    tier,
    cycle,
    list,
    coupon,
    slot,
    k,
    joined,
    autoRenew: mix(person, 26) < 0.86,
    nextBilling: addMonthsTo(joined, monthsBetween(joined, d) + (cycle === "monthly" ? 1 : 12)),
  };
}

function subscriptionsOn(d: DayKey, today: DayKey): SubscriptionTx[] {
  const out: SubscriptionTx[] = [];
  SLOTS.forEach((_, slot) => {
    for (const r of payingOn(d, slot, today)) for (let k = r.from; k < r.to; k++) out.push(subscriptionTx(slot, k, d, r.first, today));
  });
  return out;
}

/** A subscriber's payments, newest first, up to `until`. */
export function subscriptionHistoryOf(slot: number, k: number, until: DayKey, today: DayKey): SubscriptionTx[] {
  const joined = joinDayOf(slot, k, today);
  const s = slotsOf(today);
  const months = SLOTS[slot].cycle === "monthly" ? 1 : 12;
  const out: SubscriptionTx[] = [];
  for (let i = 0; ; i++) {
    const d = addMonthsTo(joined, i * months);
    if (d > until || d > today) break;
    if (d < LAUNCH) continue;
    if (k >= nOf(s, dayNoOf(d), slot)) continue;
    out.push(subscriptionTx(slot, k, d, i === 0, today));
  }
  return out.reverse();
}

/** A person's plan on a day: the plan they pay for, or Free. */
export function planOfPerson(person: number, d: DayKey, today: DayKey): { tier: PaidTier | "free"; cycle: BillingCycle } {
  const slot = person % SLOTS.length;
  const k = Math.floor(person / SLOTS.length);
  const s = slotsOf(today);
  const t = Math.min(dayNoOf(d), dayNoOf(today));
  if (t < 0 || k >= nOf(s, t, slot)) return { tier: "free", cycle: "monthly" };
  return SLOTS[slot];
}

const USERS = new Map<string, number>();
/** Everyone with an account on a day (User Analytics' users): the people a buyer is picked from. */
function usersOn(d: DayKey, today: DayKey): number {
  const id = `${today}|${d}`;
  const hit = USERS.get(id);
  if (hit !== undefined) return hit;
  const n = planCountsOn(d, today).reduce((a, x) => a + x, 0);
  if (USERS.size > 5000) USERS.clear();
  USERS.set(id, n);
  return n;
}

// ── AI credits ───────────────────────────────────────────────────────────────

export type CreditPlanName = "Starter" | "Pro" | "Power" | "Custom";
export const CREDIT_PLANS: readonly CreditPlanName[] = ["Starter", "Pro", "Power", "Custom"];

export type CreditTx = {
  source: "credits";
  id: string;
  day: DayKey;
  at: number;
  status: TxStatus;
  failReason: FailReason | null;
  person: number;
  method: PayMethod;
  amount: number;
  earning: number;
  pack: CreditPlanName;
  credits: number;
  /** The price before the buyer's plan discount, in cents. */
  list: number;
  /** The buyer's plan that day, which sets the discount. */
  plan: PaidTier | "free";
  expires: DayKey;
};

/** What a purchase averages, to turn a day's credit sales into a number of purchases. */
const CREDIT_AVERAGE = 12.5;

function creditTx(d: DayKey, i: number, today: DayKey): CreditTx {
  const t = dayNoOf(d);
  const person = Math.floor(mix(t, i, 31) * usersOn(d, today));
  const { tier, cycle } = planOfPerson(person, d, today);
  const discount = discountFor(tier, cycle);
  const u = mix(t, i, 32);
  const pack = u < 0.35 ? CREDIT_PACKS[0] : u < 0.7 ? CREDIT_PACKS[1] : u < 0.88 ? CREDIT_PACKS[2] : null;
  // A custom amount is $5–$124 worth, in tens of credits at the rate credits sell for (so a new rate changes how
  // many credits people get, not what IDEEZA earns).
  const custom = 10 * Math.round((5 + Math.floor(mix(t, i, 33) ** 3 * 120)) / CUSTOM_RATE / 10);
  const credits = pack ? pack.base + pack.bonus : custom;
  const listDollars = pack ? pack.price : credits * CUSTOM_RATE;
  const list = Math.round(listDollars * 100);
  const amount = Math.round(list * (1 - discount));
  const status = statusOf(mix(t, i, 34), 0.025, 0);
  return {
    source: "credits",
    id: idOf(d, "C", i),
    day: d,
    at: atOf(d, mix(t, i, 35)),
    status,
    failReason: status === "failed" ? pick(FAIL_REASONS, mix(t, i, 36)) : null,
    person,
    method: methodOf(person),
    amount,
    earning: status === "success" ? amount : 0,
    pack: pack ? (pack.name as CreditPlanName) : "Custom",
    credits,
    list,
    plan: tier,
    expires: addMonthsTo(d, VALIDITY_MONTHS),
  };
}

const creditCountOn = (d: DayKey, today: DayKey) => Math.round(dayValue("creditSales", d, today) / CREDIT_AVERAGE);

function creditsOn(d: DayKey, today: DayKey): CreditTx[] {
  const n = creditCountOn(d, today);
  return Array.from({ length: n }, (_, i) => creditTx(d, i, today));
}

// ── Premium parts ────────────────────────────────────────────────────────────

export type ElementType = "Part" | "Agile Module";
export const ELEMENT_TYPES: readonly ElementType[] = ["Part", "Agile Module"];

export type PartTx = {
  source: "parts";
  id: string;
  day: DayKey;
  at: number;
  status: TxStatus;
  failReason: FailReason | null;
  person: number;
  method: PayMethod;
  amount: number;
  earning: number;
  element: ElementType;
  project: string;
  /** What was bought, each with its price in cents. */
  items: { name: string; price: number }[];
};

const PART_AVERAGE = 24;
const PROJECT_TITLES = PROJECTS.map((p) => p.title);

function partTx(d: DayKey, i: number, today: DayKey): PartTx {
  const t = dayNoOf(d);
  const person = Math.floor(mix(t, i, 41) * usersOn(d, today));
  const element: ElementType = mix(t, i, 42) < 0.25 ? "Agile Module" : "Part";
  const count = 1 + Math.floor(mix(t, i, 43) * (element === "Part" ? 5 : 3));
  const items = Array.from({ length: count }, (_, j) => {
    const u = mix(t, i, 44, j);
    return element === "Part"
      ? { name: pick(PART_CATALOG, u).part, price: 100 * (2 + Math.floor(mix(t, i, 45, j) * 8)) }
      : { name: pick(MODULE_CATALOG, u).name, price: 100 * (12 + Math.floor(mix(t, i, 45, j) * 30)) };
  });
  const amount = items.reduce((a, x) => a + x.price, 0);
  const status = statusOf(mix(t, i, 46), 0.02, 0.015);
  return {
    source: "parts",
    id: idOf(d, "P", i),
    day: d,
    at: atOf(d, mix(t, i, 47)),
    status,
    failReason: status === "failed" ? pick(FAIL_REASONS, mix(t, i, 48)) : null,
    person,
    method: methodOf(person),
    amount,
    earning: status === "success" ? amount : 0,
    element,
    project: pick(PROJECT_TITLES, mix(person, 49)),
    items,
  };
}

const partCountOn = (d: DayKey, today: DayKey) => Math.round(dayValue("partSales", d, today) / PART_AVERAGE);

function partsOn(d: DayKey, today: DayKey): PartTx[] {
  const n = partCountOn(d, today);
  return Array.from({ length: n }, (_, i) => partTx(d, i, today));
}

// ── A day's work split into payments ─────────────────────────────────────────

/** Whole-dollar payments that add up to `total` exactly: each between `low` and `low + spread`, the
 *  last taking what is left. */
function splitDollars(total: number, low: number, spread: number, seed: number, salt: number): number[] {
  const out: number[] = [];
  let left = total;
  while (left >= low * 2) {
    const a = Math.min(left - low, low + Math.floor(mix(seed, out.length, salt) * spread));
    out.push(a);
    left -= a;
  }
  if (left > 0) out.push(left);
  return out;
}

// ── Service providers ────────────────────────────────────────────────────────

/** IDEEZA's fee on freelance work, as the hiring side charges it. */
export const FREELANCE_FEE_PCT = 10;
/** A freelancer: the sample ones the Creator panel hires (by their own id), or one of the others. */
export type Provider = { id: string; name: string; initials: string; email: string; role: string; sample: boolean };

const PROVIDERS = new Map<number, Provider>();
/** Freelancer n: the first are the sample freelancers (provider-work.ts: the Creator panel's ten and two
 *  former ones), the rest sample people. */
export function providerOf(n: number): Provider {
  const hit = PROVIDERS.get(n);
  if (hit) return hit;
  const f = SAMPLE_FREELANCERS[n] ?? null;
  const p = f ? null : personOf(5_000_000 + n);
  const out: Provider = f
    ? { id: f.id, name: f.name, initials: f.initials, email: f.email ?? emailOf(f.name), role: f.role, sample: true }
    : { id: `fl${n}`, name: p!.name, initials: p!.initials, email: p!.email, role: pick(ROLES, mix(n, 51)), sample: false };
  PROVIDERS.set(n, out);
  return out;
}
const ROLES = ["PCB Engineer", "Firmware Developer", "Industrial Designer", "3D Modeller", "Embedded Engineer", "Hardware Tester"] as const;

export type ProviderTx = {
  source: "providers";
  id: string;
  day: DayKey;
  at: number;
  status: TxStatus;
  failReason: null;
  /** The client: the creator who paid for the work. */
  person: number;
  method: PayMethod;
  /** The work released from escrow, in cents. */
  amount: number;
  /** IDEEZA's fee on it, in cents. */
  fee: number;
  earning: number;
  provider: number;
  orderId: string;
};

function providersOn(d: DayKey, today: DayKey): ProviderTx[] {
  const t = dayNoOf(d);
  const total = Math.round(dayValue("freelanceEarning", d, today));
  const rowOf = (dollars: number, j: number, sample: number | null, status: TxStatus): ProviderTx => {
    const provider = sample ?? SAMPLE_FREELANCERS.length + Math.floor(mix(t, j, 54) * 600);
    const person = Math.floor(mix(t, j, 55) * usersOn(d, today));
    const fee = dollars * FREELANCE_FEE_PCT;
    return {
      source: "providers",
      id: idOf(d, "F", j),
      day: d,
      at: atOf(d, mix(t, j, 57)),
      status,
      failReason: null,
      person,
      method: methodOf(person),
      amount: dollars * 100,
      fee,
      earning: status === "success" ? fee : 0,
      provider,
      orderId: `FL-${d.slice(2, 4)}${d.slice(5, 7)}${d.slice(8, 10)}${String(j).padStart(2, "0")}`,
    };
  };
  const paid = splitDollars(total, 150, 2250, t, 52).map((dollars, j) => ({ dollars, status: statusOf(mix(t, j, 56), 0, 0.03) }));
  // The sample freelancers' jobs that day come out of the largest payments, so the day's work and IDEEZA's
  // fee on it stay what they are; only who did it changes.
  const jobs = freelanceJobsOn(d);
  for (const job of jobs) {
    let left = job.dollars;
    while (left > 0) {
      const big = paid.filter((p) => p.status === "success").sort((a, b) => b.dollars - a.dollars)[0];
      if (!big || big.dollars <= 1) break;
      const take = Math.min(left, big.dollars - 1);
      big.dollars -= take;
      left -= take;
    }
  }
  return [...paid.map((p, j) => rowOf(p.dollars, j, null, p.status)), ...jobs.map((x, k) => rowOf(x.dollars, paid.length + k, x.n, "success"))];
}

// ── Marketplace ──────────────────────────────────────────────────────────────

/** The marketplace fee on every sale (2.5%, lib/market/fee.ts). */
export const MARKET_FEE_BPS = 250;
export type NftKind = "Main NFT" | "Physical NFT" | "Virtual NFT";

export type MarketTx = {
  source: "marketplace";
  id: string;
  day: DayKey;
  at: number;
  status: TxStatus;
  failReason: null;
  /** The buyer. */
  person: number;
  method: PayMethod;
  /** The sale, in cents. */
  amount: number;
  fee: number;
  earning: number;
  seller: number;
  project: string;
  nft: NftKind;
};

const NFT_WORD: Record<"main" | "physical" | "virtual", NftKind> = { main: "Main NFT", physical: "Physical NFT", virtual: "Virtual NFT" };

function marketOn(d: DayKey, today: DayKey): MarketTx[] {
  return (ledgerOf(today).salesOn.get(d) ?? []).map((s, j) => {
    const fee = Math.round((s.listing.cents * MARKET_FEE_BPS) / 10000);
    return {
      source: "marketplace",
      id: idOf(d, "M", j),
      day: d,
      at: s.at,
      status: "success",
      failReason: null,
      person: s.buyer,
      method: methodOf(s.buyer),
      amount: s.listing.cents,
      fee,
      earning: fee,
      seller: s.listing.creator,
      project: s.listing.projectTitle,
      nft: NFT_WORD[s.listing.kind],
    };
  });
}

// ── Every row ────────────────────────────────────────────────────────────────

export type IncomeTx = SubscriptionTx | CreditTx | PartTx | ProviderTx | MarketTx;
type TxOf<S extends IncomeSource> = Extract<IncomeTx, { source: S }>;

const MAKERS: { [S in IncomeSource]: (d: DayKey, today: DayKey) => TxOf<S>[] } = {
  subscription: subscriptionsOn,
  credits: creditsOn,
  parts: partsOn,
  providers: providersOn,
  marketplace: marketOn,
};

const inside = (d: DayKey, today: DayKey) => d >= LAUNCH && d <= today;

const DAY_ROWS = new Map<string, IncomeTx[]>();
/** A source's rows on a day, newest first. */
export function rowsOn<S extends IncomeSource>(source: S, d: DayKey, today: DayKey): TxOf<S>[] {
  if (!inside(d, today)) return [];
  const id = `${today}|${source}|${d}`;
  const hit = DAY_ROWS.get(id);
  if (hit) return hit as TxOf<S>[];
  const rows = (MAKERS[source] as (d: DayKey, today: DayKey) => TxOf<S>[])(d, today).sort((a, b) => b.at - a.at);
  if (DAY_ROWS.size > 1500) DAY_ROWS.clear();
  DAY_ROWS.set(id, rows);
  return rows;
}

/** A source's rows in a range, newest first. */
export function rowsIn<S extends IncomeSource>(source: S, r: DayRange, today: DayKey): TxOf<S>[] {
  const out: TxOf<S>[] = [];
  const to = r.to > today ? today : r.to;
  for (let d = to; d >= r.from && d >= LAUNCH; d = addDays(d, -1)) for (const x of rowsOn(source, d, today)) out.push(x);
  return out;
}

export type DaySums = {
  /** Rows that day. */
  rows: number;
  success: number;
  failed: number;
  refunded: number;
  /** Cents IDEEZA kept. */
  earning: number;
  /** Cents of the failed payments, and of the refunded ones (what went back). */
  failedAmount: number;
  refundedAmount: number;
};

const SUMS = new Map<string, DaySums>();
/** A source's day in figures, worked out once. */
export function daySumsOf(source: IncomeSource, d: DayKey, today: DayKey): DaySums {
  const id = `${today}|${source}|${d}`;
  const hit = SUMS.get(id);
  if (hit) return hit;
  const s: DaySums = { rows: 0, success: 0, failed: 0, refunded: 0, earning: 0, failedAmount: 0, refundedAmount: 0 };
  if (inside(d, today)) {
    for (const x of (MAKERS[source] as (d: DayKey, today: DayKey) => IncomeTx[])(d, today)) {
      s.rows++;
      s[x.status]++;
      s.earning += x.earning;
      if (x.status === "failed") s.failedAmount += x.amount;
      if (x.status === "refunded") s.refundedAmount += x.amount;
    }
  }
  if (SUMS.size > 20000) SUMS.clear();
  SUMS.set(id, s);
  return s;
}

/** A source's figures over a range. */
export function sumsIn(source: IncomeSource, r: DayRange, today: DayKey): DaySums {
  const s: DaySums = { rows: 0, success: 0, failed: 0, refunded: 0, earning: 0, failedAmount: 0, refundedAmount: 0 };
  const from = r.from < LAUNCH ? LAUNCH : r.from;
  const to = r.to > today ? today : r.to;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const x = daySumsOf(source, d, today);
    s.rows += x.rows;
    s.success += x.success;
    s.failed += x.failed;
    s.refunded += x.refunded;
    s.earning += x.earning;
    s.failedAmount += x.failedAmount;
    s.refundedAmount += x.refundedAmount;
  }
  return s;
}

/** What IDEEZA earned from a source on a day, in cents. */
export const earningOn = (source: IncomeSource, d: DayKey, today: DayKey) => daySumsOf(source, d, today).earning;

// ── One person's other payments ──────────────────────────────────────────────

/** A buyer's other purchases of a kind, newest first, from launch to `until` (at most `max`). */
export function purchasesOf<S extends "credits" | "parts">(source: S, person: number, until: DayKey, today: DayKey, max = 50): TxOf<S>[] {
  const out: TxOf<S>[] = [];
  const salt = source === "credits" ? 31 : 41;
  const count = source === "credits" ? creditCountOn : partCountOn;
  const make = (source === "credits" ? creditTx : partTx) as (d: DayKey, i: number, today: DayKey) => TxOf<S>;
  for (let d = until > today ? today : until; d >= LAUNCH && out.length < max; d = addDays(d, -1)) {
    const t = dayNoOf(d);
    const users = usersOn(d, today);
    const n = count(d, today);
    for (let i = 0; i < n; i++) if (Math.floor(mix(t, i, salt) * users) === person) out.push(make(d, i, today));
  }
  return (out as IncomeTx[]).sort((a, b) => b.at - a.at) as TxOf<S>[];
}

/** A freelancer's fees, newest first (at most `max`). */
export function providerHistoryOf(provider: number, until: DayKey, today: DayKey, max = 200): ProviderTx[] {
  const out: ProviderTx[] = [];
  for (let d = until > today ? today : until; d >= LAUNCH && out.length < max; d = addDays(d, -1))
    for (const x of rowsOn("providers", d, today)) if (x.provider === provider) out.push(x);
  return out;
}

/** The row with this id, wherever it is. */
export function rowById(id: string, today: DayKey): IncomeTx | null {
  const m = /^TXN-(\d{2})(\d{2})(\d{2})-([SCPFM])/.exec(id);
  if (!m) return null;
  const d = `20${m[1]}-${m[2]}-${m[3]}`;
  const source: IncomeSource = ({ S: "subscription", C: "credits", P: "parts", F: "providers", M: "marketplace" } as const)[m[4] as "S"];
  return rowsOn(source, d, today).find((x) => x.id === id) ?? null;
}
