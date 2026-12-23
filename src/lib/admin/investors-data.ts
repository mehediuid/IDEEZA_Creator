// Investor › Analytics's figures (Figma Super Admin V2 › Investor › Analythics, 2634:60715).
//
// Prototype only, worked out the Dashboard's way (lib/admin/dashboard-data.ts): from the calendar day,
// never at random, so the page reads the same on every visit and agrees with the Dashboard. Total Raised
// is the Dashboard's Fund Receive and Total Investor its Total Investor; every card splits those same days
// (money by investor type, by round, through referrals), so a card's parts add up to its whole and a
// period's figures agree with its days. Investors the admin adds, changes or deletes on Investor › Contact
// count too: their difference from the samples (an InvestorBook) goes on top of the sample days.
//
// The rounds are sample ones: each day's money goes to the round open that day, at that round's price a
// share. A share's worth is the newest round's price, so Shares valuation (what every investor's shares
// are worth) grows with each investment and steps up when a new round opens, and an investor's ownership
// is their shares against every share IDEEZA has issued (the founders' and every investor's).
//
// Fixed from the Figma: the totals add up (its 345 active and 45 inactive of 564); a card's parts add up
// to its figure (each read "$5644" under $923,251); its rounds never run at once (it gave IPO and
// Series B money beside Pre-seed's); an ownership is a share of the company (its six newest investors
// owned 56% between them); a referral card counts people and the money they invested (its "Revenue" was
// money invested, and its conversion rate 100%).
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey, type DayRange } from "../blog/date-range";
import { comparableOf, comparedOf, dayValue, joinedBy, LAUNCH, pointsOf, bucketsOf, slicesOf, unit, changeOf, type Bucket, type Period, type Slice } from "./dashboard-data";
import { apportion, byCountryOf, type Demography } from "./users-data";

// ── The rounds ───────────────────────────────────────────────────────────────

export type RoundId = "pre-seed" | "seed" | "series-a" | "series-b" | "ipo";

export type Round = {
  id: RoundId;
  name: string;
  /** Its first and last day; `to` null while it is open, both null for a round not opened yet. */
  from: DayKey | null;
  to: DayKey | null;
  /** Dollars a share. */
  price: number;
};

/** The sample rounds in their order (the Figma's five). Series B and the IPO haven't opened. */
export const ROUNDS: readonly Round[] = [
  { id: "pre-seed", name: "Pre-seed", from: LAUNCH, to: "2025-03-31", price: 0.4 },
  { id: "seed", name: "Seed", from: "2025-04-01", to: "2025-12-31", price: 1 },
  { id: "series-a", name: "Series A", from: "2026-01-01", to: null, price: 2.5 },
  { id: "series-b", name: "Series B", from: null, to: null, price: 0 },
  { id: "ipo", name: "IPO", from: null, to: null, price: 0 },
];

/** The shares the founders and the team held at launch: every ownership is out of these and the investors'. */
export const FOUNDER_SHARES = 12_000_000;

/** The round open on a day, or null before launch. */
export function roundOn(day: DayKey): Round | null {
  if (day < LAUNCH) return null;
  for (const r of ROUNDS) if (r.from && day >= r.from && (r.to === null || day <= r.to)) return r;
  return null;
}

/** Where a round stands on a day: open, closed, or not opened yet. */
export function roundStateOf(r: Round, today: DayKey): "open" | "closed" | "later" {
  if (!r.from || r.from > today) return "later";
  if (r.to !== null && r.to < today) return "closed";
  return "open";
}

const overlap = (a: DayRange, from: DayKey, to: DayKey): DayRange | null => {
  const f = a.from > from ? a.from : from;
  const t = a.to < to ? a.to : to;
  return f <= t ? { from: f, to: t } : null;
};

// ── What the admin changed ───────────────────────────────────────────────────

/** Money the admin's changes on Investor › Contact put on a day (below zero: a sample's taken off), with the
 *  shares it bought. */
export type InvestorMove = { day: DayKey; amount: number; shares: number; type: InvestorType };
/** What Investor › Contact says beyond the samples (investor-contacts.ts investorBookOf): the money, the
 *  people (one more or one fewer, from the day they joined), and its list for Recent Join Investor. */
