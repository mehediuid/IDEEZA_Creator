// The marketplace's one ledger: every NFT listed and every NFT sold on IDEEZA, by day.
//
// Prototype only. Every page that counts a listing, a sale or the 2.5% fee reads it: NFT Marketplace ›
// Marketplace and Purchase History (nft-market.ts), Finance › Income Sources and everything Finance adds up
// from it (income.ts), Users Cashflow's Users' sales, and the Dashboard's NFTs sold and Total NFT asset.
//
// Two kinds of listing are in it:
//   • The ones of Users › Projects & Products (projects.ts): their own rows, prices, buyers and times.
//   • The platform's other creators' listings, made up day by day from launch: a project with a name of its
//     own (never one of the sample projects'), put on sale as a Main NFT and / or Physical and Virtual NFTs
//     for Personal and Business use, each with a price, a number of copies (or none set), its network and
//     its collection. Only its creator sells it, only after it was listed, and never more copies than it has.
// A day sells about as much as the platform does (`marketTarget` in dashboard-data.ts); what a day couldn't
// place is carried to the next. The days are walked forward from launch, so a past day never changes as
// today moves. Generated prices are whole multiples of 0.008 ETH, so the dollars, and IDEEZA's 2.5% of them,
// are whole cents.
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, dayKey, type DayKey, type DayRange } from "../blog/date-range";
import { DEMO_USD_RATES } from "../account/payout";
import { toMicros } from "../wallet/money";
import type { Coin } from "../wallet/types";
import { dayValue, LAUNCH, peopleBy } from "./dashboard-data";
import { mix } from "./income";
import { EMPTY_PROJECTS, projectsOf, type AdminPerson, type NftKind } from "./projects";

export type LedgerListing = {
  /** The listing's id on NFT Marketplace: "p7:physical:Business use:project", "m2104:main:main:project". */
  id: string;
  nftId: number;
  projectId: string;
  projectTitle: string;
  productId: string | null;
  title: string;
  use: string | null;
  kind: NftKind;
  products: number;
  quantity: number | null;
  /** "0.24", and its coin. */
  price: string;
  token: Coin;
  /** One NFT, in cents (the creator side's demo rate). */
  cents: number;
  /** The creator's number (income.ts personOf; below zero = someone the samples name, namedPersonOf). */
  creator: number;
  day: DayKey;
  listedAt: number;
  sold: number;
  /** The Main NFT was minted when it was listed (else it is minted when first bought). */
  minted: boolean;
  /** Users › Projects & Products has a page for it. */
  real: boolean;
  networkId: string;
  /** The collection it mints into (chains.ts); null on Mumbai, before IDEEZA's collections. */
  collectionId: string | null;
};

export type LedgerSale = { id: string; listing: LedgerListing; buyer: number; day: DayKey; at: number };
export type Ledger = {
  listings: LedgerListing[];
  /** Oldest first. */
  sales: LedgerSale[];
  salesOn: Map<DayKey, LedgerSale[]>;
  listedOn: Map<DayKey, number>;
};

/** A listing's price in cents, at the rate every payout uses. */
export const centsOf = (price: string, token: Coin) => Math.round((Number(toMicros(price) ?? BigInt(0)) / 1e6) * Number(DEMO_USD_RATES[token]) * 100);

// ── People the samples name ──────────────────────────────────────────────────

let NAMED: { people: AdminPerson[]; numbers: Map<string, number> } | null = null;
function named() {
  if (NAMED) return NAMED;
  const people: AdminPerson[] = [];
  const numbers = new Map<string, number>();
  const add = (p: AdminPerson) => {
    if (numbers.has(p.id)) return;
    people.push(p);
    numbers.set(p.id, -people.length);
  };
  for (const p of [...projectsOf(EMPTY_PROJECTS, "9999-12-31")].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!p.offers.length) continue;
    add(p.creator);
    for (const s of [...p.sales].sort((a, b) => a.at - b.at)) if (s.buyerNo === null) add(s.buyer);
  }
  return (NAMED = { people, numbers });
}
/** The creator or demo buyer behind a number below zero. */
export const namedPersonOf = (n: number): AdminPerson | null => (n < 0 ? (named().people[-n - 1] ?? null) : null);

// ── The other creators' listings ─────────────────────────────────────────────