export type InvestorBook = {
  moves: readonly InvestorMove[];
  people: readonly { joinedOn: DayKey; closed: boolean; count: 1 | -1 }[];
  rows: readonly RecentInvestor[] | null;
};
/** The samples as they are. */
export const SAMPLE_BOOK: InvestorBook = { moves: [], people: [], rows: null };

const inRange = (d: DayKey, r: DayRange) => d >= r.from && d <= r.to;

/** What investors put in on a day, in dollars to the cent. */
export function raisedOn(day: DayKey, today: DayKey, book: InvestorBook = SAMPLE_BOOK): number {
  const sample = Math.round(dayValue("fundsReceived", day, today) * 100) / 100;
  if (!book.moves.length || day > today) return sample;
  return Math.max(0, book.moves.reduce((a, m) => (m.day === day ? a + m.amount : a), sample));
}

/** What investors put in over a range, in whole dollars. */
export function raisedIn(r: DayRange, today: DayKey, book: InvestorBook = SAMPLE_BOOK): number {
  let cents = 0;
  for (let d = r.from < LAUNCH ? LAUNCH : r.from; d <= r.to && d <= today; d = addDays(d, 1)) cents += Math.round(raisedOn(d, today, book) * 100);
  return Math.round(cents / 100);
}

// ── The totals ───────────────────────────────────────────────────────────────

/** The founding investors who were in before launch (the Dashboard's Total Investor starts at 40). */
export const INVESTORS_AT_LAUNCH = 40;

/** Of those in for half a year, the few who have sold every share (sample). */
const SOLD_OUT = 0.04;

/** Everyone who has invested by a day: the Dashboard's Total Investor. */
export const investorsBy = (day: DayKey, today: DayKey, book: InvestorBook = SAMPLE_BOOK) =>
  joinedBy("newInvestors", day, today, INVESTORS_AT_LAUNCH) + book.people.reduce((a, p) => (p.joinedOn <= day ? a + p.count : a), 0);

/** The five totals. Total Raised is the Dashboard's Fund Receive (every investment since launch); the
 *  average is it over the investors who joined since launch (the founding ones were in before it); an
 *  investor is active while they hold a share, inactive once they have sold every one. The two add up
 *  to Total Investor. Raised and the average are compared with a month ago, as the Dashboard's tiles. */
export function investorTotalsOf(today: DayKey, book: InvestorBook = SAMPLE_BOOK) {
  const monthAgo = addDays(today, -30);
  const raised = raisedIn({ from: LAUNCH, to: today }, today, book);
  const raisedBefore = raisedIn({ from: LAUNCH, to: monthAgo }, today, book);
  const total = investorsBy(today, today, book);
  const totalBefore = investorsBy(monthAgo, today, book);
  const joined = total - INVESTORS_AT_LAUNCH;
  const joinedBefore = totalBefore - INVESTORS_AT_LAUNCH;
  const average = joined > 0 ? Math.round(raised / joined) : 0;
  const averageBefore = joinedBefore > 0 ? Math.round(raisedBefore / joinedBefore) : 0;
  const inactive = Math.max(0, Math.round(SOLD_OUT * investorsBy(addDays(today, -180), today)) + book.people.reduce((a, p) => (p.closed ? a + p.count : a), 0));
  return {
    raised: { value: raised, change: changeOf(raised, raisedBefore) },
    average: { value: average, change: changeOf(average, averageBefore) },
    total,
    totalChange: changeOf(total, totalBefore),
    active: total - inactive,
    inactive,
  };
}

// ── A day's money, split ─────────────────────────────────────────────────────

export const INVESTOR_TYPES = ["Private", "Venture capital", "Agents", "Family office"] as const;
export type InvestorType = (typeof INVESTOR_TYPES)[number];

/** Each type's usual share of a day's money: a private investor's ticket is small, a fund's large. */
const TYPE_WEIGHT: Record<InvestorType, number> = { Private: 0.4, "Venture capital": 0.25, Agents: 0.2, "Family office": 0.15 };

/** A part of a day that moves a little from day to day (at most a fifth either way). */
const sway = (what: string, day: DayKey) => 0.8 + 0.4 * unit(`investors:${what}:${day}`);

/** Each type's money over a range, whole dollars that add up to the money raised in it. */
function moneyByType(r: DayRange, today: DayKey, book: InvestorBook): number[] {
  const exact = INVESTOR_TYPES.map(() => 0);
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
    const money = dayValue("fundsReceived", d, today);
    if (money <= 0) continue;
    const w = INVESTOR_TYPES.map((t) => TYPE_WEIGHT[t] * sway(t, d));
    const sum = w.reduce((a, b) => a + b, 0);
    w.forEach((x, i) => (exact[i] += (money * x) / sum));
  }
  for (const m of book.moves) if (inRange(m.day, r) && m.day <= today) exact[INVESTOR_TYPES.indexOf(m.type)] += m.amount;
  return apportion(raisedIn(r, today, book), exact.map((x) => Math.max(0, x)));
}

/** `change` is null when nothing came before the period to compare it with. */
export type MoneyParts = { value: number; change: number | null; slices: Slice[] };

/** Investment Breakdown: the money invested in the period's days so far, by who invested it. */
export function investmentBreakdownOf(p: Period, today: DayKey, book: InvestorBook = SAMPLE_BOOK): MoneyParts {
  const { now, before } = comparedOf(p, today);
  const parts = moneyByType(now, today, book);
  const value = parts.reduce((a, b) => a + b, 0);
  return {
    value,
    change: comparableOf(p, today) ? changeOf(value, raisedIn(before, today, book)) : null,
    slices: slicesOf(INVESTOR_TYPES.map((t, i) => [t, parts[i]] as [string, number])),
  };
}

export type RoundsCard = {
  /** The round that raised the most in the period, or null when nothing was raised. */
  top: { name: string; value: number } | null;
  /** The rounds that raised money in the period: whole dollars that add up to all of it. */
  slices: Slice[];
  /** The other rounds and where they stand today. */
  others: { name: string; state: "open" | "closed" | "later"; to: DayKey | null }[];
};

/** Top Investment Round: the money of the period's days so far by the round it went to. */
export function roundsCardOf(p: Period, today: DayKey, book: InvestorBook = SAMPLE_BOOK): RoundsCard {
  const { now } = comparedOf(p, today);
  const raw = ROUNDS.map((r) => {
    if (!r.from) return 0;
    const days = overlap(now, r.from, r.to ?? today);
    return days ? raisedIn(days, today, book) : 0;
  });
  const parts = apportion(raisedIn(now, today, book), raw);
  const raised = ROUNDS.map((r, i) => ({ r, value: parts[i] })).filter((x) => x.value > 0);
  const top = raised.reduce<{ name: string; value: number } | null>((a, x) => (!a || x.value > a.value ? { name: x.r.name, value: x.value } : a), null);
  return {
    top,
    slices: slicesOf(raised.map((x) => [x.r.name, x.value] as [string, number])),
    others: ROUNDS.filter((_, i) => parts[i] === 0).map((r) => ({ name: r.name, state: roundStateOf(r, today), to: r.to })),
  };
}

export type ReferralCard = {
  /** Invested in the period's days so far by people who came through an invitation. */
  money: number;
  /** Null when nothing came before the period to compare it with. */
  change: number | null;
  /** Everyone who signed up through an invitation in those days. */
  referred: number;
  /** Of them, who invested. */
  invested: number;
  /** invested ÷ referred, in whole percent. */
  conversion: number;
};

/** Referral Stats: who came through an invitation in the period, who of them invested, and how much. A
 *  part of each day's new investors came so, with a part of its money (their tickets are a little smaller). */
export function referralCardOf(p: Period, today: DayKey): ReferralCard {
  const { now, before } = comparedOf(p, today);
  const of = (r: DayRange) => {
    let money = 0;
    let invested = 0;
    let referred = 0;
    for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
      const share = 0.24 * sway("referred", d);
      const people = dayValue("newInvestors", d, today) * share;
      invested += people;
      referred += people / (0.2 + 0.12 * unit(`investors:converted:${d}`));
      money += dayValue("fundsReceived", d, today) * share * 0.9;
    }
    return { money: Math.round(money), invested: Math.round(invested), referred: Math.round(referred) };
  };
  const a = of(now);
  const b = of(before);
  return { ...a, change: comparableOf(p, today) ? changeOf(a.money, b.money) : null, conversion: a.referred ? Math.round((a.invested / a.referred) * 100) : 0 };
}