const STYLE = [
  "Pocket", "Solar", "Folding", "Modular", "Quiet", "Tabletop", "Magnetic", "Waterproof", "Low-power", "Clip-on", "Wall-mounted", "Rugged",
  "Open", "Tiny", "Stackable", "Backlit", "Hand-crank", "Long-range", "Two-axis", "Rail-mounted", "Battery", "Classroom", "Trail", "Workshop",
  "Rooftop", "Bedside", "Kitchen", "Garage", "Marine", "Desk", "Travel", "Wireless", "Sleeve", "Garden", "Studio", "Night",
  "Twin", "Slim", "Field", "Compact", "Portable", "Smart", "Retro", "Silent", "Outdoor", "Mini", "Precision", "Rechargeable",
] as const;
const THING = [
  "CO2 monitor", "tide clock", "bird feeder camera", "soldering fan", "rain gauge", "MIDI controller", "bike computer", "label printer",
  "noise meter", "leak detector", "torque driver", "camera slider", "pet door", "heat sealer", "keypad lock", "radio receiver",
  "light meter", "stirring plate", "thermal logger", "wind vane", "window opener", "parcel sensor", "drum trigger", "spectrometer",
  "coffee scale", "seed sorter", "fermentation controller", "stage light", "star tracker", "voltage tester", "beehive scale", "door chime",
  "filament dryer", "reaction timer", "pill dispenser", "chess clock", "power strip", "headphone amplifier", "metronome", "air pump",
  "water tester", "ultrasonic ruler", "timelapse rig", "code lock", "aquarium light", "vibration sensor", "signal lamp", "shutter remote",
  "hygrometer", "cable tester", "map display", "footswitch", "blind motor", "distance alarm", "flash trigger", "battery analyser",
  "tool charger", "mail alert", "incubator", "level gauge", "ring light", "scoreboard", "speed gate", "word clock",
] as const;
const PIECE = ["sensor unit", "base station", "remote", "charging dock", "display", "controller"] as const;
const NAMES = STYLE.length * THING.length;

/** The n-th other project's name: every pair once before any comes back (as a Mk II). */
export function projectNameOf(n: number): string {
  const i = (n * 1597 + 311) % NAMES;
  const round = Math.floor(n / NAMES);
  const roman = ["", " Mk II", " Mk III", " Mk IV"][round] ?? ` Mk ${round + 1}`;
  return `${STYLE[i % STYLE.length]} ${THING[Math.floor(i / STYLE.length)]}${roman}`;
}

/** 0.008 ETH: $30, of which 2.5% is 75 cents. */
const STEP = 8;
const USES = ["Personal use", "Business use"] as const;
const COPIES = [10, 20, 25, 30, 50, 100] as const;
const ethOf = (milli: number) => String(milli / 1000);
const DAY_MS = 86_400_000;
/** The day the creators moved from Mumbai to Base Sepolia (chains.ts). */
const BASE_FROM: DayKey = "2025-06-02";
const COLLECTIONS_FROM: DayKey = "2025-06-03";
/** Where the other listings' NFT ids begin (the samples' are below it). */
const FIRST_ID = 2001;

/** What a day's other listings are worth being made for: about one project for this many dollars sold. */
const DOLLARS_A_PROJECT = 4600;

const USE_OF = (name: string) => (name.includes("·") ? name.split("·")[1]!.trim() : null);
const CREATORS_COLLECTION: Record<string, string> = { "IDEEZA Creators": "ideeza-creators", "My IDEEZA Collection": "my-ideeza-collection" };

/** The rows of Users › Projects & Products and their sales. */
function realOnes(today: DayKey): { listings: LedgerListing[]; sales: LedgerSale[] } {
  const listings: LedgerListing[] = [];
  const sales: LedgerSale[] = [];
  let number = 1001;
  // Numbered in one fixed order, so an NFT ID stays the same on every day.
  const all = [...projectsOf(EMPTY_PROJECTS, "9999-12-31")].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  for (const p of all) {
    for (const o of p.offers) {
      const nftId = o.kind === "main" && p.chain?.tokenId ? p.chain.tokenId : number;
      number += 1;
      if (dayKey(o.listedAt) > today) continue;
      const use = o.kind === "main" ? null : USE_OF(o.name);
      const [price, coin] = o.price.trim().split(/\s+/);
      const token = (coin ?? "ETH") as Coin;
      const own = p.sales
        .filter((s) => s.kind === o.kind && s.name === o.name && s.productId === o.productId && dayKey(s.at) <= today)
        .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
      const listing: LedgerListing = {
        id: `${p.id}:${o.kind}:${use ?? "main"}:${o.productId ?? "project"}`,
        nftId,
        projectId: p.id,
        projectTitle: p.title,
        productId: o.productId,
        title: (o.productId && p.products.find((x) => x.id === o.productId)?.name) || p.title,
        use,
        kind: o.kind,
        products: o.productId ? 1 : p.products.length,
        quantity: o.of,
        price: price ?? "0",
        token,
        cents: centsOf(price ?? "0", token),
        creator: named().numbers.get(p.creator.id)!,
        day: dayKey(o.listedAt),
        listedAt: o.listedAt,
        sold: own.length,
        minted: p.mint === "minted",
        real: true,
        networkId: "base-sepolia",
        collectionId: (p.chain && CREATORS_COLLECTION[p.chain.collection]) ?? null,
      };
      listings.push(listing);
      own.forEach((s, i) => sales.push({ id: `TX-${nftId}-${i + 1}`, listing, buyer: s.buyerNo ?? named().numbers.get(s.buyer.id)!, day: dayKey(s.at), at: s.at }));
    }
  }
  return { listings, sales };
}

/** A moment of a day from a seed. On the calendar's today it falls in the part of the day gone by, so
 *  nothing is later than now (income.ts atOf). */
function momentIn(d: DayKey, u: number, now: number): number {
  const start = dateOf(d).getTime();
  const span = now >= start && now < start + DAY_MS ? Math.max(120_000, now - start) : DAY_MS;
  return start + Math.floor(u * (span - 60_000));
}

function projectBornOn(d: DayKey, t: number, i: number, n: number, today: DayKey, now: number, users: number, nextId: () => number): LedgerListing[] {
  const seed = t * 16 + i;
  const title = projectNameOf(n);
  const creator = Math.floor(mix(seed, 1, 701) * users);
  const products = 1 + Math.floor(mix(seed, 2, 701) ** 2 * 4);
  const listedAt = momentIn(d, 0.3 + mix(seed, 3, 701) * 0.12, now);
  const networkId = d < BASE_FROM ? "mumbai" : "base-sepolia";
  const collectionId = d < COLLECTIONS_FROM ? null : "ideeza-creators";
  const projectId = `m${n}`;
  const out: LedgerListing[] = [];
  const add = (kind: NftKind, use: string | null, milli: number, quantity: number | null, piece: number | null) => {
    const price = ethOf(milli);
    out.push({
      id: `${projectId}:${kind}:${use ?? "main"}:${piece === null ? "project" : `p${piece}`}`,
      nftId: nextId(),
      projectId,
      projectTitle: title,
      productId: piece === null ? null : `p${piece}`,
      title: piece === null ? title : `${title} ${PIECE[piece % PIECE.length]}`,
      use,
      kind,
      products: piece === null ? products : 1,
      quantity,
      price,
      token: "ETH",
      cents: centsOf(price, "ETH"),
      creator,
      day: d,
      listedAt,
      sold: 0,
      minted: kind === "main" && mix(seed, 4, 701) < 0.3,
      real: false,
      networkId,
      collectionId,
    });
  };
  const step = (low: number, spread: number, salt: number) => STEP * (low + Math.floor(mix(seed, salt, 702) * spread));
  if (mix(seed, 5, 701) < 0.5) add("main", null, step(30, 60, 1), 1, null);
  const copies = (salt: number) => COPIES[Math.floor(mix(seed, salt, 703) * COPIES.length)]!;
  const piece = products > 1 && mix(seed, 6, 701) < 0.3 ? Math.floor(mix(seed, 7, 701) * products) : null;
  const physical = step(6, 14, 2);
  const virtual = step(3, 9, 3);
  const both = mix(seed, 8, 701);
  if (both < 0.8) add("physical", USES[0], physical, copies(1), piece);
  if (both < 0.45) add("physical", USES[1], physical + step(2, 10, 4), copies(2), piece);
  if (both > 0.35) add("virtual", USES[0], virtual, mix(seed, 9, 701) < 0.4 ? null : copies(3) * 2, piece);
  if (both > 0.7) add("virtual", USES[1], virtual + step(1, 6, 5), mix(seed, 10, 701) < 0.4 ? null : copies(4) * 2, piece);
  return out;
}