// ── Shares and what they are worth ───────────────────────────────────────────

/** The shares investors held at the end of each day from launch to today, by round. */
type Ledger = { days: DayKey[]; shares: number[] };
const ledgers = new Map<DayKey, Ledger>();

function ledgerOf(today: DayKey): Ledger {
  const hit = ledgers.get(today);
  if (hit) return hit;
  const days: DayKey[] = [];
  const shares: number[] = [];
  let held = 0;
  for (let d = LAUNCH; d <= today; d = addDays(d, 1)) {
    const r = roundOn(d);
    if (r) held += dayValue("fundsReceived", d, today) / r.price;
    days.push(d);
    shares.push(held);
  }
  const ledger = { days, shares };
  ledgers.set(today, ledger);
  return ledger;
}

/** Every share investors held at the end of a day. */
export function investorSharesOn(day: DayKey, today: DayKey, book: InvestorBook = SAMPLE_BOOK): number {
  if (day < LAUNCH) return 0;
  const { days, shares } = ledgerOf(today);
  const end = day > today ? today : day;
  return (shares[days.indexOf(end)] ?? 0) + book.moves.reduce((a, m) => (m.day <= end ? a + m.shares : a), 0);
}

/** What every investor's shares were worth at the end of a day: their shares at the open round's price. */
export function valuationOn(day: DayKey, today: DayKey, book: InvestorBook = SAMPLE_BOOK): number {
  const end = day > today ? today : day;
  const r = roundOn(end);
  return r ? Math.round(investorSharesOn(end, today, book) * r.price) : 0;
}

export type ValuationLine = { points: Bucket[]; axis: Bucket[]; values: (number | null)[] };

/** Shares valuation over the period: the worth at the end of each day or week, ending at today. */
export function valuationLineOf(p: Period, today: DayKey, book: InvestorBook = SAMPLE_BOOK): ValuationLine {
  const points = pointsOf(p, today);
  return {
    points,
    axis: bucketsOf(p, today),
    values: points.map((b) => (b.range.from > today ? null : valuationOn(b.range.to, today, book))),
  };
}

/** A part of the company, in percent: shares out of the founders' and every investor's by a day. */
export const ownershipOf = (shares: number, today: DayKey, book: InvestorBook = SAMPLE_BOOK) => (shares / (FOUNDER_SHARES + investorSharesOn(today, today, book))) * 100;

/** "0.012%": three places, enough to tell two small stakes apart; "Under 0.001%" below them. */
export function ownershipWords(pct: number): string {
  if (pct <= 0) return "0%";
  if (pct < 0.001) return "Under 0.001%";
  return `${pct < 1 ? pct.toFixed(3) : pct.toFixed(2)}%`;
}

// ── Where they are ───────────────────────────────────────────────────────────

/** Where IDEEZA's investors are, as sample weights: the Figma's five first, in its order (USA, Australia,
 *  Bangladesh, India, Pakistan), then where a hardware start-up's investors come from. Codes are ISO
 *  3166 alpha-2, as the map's dots carry. */
export const INVESTOR_COUNTRIES: readonly (readonly [code: string, name: string, weight: number])[] = [
  ["US", "United States", 20],
  ["AU", "Australia", 12],
  ["BD", "Bangladesh", 10],
  ["IN", "India", 8],
  ["PK", "Pakistan", 5.6],
  ["GB", "United Kingdom", 4.8],
  ["CA", "Canada", 4.4],
  ["SG", "Singapore", 4],
  ["AE", "United Arab Emirates", 3.8],
  ["DE", "Germany", 3.5],
  ["JP", "Japan", 2.6],
  ["MY", "Malaysia", 2.4],
  ["SA", "Saudi Arabia", 2.2],
  ["NL", "Netherlands", 2],
  ["CH", "Switzerland", 1.8],
  ["IL", "Israel", 1.5],
  ["FR", "France", 1.4],
  ["SE", "Sweden", 1.2],
  ["KR", "South Korea", 1.1],
  ["QA", "Qatar", 1],
  ["NG", "Nigeria", 0.9],
  ["KE", "Kenya", 0.8],
  ["ZA", "South Africa", 0.8],
  ["BR", "Brazil", 0.7],
  ["IE", "Ireland", 0.7],
];