const LEDGERS = new Map<DayKey, Ledger>();
/** Every listing and sale up to the end of `today`. `now` only places today's own times. */
export function ledgerOf(today: DayKey, now = Date.now()): Ledger {
  const hit = LEDGERS.get(today);
  if (hit) return hit;
  const real = realOnes(today);
  const listings = [...real.listings];
  const salesOn = new Map<DayKey, LedgerSale[]>();
  for (const s of real.sales) salesOn.set(s.day, [...(salesOn.get(s.day) ?? []), s]);
  const listedOn = new Map<DayKey, number>();
  for (const l of real.listings) listedOn.set(l.day, (listedOn.get(l.day) ?? 0) + 1);

  // The other creators' listings with something left to sell, oldest first.
  const open: LedgerListing[] = [];
  let id = FIRST_ID;
  const nextId = () => id++;
  let made = 0;
  let carry = 0;
  let t = 0;
  for (let d = LAUNCH; d <= today; d = addDays(d, 1), t++) {
    const users = peopleBy("user", d, today);
    const target = dayValue("marketTarget", d, today);
    const count = t === 0 ? 14 : Math.floor(target / DOLLARS_A_PROJECT + mix(t, 1, 704));
    for (let i = 0; i < count; i++) {
      const born = projectBornOn(d, t, i, made++, today, now, users, nextId);
      listings.push(...born);
      open.push(...born);
      if (born.length) listedOn.set(d, (listedOn.get(d) ?? 0) + born.length);
    }
    const day = salesOn.get(d) ?? [];
    let left = Math.round(target * 100) + carry - day.reduce((n, s) => n + s.listing.cents, 0);
    for (let j = 0; left > 0 && open.length; j++) {
      // Newer listings sell more often; one dearer than what the day has left is passed over.
      let at = -1;
      for (let k = 0; k < 12; k++) {
        const x = Math.min(open.length - 1, Math.floor((1 - mix(t, j, 705, k) ** 2) * open.length));
        if (open[x]!.cents <= left) {
          at = x;
          break;
        }
      }
      if (at < 0) break;
      const l = open[at]!;
      l.sold += 1;
      let buyer = Math.floor(mix(t, j, 706) * users);
      if (buyer === l.creator) buyer = (buyer + 1) % users;
      // After it was listed, also on its first day.
      const u = l.day === d ? 0.45 + mix(t, j, 707) * 0.55 : mix(t, j, 707);
      day.push({ id: `TX-${l.nftId}-${l.sold}`, listing: l, buyer, day: d, at: momentIn(d, u, now) });
      left -= l.cents;
      if (l.quantity !== null && l.sold >= l.quantity) open.splice(at, 1);
    }
    carry = left;
    if (day.length) salesOn.set(d, day.sort((a, b) => a.at - b.at));
  }
  const sales = [...salesOn.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).flatMap(([, s]) => s);
  const ledger = { listings, sales, salesOn, listedOn };
  if (LEDGERS.size > 8) LEDGERS.clear();
  LEDGERS.set(today, ledger);
  return ledger;
}

// ── The day's figures ────────────────────────────────────────────────────────

function sumDays(r: DayRange, today: DayKey, of: (l: Ledger, d: DayKey) => number): number {
  const l = ledgerOf(today);
  const to = r.to < today ? r.to : today;
  let n = 0;
  for (let d = r.from < LAUNCH ? LAUNCH : r.from; d <= to; d = addDays(d, 1)) n += of(l, d);
  return n;
}
/** NFTs sold in a range. */
export const nftsSoldIn = (r: DayRange, today: DayKey) => sumDays(r, today, (l, d) => l.salesOn.get(d)?.length ?? 0);
/** NFTs put on the Marketplace in a range. */
export const nftsListedIn = (r: DayRange, today: DayKey) => sumDays(r, today, (l, d) => l.listedOn.get(d) ?? 0);
/** What users sold on the marketplace in a range, in dollars and cents. */
export const salesDollarsIn = (r: DayRange, today: DayKey) =>
  sumDays(r, today, (l, d) => (l.salesOn.get(d) ?? []).reduce((n, s) => n + s.listing.cents, 0)) / 100;