/** Every investor today by country: the same people Total Investor counts. */
export const investorDemographyOf = (today: DayKey, book: InvestorBook = SAMPLE_BOOK): Demography => byCountryOf(investorsBy(today, today, book), INVESTOR_COUNTRIES);

// ── Recent Join Investor ─────────────────────────────────────────────────────

/** A sample investor: who, where from, their type, the day they invested and the part of that day's money
 *  they put in (so no one invests more than came in that day). */
export type InvestorSeed = {
  id: string;
  name: string;
  country: string;
  type: InvestorType;
  on: DayKey;
  part: number;
  /** The day they sold their last share (Investor › Contact's Closed); they invested once, on `on`. */
  closedOn?: DayKey;
};

// Amir Shalev is the creator side's own investor (a judge of the Vibe Inventing hackathon); the others are
// sample people, from the map's countries.
export const INVESTOR_SEEDS: readonly InvestorSeed[] = [
  { id: "inv-amir-shalev", name: "Amir Shalev", country: "IL", type: "Venture capital", on: "2026-12-17", part: 0.42 },
  { id: "inv-hannah-moore", name: "Hannah Moore", country: "US", type: "Private", on: "2026-12-16", part: 0.12 },
  { id: "inv-rafiq-islam", name: "Rafiq Islam", country: "BD", type: "Agents", on: "2026-12-15", part: 0.07 },
  { id: "inv-chloe-nguyen", name: "Chloe Nguyen", country: "AU", type: "Family office", on: "2026-12-11", part: 0.3 },
  { id: "inv-arjun-mehta", name: "Arjun Mehta", country: "IN", type: "Private", on: "2026-12-08", part: 0.1 },
  { id: "inv-sofia-lindqvist", name: "Sofia Lindqvist", country: "SE", type: "Venture capital", on: "2026-12-03", part: 0.38 },
  { id: "inv-omar-farouk", name: "Omar Farouk", country: "AE", type: "Family office", on: "2026-11-27", part: 0.28 },
  { id: "inv-grace-okafor", name: "Grace Okafor", country: "NG", type: "Agents", on: "2026-11-20", part: 0.06 },
  { id: "inv-daniel-wright", name: "Daniel Wright", country: "GB", type: "Private", on: "2026-11-12", part: 0.11 },
  { id: "inv-yuki-tanabe", name: "Yuki Tanabe", country: "JP", type: "Venture capital", on: "2026-11-03", part: 0.4 },
  { id: "inv-ayesha-khan", name: "Ayesha Khan", country: "PK", type: "Private", on: "2026-10-22", part: 0.09 },
  { id: "inv-lucas-becker", name: "Lucas Becker", country: "DE", type: "Family office", on: "2026-10-09", part: 0.26 },
  { id: "inv-mei-lin-tan", name: "Mei Lin Tan", country: "SG", type: "Venture capital", on: "2026-09-18", part: 0.36 },
  { id: "inv-ethan-clarke", name: "Ethan Clarke", country: "CA", type: "Agents", on: "2026-08-27", part: 0.06 },
  { id: "inv-nadia-rahman", name: "Nadia Rahman", country: "BD", type: "Private", on: "2026-07-14", part: 0.1 },
  { id: "inv-olivia-harris", name: "Olivia Harris", country: "AU", type: "Private", on: "2026-05-30", part: 0.12 },
  { id: "inv-faisal-alsaud", name: "Faisal Al-Rashid", country: "SA", type: "Family office", on: "2026-03-16", part: 0.3 },
  { id: "inv-priyanka-rao", name: "Priyanka Rao", country: "IN", type: "Agents", on: "2026-01-20", part: 0.07 },
  { id: "inv-james-carter", name: "James Carter", country: "US", type: "Venture capital", on: "2025-11-10", part: 0.4 },
  { id: "inv-tanvir-hossain", name: "Tanvir Hossain", country: "BD", type: "Private", on: "2025-09-02", part: 0.12, closedOn: "2026-10-14" },
  { id: "inv-emma-de-vries", name: "Emma de Vries", country: "NL", type: "Family office", on: "2025-06-24", part: 0.3 },
  { id: "inv-noah-kim", name: "Noah Kim", country: "KR", type: "Private", on: "2025-04-15", part: 0.1, closedOn: "2026-06-30" },
  { id: "inv-lily-chen", name: "Lily Chen", country: "US", type: "Venture capital", on: "2025-02-18", part: 0.4 },
];

export const INVESTOR_TONES = ["var(--color-bg-brand)", "var(--color-teal-600)", "var(--color-blue-500)", "var(--color-orange-600)"] as const;

export type RecentInvestor = {
  id: string;
  name: string;
  initials: string;
  /** The avatar colour, a DS token. */
  color: string;
  type: InvestorType;
  country: string;
  round: string;
  joinedOn: DayKey;
  /** Dollars, whole fifties. */
  invested: number;
  shares: number;
  /** In percent of every share issued by today; 0 once they sold every share. */
  ownership: number;
  /** Active: they hold their shares. Closed: they sold every share (on `closedOn`). */
  status: "Active" | "Closed";
  closedOn: DayKey | null;
};

export const investorInitialsOf = (name: string) =>
  name
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** What a sample investor put in on their day: a part of that day's money in whole fifties, at the open
 *  round's price a share (Investor › Contact splits it between their holders). */
export function seedInvestmentOf(s: InvestorSeed, today: DayKey): { round: Round | null; invested: number; shares: number } {
  const round = roundOn(s.on);
  const invested = Math.max(50, Math.floor((dayValue("fundsReceived", s.on, today) * s.part) / 50) * 50);
  return { round, invested, shares: round ? Math.round(invested / round.price) : 0 };
}

/** A sample investor's avatar colour: theirs on every page. */
export const seedColorOf = (id: string) => INVESTOR_TONES[Math.max(0, INVESTOR_SEEDS.findIndex((s) => s.id === id)) % INVESTOR_TONES.length];

/** The sample investors who had joined by today, newest first. */
export function sampleInvestorsOf(today: DayKey): RecentInvestor[] {
  return INVESTOR_SEEDS.filter((s) => s.on <= today)
    .map((s) => {
      const { round, invested, shares } = seedInvestmentOf(s, today);
      const closed = !!s.closedOn && s.closedOn <= today;
      return {
        id: s.id,
        name: s.name,
        initials: investorInitialsOf(s.name),
        color: seedColorOf(s.id),
        type: s.type,
        country: s.country,
        round: round?.name ?? "",
        joinedOn: s.on,
        invested,
        shares,
        ownership: closed ? 0 : ownershipOf(shares, today),
        status: closed ? ("Closed" as const) : ("Active" as const),
        closedOn: closed ? (s.closedOn ?? null) : null,
      };
    })
    .sort((a, b) => (a.joinedOn < b.joinedOn ? 1 : a.joinedOn > b.joinedOn ? -1 : a.name.localeCompare(b.name)));
}

export type RecentSort = "newest" | "ownership";
export const RECENT_SORTS: { id: RecentSort; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "ownership", label: "Largest ownership" },
];

/** Recent Join Investor: the investors on Investor › Contact who joined in the period's days so far, newest first or the
 *  largest part first, up to six (the Figma's rows). */
export function recentInvestorsOf(p: Period, today: DayKey, sort: RecentSort = "newest", count = 6, book: InvestorBook = SAMPLE_BOOK): RecentInvestor[] {
  const { now } = comparedOf(p, today);
  const rows = (book.rows ?? sampleInvestorsOf(today)).filter((r) => r.joinedOn >= now.from && r.joinedOn <= now.to);
  if (sort === "ownership") rows.sort((a, b) => b.ownership - a.ownership || a.name.localeCompare(b.name));
  return rows.slice(0, count);
}
