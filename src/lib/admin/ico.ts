// Tokens › ICO and ICO Refer: IDEEZA's IDZ sales (Figma Super Admin V2 › ICO 102:20815, ICO campaign
// 12851:81169, ICO Refer 2417:35484).
//
// Prototype only. Each ICO campaign is a sale contract on one network that sells that network's IDZ coin
// in phases (each phase a payment coin and a price, a lower one for whitelisted wallets). The samples:
//  - IDZ Seed Sale on Mumbai (Jan to Jun 2025), IDZ Community Sale on Base Sepolia (Jun 2025 to May 2026),
//    both over; Sale For Promotion on Base Sepolia, the creator side's presale (Round 1 at the one IDZ
//    price, ending when it ends); Amoy Pilot Sale, paused since 5 Dec 2026.
//  - What was bought each day is the Dashboard's "$IDZ Token Dynamics" Purchased (`idzPurchased`), shared
//    out among the campaigns selling that day; what IDEEZA put into the contracts is its Deployed
//    (`idzDeployed`). So both pages show one set of numbers.
//  - Buyers are sample people (`personOf`), some invited by another buyer's referral link (5 % of what the
//    friend buys, in points, 1 point = 1 IDZ, approved by IDEEZA once the lock-up ends).
// The admin's own changes (a campaign made or edited, paused, closed, deleted; phases; whitelist wallets;
// deposits and withdrawals; referral approvals) are kept in this browser (`IcoStore`).
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { PRESALE } from "../wallet/presale";
import { demoAddress, makerId } from "../wallet/demo-wallet";
import { dayValue, LAUNCH } from "./dashboard-data";
import { mix, personOf } from "./income";
import { addressOf, allocationOf, coinIdOfNetwork, DAY_MS, IDEEZA_TREASURY, IDZ_PRICE, momentOn, fieldsOf, txOf } from "./tokens";

// ── Campaigns and phases ──────────────────────────────────────────────────────

export type IcoPhase = {
  id: string;
  name: string;
  /** Preferred Currency: the payment coin's symbol on the campaign's network (USDT, USDC, WETH). */
  currency: string;
  /** Dollars per IDZ (General Price) and for a whitelisted wallet (Whitelist Price). */
  generalPrice: number;
  whitelistPrice: number;
  active: boolean;
  /** The sample's first day of selling in this phase (an added phase sells from when it is made active). */
  from: DayKey | null;
  createdAt: number;
};

export type IcoCampaign = {
  id: string;
  name: string;
  networkId: string;
  /** The ICO token: the network's IDZ coin ($IDZ Token). */
  coinId: string;
  contract: string;
  /** Max token sale. */
  maxSale: number;
  startAt: number;
  /** Expire Time: the sale stops here. */
  endAt: number;
  /** Lockup Ended: buyers claim their IDZ from here. */
  lockupAt: number;
  purchaseEnabled: boolean;
  pausedAt: number | null;
  /** Close Contract: the sale stopped for good before its end. */
  closedAt: number | null;
  phases: IcoPhase[];
  /** Referral reward, in percent of what a referred friend buys. */
  referPct: number;
  createdAt: number;
  sample: boolean;
};

const phase = (id: string, name: string, currency: string, general: number, whitelist: number, from: DayKey, active = false): IcoPhase => ({
  id,
  name,
  currency,
  generalPrice: general,
  whitelistPrice: whitelist,
  active,
  from,
  createdAt: momentOn(from, 9),
});

/** The whitelist price: 10 % off, rounded down to the micro-dollar (the creator side's rule). */
const off10 = (p: number) => Math.floor(p * 0.9 * 1e6) / 1e6;

export const SAMPLE_ICO: readonly IcoCampaign[] = [
  {
    id: "ico-seed",
    name: "IDZ Seed Sale",
    networkId: "mumbai",
    coinId: coinIdOfNetwork("mumbai"),
    contract: addressOf("ico:ico-seed"),
    maxSale: 0,
    startAt: momentOn("2025-01-01", 10),
    endAt: momentOn("2025-06-01", 23, 59),
    lockupAt: momentOn("2025-07-31", 23, 59),
    purchaseEnabled: true,
    pausedAt: null,
    closedAt: null,
    phases: [
      phase("seed-1", "Seed Phase 1", "USDT", 0.012, off10(0.012), "2025-01-01"),
      phase("seed-2", "Seed Phase 2", "USDT", 0.015, off10(0.015), "2025-04-01"),
    ],
    referPct: 5,
    createdAt: momentOn("2024-12-30", 9),
    sample: true,
  },
  {
    id: "ico-community",
    name: "IDZ Community Sale",
    networkId: "base-sepolia",
    coinId: coinIdOfNetwork("base-sepolia"),
    contract: addressOf("ico:ico-community"),
    maxSale: 0,
    startAt: momentOn("2025-06-02", 10),
    endAt: momentOn("2026-05-31", 23, 59),
    lockupAt: momentOn("2026-07-31", 23, 59),
    purchaseEnabled: true,
    pausedAt: null,
    closedAt: null,
    phases: [
      phase("community-1", "Community Phase 1", "USDT", 0.018, off10(0.018), "2025-06-02"),
      phase("community-2", "Community Phase 2", "USDC", 0.02, off10(0.02), "2026-01-01"),
    ],
    referPct: 5,
    createdAt: momentOn("2025-06-02", 9),
    sample: true,
  },
  {
    id: "ico-promotion",
    name: "Sale For Promotion",
    networkId: "base-sepolia",
    coinId: coinIdOfNetwork("base-sepolia"),
    contract: addressOf("ico:ico-promotion"),
    maxSale: 0,
    startAt: momentOn("2026-06-01", 10),
    endAt: PRESALE.endsAt,
    lockupAt: momentOn("2027-01-31", 23, 59),
    purchaseEnabled: true,
    pausedAt: null,
    closedAt: null,
    phases: [
      phase("promotion-1", PRESALE.round, "USDT", IDZ_PRICE, off10(IDZ_PRICE), "2026-06-01", true),
      { ...phase("promotion-2", "Round 2", "USDT", Number(PRESALE.nextPrice), off10(Number(PRESALE.nextPrice)), "2026-06-01"), from: null },
    ],
    referPct: 5,
    createdAt: momentOn("2026-06-01", 9),
    sample: true,
  },
  {
    id: "ico-amoy",
    name: "Amoy Pilot Sale",
    networkId: "amoy",
    coinId: coinIdOfNetwork("amoy"),
    contract: addressOf("ico:ico-amoy"),
    maxSale: 0,
    startAt: momentOn("2026-10-01", 10),
    endAt: momentOn("2027-03-31", 23, 59),
    lockupAt: momentOn("2027-04-30", 23, 59),
    purchaseEnabled: true,
    pausedAt: momentOn("2026-12-05", 15, 20),
    closedAt: null,
    phases: [phase("amoy-1", "Pilot Phase 1", "USDT", IDZ_PRICE, off10(IDZ_PRICE), "2026-10-01", true)],
    referPct: 5,
    createdAt: momentOn("2026-10-01", 9),
    sample: true,
  },
];
/** Each sample's Max token sale, set when it was made (above everything it sells by its end). */
const SAMPLE_MAX: Record<string, number> = { "ico-seed": 750_000, "ico-community": 2_500_000, "ico-promotion": 2_000_000, "ico-amoy": 600_000 };

export const ICO_ALLOCATION = allocationOf("ico");

// ── The admin's record ─────────────────────────────────────────────────────────

export type TokenMove = { id: string; campaignId: string; amount: number; wallet: string; tx: string; at: number };
export type PaymentWithdrawal = { id: string; campaignId: string; phaseId: string; amount: number; wallet: string; tx: string; at: number };
export type ReferDecision = "approved" | "rejected";

export type IcoStore = {
  v: 1;
  /** Campaigns made or edited here (a sample's edits keep its id). */
  saved: Record<string, IcoCampaign>;
  deleted: string[];
  /** Wallets added to (or removed from) a campaign's whitelist. */
  whitelistAdded: Record<string, string[]>;
  whitelistRemoved: Record<string, string[]>;
  deposits: TokenMove[];
  /** Deposited tokens withdrawn back to IDEEZA's wallet. */
  tokenWithdrawals: TokenMove[];
  paymentWithdrawals: PaymentWithdrawal[];
  /** A referrer's reward in a campaign, approved or rejected: key `${campaignId}:${personId}`. */
  refer: Record<string, { decision: ReferDecision; at: number }>;
  /** ICO Refer rows taken off the list. */
  referDeleted: number[];
};
export const ICO_KEY = "ideeza:admin:tokens:ico";
export const EMPTY_ICO: IcoStore = { v: 1, saved: {}, deleted: [], whitelistAdded: {}, whitelistRemoved: {}, deposits: [], tokenWithdrawals: [], paymentWithdrawals: [], refer: {}, referDeleted: [] };

const isStr = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isDict = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const strList = (x: unknown) => (Array.isArray(x) ? x.filter(isStr) : []);
const listsOf = (x: unknown): Record<string, string[]> => (isDict(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, strList(v)])) : {});

function phaseIn(x: unknown): IcoPhase | null {
  if (!isDict(x)) return null;
  const ok = isStr(x.id) && isStr(x.name) && isStr(x.currency) && isNum(x.generalPrice) && isNum(x.whitelistPrice) && typeof x.active === "boolean" && (x.from === null || isStr(x.from)) && isNum(x.createdAt);
  return ok ? (x as IcoPhase) : null;
}
function campaignIn(x: unknown): IcoCampaign | null {
  if (!isDict(x)) return null;
  const ok =
    isStr(x.id) && isStr(x.name) && isStr(x.networkId) && isStr(x.coinId) && isStr(x.contract) && isNum(x.maxSale) && isNum(x.startAt) && isNum(x.endAt) &&
    isNum(x.lockupAt) && typeof x.purchaseEnabled === "boolean" && (x.pausedAt === null || isNum(x.pausedAt)) && (x.closedAt === null || isNum(x.closedAt)) &&
    Array.isArray(x.phases) && isNum(x.referPct) && isNum(x.createdAt);
  if (!ok) return null;
  return { ...(x as IcoCampaign), phases: (x.phases as unknown[]).map(phaseIn).filter((p): p is IcoPhase => !!p), sample: x.sample === true };
}
function moveIn(x: unknown): TokenMove | null {
  return isDict(x) && isStr(x.id) && isStr(x.campaignId) && isNum(x.amount) && x.amount > 0 && isStr(x.wallet) && isStr(x.tx) && isNum(x.at) ? (x as TokenMove) : null;
}
function payIn(x: unknown): PaymentWithdrawal | null {
  return isDict(x) && isStr(x.phaseId) && moveIn(x) ? (x as PaymentWithdrawal) : null;
}

export function icoStoreOf(raw: unknown): IcoStore {
  if (!isDict(raw) || raw.v !== 1) return EMPTY_ICO;
  const saved: Record<string, IcoCampaign> = {};
  if (isDict(raw.saved)) for (const [k, v] of Object.entries(raw.saved)) {
    const c = campaignIn(v);
    if (c && c.id === k) saved[k] = c;
  }
  const refer: IcoStore["refer"] = {};
  if (isDict(raw.refer)) for (const [k, v] of Object.entries(raw.refer)) {
    if (isDict(v) && (v.decision === "approved" || v.decision === "rejected") && isNum(v.at)) refer[k] = { decision: v.decision, at: v.at };
  }
  return {
    v: 1,
    saved,
    deleted: strList(raw.deleted),
    whitelistAdded: listsOf(raw.whitelistAdded),
    whitelistRemoved: listsOf(raw.whitelistRemoved),
    deposits: Array.isArray(raw.deposits) ? raw.deposits.map(moveIn).filter((m): m is TokenMove => !!m) : [],
    tokenWithdrawals: Array.isArray(raw.tokenWithdrawals) ? raw.tokenWithdrawals.map(moveIn).filter((m): m is TokenMove => !!m) : [],
    paymentWithdrawals: Array.isArray(raw.paymentWithdrawals) ? raw.paymentWithdrawals.map(payIn).filter((m): m is PaymentWithdrawal => !!m) : [],
    refer,
    referDeleted: Array.isArray(raw.referDeleted) ? raw.referDeleted.filter(isNum) : [],
  };
}

const sampleWithMax = (c: IcoCampaign): IcoCampaign => ({ ...c, maxSale: SAMPLE_MAX[c.id] ?? c.maxSale });

/** Every campaign, newest first. */
export function icoCampaignsOf(s: IcoStore): IcoCampaign[] {
  const gone = new Set(s.deleted);
  const samples = SAMPLE_ICO.filter((c) => !gone.has(c.id)).map((c) => s.saved[c.id] ?? sampleWithMax(c));
  const added = Object.values(s.saved).filter((c) => !SAMPLE_ICO.some((x) => x.id === c.id) && !gone.has(c.id));
  return [...samples, ...added].sort((a, b) => b.createdAt - a.createdAt);
}
export const icoById = (s: IcoStore, id: string) => icoCampaignsOf(s).find((c) => c.id === id) ?? null;

export type IcoStatus = "ongoing" | "expired";
/** Ongoing until it ends or is closed; Expired after. (A paused one stays Ongoing, with the pause mark.) */
export function icoStatusOf(c: IcoCampaign, now: number): IcoStatus {
  if (c.closedAt !== null && c.closedAt <= now) return "expired";
  return now < c.endAt ? "ongoing" : "expired";
}
export const ICO_STATUS_WORD: Record<IcoStatus, string> = { ongoing: "Ongoing", expired: "Expired" };
export const isPaused = (c: IcoCampaign, now: number) => c.pausedAt !== null && c.pausedAt <= now && icoStatusOf(c, now) === "ongoing";
/** When the sale stops: its end, or the day it was closed. */
export const saleEndOf = (c: IcoCampaign) => (c.closedAt !== null ? Math.min(c.closedAt, c.endAt) : c.endAt);

// ── Who bought what (the samples) ──────────────────────────────────────────────

export type IcoBuy = {
  id: string;
  campaignId: string;
  phaseId: string;
  /** The buyer: a sample person's number. */
  buyer: number;
  /** Who invited them, if anyone. */
  referrer: number | null;
  idz: number;
  /** Dollars per IDZ they paid (the phase's general or whitelist price). */
  price: number;
  whitelisted: boolean;
  /** What they paid, in the phase's coin (1 coin = 1 dollar for USDT and USDC). */
  paid: number;
  tx: string;
  at: number;
};

const BUYERS = 900;
const BUYER_FROM = 70_000;
/** The buyers who share links: a buyer from this first group may have invited others. */
const REFERRERS = 70;

/** A sample buyer's wallet. */
export const walletOfPerson = (id: number) => addressOf(`person:${id}`);
/** Whitelisted sample buyers in a campaign (about 1 in 8). */
const sampleWhitelisted = (campaignId: string, buyer: number) => mix(buyer, campaignId.length, 91) < 0.125;

/** The day's split: which sample campaigns sold that day, and their share of it. */
function sellersOn(day: DayKey): [IcoCampaign, number][] {
  const at = momentOn(day, 12);
  const open = SAMPLE_ICO.filter((c) => at >= c.startAt && at < c.endAt && (c.pausedAt === null || at < c.pausedAt));
  if (open.length === 2) return [[open[0], open[0].id === "ico-promotion" ? 0.8 : 0.2], [open[1], open[1].id === "ico-promotion" ? 0.8 : 0.2]];
  return open.map((c) => [c, 1 / open.length]);
}
/** A day a sample campaign sold on (every day from launch to the promotion's end). */
export const isSaleDay = (day: DayKey) => sellersOn(day).length > 0;
const phaseOn = (c: IcoCampaign, day: DayKey): IcoPhase => {
  let p = c.phases[0];
  for (const x of c.phases) if (x.from && x.from <= day) p = x;
  return p;
};

let buysCache: { today: DayKey; buys: IcoBuy[] } | null = null;
/** Every sample purchase up to `today`, oldest first (made from the Dashboard's Purchased, day by day). */
export function sampleBuysOf(today: DayKey): IcoBuy[] {
  if (buysCache && buysCache.today === today) return buysCache.buys;
  const buys: IcoBuy[] = [];
  for (let d = LAUNCH; d <= today; d = addDays(d, 1)) {
    const total = dayValue("idzPurchased", d, today);
    const sellers = sellersOn(d);
    if (!sellers.length || total <= 0) continue;
    const seed = Number(d.replace(/-/g, ""));
    for (const [c, share] of sellers) {
      const n = 2 + Math.floor(mix(seed, c.id.length, 1) * 4);
      const p = phaseOn(c, d);
      let weights = Array.from({ length: n }, (_, i) => 0.3 + mix(seed, i, c.id.length, 2));
      const sum = weights.reduce((a, b) => a + b, 0);
      weights = weights.map((w) => w / sum);
      for (let i = 0; i < n; i++) {
        const buyer = BUYER_FROM + Math.floor(mix(seed, i, c.id.length, 3) * BUYERS);
        const idz = Math.max(10, Math.round(total * share * weights[i]));
        const whitelisted = sampleWhitelisted(c.id, buyer);
        const price = whitelisted ? p.whitelistPrice : p.generalPrice;
        const referred = buyer >= BUYER_FROM + REFERRERS && mix(buyer, 7, c.id.length) < 0.35;
        const referrer = referred ? BUYER_FROM + Math.floor(mix(buyer, 8, c.id.length) * REFERRERS) : null;
        const at = momentOn(d, 8 + Math.floor(mix(seed, i, 4) * 14), Math.floor(mix(seed, i, 5) * 60));
        buys.push({ id: `buy-${c.id}-${d}-${i}`, campaignId: c.id, phaseId: p.id, buyer, referrer, idz, price, whitelisted, paid: Math.round(idz * price * 100) / 100, tx: txOf(`buy:${c.id}:${d}:${i}`), at });
      }
    }
  }
  buysCache = { today, buys };
  return buys;
}

/** A campaign's purchases up to `now`. */
export function buysOf(c: IcoCampaign, now: number): IcoBuy[] {
  return sampleBuysOf(fieldsOf(now).day).filter((b) => b.campaignId === c.id && b.at <= now);
}

/** What IDEEZA put into a sample campaign each day it sold (the Dashboard's Deployed). */
export function sampleDepositedOf(c: IcoCampaign, now: number): number {
  if (!c.sample) return 0;
  const today = fieldsOf(now).day;
  let total = 0;
  for (let d = LAUNCH; d <= today; d = addDays(d, 1)) {
    const share = sellersOn(d).find(([x]) => x.id === c.id)?.[1] ?? 0;
    if (share && momentOn(d, 9) <= now) total += dayValue("idzDeployed", d, today) * share;
  }
  return Math.round(total);
}
/** The unsold tokens of a finished sample campaign, taken back the day after it ended. */
function sampleTakenBackOf(c: IcoCampaign, now: number): { amount: number; at: number } | null {
  if (!c.sample || now < c.endAt + DAY_MS) return null;
  const sold = buysOf(c, c.endAt).reduce((n, b) => n + b.idz, 0);
  const left = sampleDepositedOf(c, c.endAt) - sold;
  return left > 0 ? { amount: left, at: c.endAt + DAY_MS } : null;
}

// ── A campaign's figures ───────────────────────────────────────────────────────

export type IcoFigures = {
  sold: number;
  deposited: number;
  /** Raised Amount, in dollars. */
  raised: number;
  /** Token Claimed by buyers (after the lock-up). */
  claimed: number;
  /** Claim Amount: sold, not claimed yet. */
  toClaim: number;
  /** Deposited, not sold: what can be withdrawn back. */
  unsold: number;
  referrals: number;
  whitelist: number;
  buyers: number;
};

export function figuresOf(c: IcoCampaign, s: IcoStore, now: number): IcoFigures {
  const buys = buysOf(c, now);
  const sold = buys.reduce((n, b) => n + b.idz, 0);
  const back = sampleTakenBackOf(c, now);
  const deposited =
    sampleDepositedOf(c, now) +
    s.deposits.filter((d) => d.campaignId === c.id && d.at <= now).reduce((n, d) => n + d.amount, 0) -
    s.tokenWithdrawals.filter((d) => d.campaignId === c.id && d.at <= now).reduce((n, d) => n + d.amount, 0) -
    (back?.amount ?? 0);
  const raised = Math.round(buys.reduce((n, b) => n + b.paid, 0) * 100) / 100;
  // After the lock-up most buyers claim within a few weeks; a few never do.
  const claimed = now >= c.lockupAt ? Math.round(buys.filter((b) => mix(b.buyer, 13, c.id.length) < 0.96).reduce((n, b) => n + b.idz, 0)) : 0;
  const referred = new Set(buys.filter((b) => b.referrer !== null).map((b) => b.buyer));
  return {
    sold,
    deposited: Math.max(0, deposited),
    raised,
    claimed,
    toClaim: sold - claimed,
    unsold: Math.max(0, deposited - sold),
    referrals: referred.size,
    whitelist: whitelistOf(c, s, now).length,
    buyers: new Set(buys.map((b) => b.buyer)).size,
  };
}

/** A campaign's whitelist: the whitelisted sample buyers (and, for the creator side's presale, the demo
 *  account the creator side whitelists), with the admin's additions and removals. */
export function whitelistOf(c: IcoCampaign, s: IcoStore, now: number): string[] {
  const base: string[] = [];
  if (c.sample) {
    const seen = new Set<number>();
    for (const b of buysOf(c, now)) if (b.whitelisted && !seen.has(b.buyer)) {
      seen.add(b.buyer);
      base.push(walletOfPerson(b.buyer));
    }
    if (c.id === "ico-promotion") base.unshift(...PRESALE.whitelist.accounts.map((n) => demoAddress(makerId(n))));
  }
  const removed = new Set((s.whitelistRemoved[c.id] ?? []).map((a) => a.toLowerCase()));
  const all = [...base, ...(s.whitelistAdded[c.id] ?? [])];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const a of all) {
    const k = a.toLowerCase();
    if (removed.has(k) || seen.has(k)) continue;
    seen.add(k);
    out.push(a);
  }
  return out;
}

/** Wallets typed in the Add New Whitelist Wallet box (comma separated): the good ones, and why any won't go. */
export function whitelistInputOf(text: string, current: readonly string[]): { wallets: string[]; problem: string | null } {
  const parts = text.split(",").map((t) => t.trim()).filter(Boolean);
  if (!parts.length) return { wallets: [], problem: "Type a wallet address. Put a comma between two or more." };
  const bad = parts.filter((p) => !/^0x[0-9a-fA-F]{40}$/.test(p));
  if (bad.length) return { wallets: [], problem: `${bad.length === 1 ? `"${bad[0]}" isn't` : `${bad.length} of these aren't`} a wallet address (0x and 40 letters or numbers).` };
  const have = new Set(current.map((a) => a.toLowerCase()));
  const fresh = [...new Set(parts.map((p) => p.toLowerCase()))].filter((p) => !have.has(p));
  if (!fresh.length) return { wallets: [], problem: parts.length === 1 ? "This wallet is already on the whitelist." : "These wallets are already on the whitelist." };
  return { wallets: parts.filter((p, i) => fresh.includes(p.toLowerCase()) && parts.findIndex((x) => x.toLowerCase() === p.toLowerCase()) === i), problem: null };
}

// ── Purchase History (one row a buyer) ─────────────────────────────────────────

export type BuyerRow = {
  buyer: number;
  name: string;
  initials: string;
  wallet: string;
  lastAt: number;
  idz: number;
  /** The price of their last purchase, and its phase. */
  price: number;
  phaseName: string;
  referrer: { id: number; name: string } | null;
  purchases: number;
};

export function buyerRowsOf(c: IcoCampaign, now: number): BuyerRow[] {
  const by = new Map<number, BuyerRow>();
  for (const b of buysOf(c, now)) {
    const p = personOf(b.buyer);
    const row = by.get(b.buyer) ?? { buyer: b.buyer, name: p.name, initials: p.initials, wallet: walletOfPerson(b.buyer), lastAt: 0, idz: 0, price: 0, phaseName: "", referrer: null, purchases: 0 };
    row.idz += b.idz;
    row.purchases += 1;
    if (b.at >= row.lastAt) {
      row.lastAt = b.at;
      row.price = b.price;
      row.phaseName = c.phases.find((x) => x.id === b.phaseId)?.name ?? "";
    }
    if (b.referrer !== null && !row.referrer) row.referrer = { id: b.referrer, name: personOf(b.referrer).name };
    by.set(b.buyer, row);
  }
  return [...by.values()].sort((a, b) => b.lastAt - a.lastAt);
}

// ── Referrals ──────────────────────────────────────────────────────────────────

export type ReferStatus = "ongoing" | "pending" | "approved" | "rejected";
export const REFER_STATUS_WORD: Record<ReferStatus, string> = { ongoing: "On going", pending: "Pending", approved: "Approved", rejected: "Rejected" };

export type ReferredBuy = { buyer: number; name: string; idz: number; at: number; earned: number };
export type ReferrerRow = {
  person: number;
  name: string;
  initials: string;
  /** Total Refer: friends who bought through their link. */
  refers: number;
  /** Total Buy Count: purchases those friends made. */
  buyCount: number;
  /** Link Usages: times the link was opened. */
  linkUses: number;
  /** Earned Points & Token (1 point = 1 IDZ). */
  earned: number;
  status: ReferStatus;
  decidedAt: number | null;
  referred: ReferredBuy[];
  /** Their referral link. */
  link: string;
};

export const referKey = (campaignId: string, person: number) => `${campaignId}:${person}`;
export const referralLinkOf = (campaignId: string, person: number) => `https://ideeza.com/balance/buy?buy=1&ref=${campaignId.replace("ico-", "")}-${person.toString(36)}`;

/** Every referrer in a campaign: Ongoing until the lock-up ends, then waiting for IDEEZA (Pending, the
 *  "Approve Token" button) until approved or rejected. */
export function referrersOf(c: IcoCampaign, s: IcoStore, now: number): ReferrerRow[] {
  const by = new Map<number, ReferrerRow>();
  for (const b of buysOf(c, now)) {
    if (b.referrer === null) continue;
    const p = personOf(b.referrer);
    const row =
      by.get(b.referrer) ??
      ({ person: b.referrer, name: p.name, initials: p.initials, refers: 0, buyCount: 0, linkUses: 0, earned: 0, status: "ongoing", decidedAt: null, referred: [], link: referralLinkOf(c.id, b.referrer) } as ReferrerRow);
    const earned = Math.round(((b.idz * c.referPct) / 100) * 100) / 100;
    row.buyCount += 1;
    row.earned = Math.round((row.earned + earned) * 100) / 100;
    row.referred.push({ buyer: b.buyer, name: personOf(b.buyer).name, idz: b.idz, at: b.at, earned });
    by.set(b.referrer, row);
  }
  const rows = [...by.values()];
  for (const r of rows) {
    r.refers = new Set(r.referred.map((x) => x.buyer)).size;
    r.linkUses = r.refers + Math.round(r.refers * (0.6 + mix(r.person, c.id.length, 17) * 2.4));
    r.referred.sort((a, b) => b.at - a.at);
    const d = s.refer[referKey(c.id, r.person)];
    if (now < c.lockupAt) r.status = "ongoing";
    else if (d) {
      r.status = d.decision;
      r.decidedAt = d.at;
    } else if (c.sample && c.lockupAt + 21 * DAY_MS <= now && mix(r.person, c.id.length, 19) < 0.85) {
      // IDEEZA decided most sample rewards within three weeks of the lock-up ending (a few rejected).
      r.status = mix(r.person, c.id.length, 19) < 0.8 ? "approved" : "rejected";
      r.decidedAt = c.lockupAt + Math.floor((2 + mix(r.person, 23) * 18) * DAY_MS);
    } else r.status = "pending";
  }
  return rows.sort((a, b) => b.earned - a.earned);
}

export type ReferTier = "Silver" | "Gold" | "Platinum";
export const REFER_TIERS: readonly ReferTier[] = ["Silver", "Gold", "Platinum"];
/** Silver for 1 to 5 friends who bought, Gold for 6 to 10, Platinum for 11 or more. */
export const tierOf = (refers: number): ReferTier => (refers >= 11 ? "Platinum" : refers >= 6 ? "Gold" : "Silver");

export type ReferListRow = {
  person: number;
  name: string;
  initials: string;
  email: string;
  refers: number;
  earned: number;
  tier: ReferTier;
  /** Pending while any finished campaign's reward waits for IDEEZA; Rejected when every decided one was
   *  rejected; Approved otherwise. (A row whose every campaign is still running counts as Pending.) */
  status: "pending" | "approved" | "rejected";
  /** The newest referred purchase (Date Range filters on it). */
  lastAt: number;
  /** The campaigns whose reward waits for IDEEZA now (what Approve and Reject decide). */
  waiting: string[];
  campaigns: { id: string; name: string; refers: number; earned: number; status: ReferStatus }[];
};

/** ICO Refer: every referrer across every campaign. */
export function referListOf(s: IcoStore, now: number): ReferListRow[] {
  const by = new Map<number, ReferListRow>();
  const gone = new Set(s.referDeleted);
  for (const c of icoCampaignsOf(s)) {
    for (const r of referrersOf(c, s, now)) {
      if (gone.has(r.person)) continue;
      const p = personOf(r.person);
      const row = by.get(r.person) ?? { person: r.person, name: p.name, initials: p.initials, email: p.email, refers: 0, earned: 0, tier: "Silver", status: "approved", lastAt: 0, waiting: [], campaigns: [] };
      row.refers += r.refers;
      row.earned = Math.round((row.earned + r.earned) * 100) / 100;
      row.lastAt = Math.max(row.lastAt, r.referred[0]?.at ?? 0);
      if (r.status === "pending") row.waiting.push(c.id);
      row.campaigns.push({ id: c.id, name: c.name, refers: r.refers, earned: r.earned, status: r.status });
      by.set(r.person, row);
    }
  }
  const rows = [...by.values()];
  for (const r of rows) {
    r.tier = tierOf(r.refers);
    const decided = r.campaigns.filter((x) => x.status === "approved" || x.status === "rejected");
    if (r.waiting.length || !decided.length) r.status = "pending";
    else r.status = decided.every((x) => x.status === "rejected") ? "rejected" : "approved";
  }
  return rows.sort((a, b) => b.lastAt - a.lastAt);
}

export function withReferDecision(s: IcoStore, campaignIds: readonly string[], person: number, decision: ReferDecision, now: number): IcoStore {
  const refer = { ...s.refer };
  for (const id of campaignIds) refer[referKey(id, person)] = { decision, at: now };
  return { ...s, refer };
}

// ── Payment coins taken out of a phase ─────────────────────────────────────────

/** What a phase took (Sale Amount, in its coin) and what was taken out of the contract. Sample phases
 *  were emptied at the end of every month they sold in. */
export function phaseMoneyOf(c: IcoCampaign, p: IcoPhase, s: IcoStore, now: number): { sale: number; withdrawn: number; balance: number; history: PaymentWithdrawal[] } {
  const buys = buysOf(c, now).filter((b) => b.phaseId === p.id);
  const sale = Math.round(buys.reduce((n, b) => n + b.paid, 0) * 100) / 100;
  const history: PaymentWithdrawal[] = [];
  if (c.sample) {
    const months = new Map<string, number>();
    for (const b of buys) {
      const m = fieldsOf(b.at).day.slice(0, 7);
      months.set(m, (months.get(m) ?? 0) + b.paid);
    }
    for (const [m, amount] of months) {
      const [y, mo] = m.split("-").map(Number);
      const at = Date.UTC(mo === 12 ? y + 1 : y, mo === 12 ? 0 : mo, 1, 6, 0);
      if (at > now) continue;
      history.push({ id: `pw-${p.id}-${m}`, campaignId: c.id, phaseId: p.id, amount: Math.round(amount * 100) / 100, wallet: IDEEZA_TREASURY, tx: txOf(`pw:${p.id}:${m}`), at });
    }
  }
  history.push(...s.paymentWithdrawals.filter((w) => w.campaignId === c.id && w.phaseId === p.id && w.at <= now));
  history.sort((a, b) => b.at - a.at);
  const withdrawn = Math.round(history.reduce((n, w) => n + w.amount, 0) * 100) / 100;
  return { sale, withdrawn, balance: Math.max(0, Math.round((sale - withdrawn) * 100) / 100), history };
}

// ── Create, edit, pause, close, delete ─────────────────────────────────────────

export type IcoDraft = {
  name: string;
  networkId: string;
  coinId: string;
  endDay: string;
  endTime: string;
  lockDay: string;
  lockTime: string;
  maxSale: string;
  purchaseEnabled: boolean;
};
export const EMPTY_ICO_DRAFT: IcoDraft = { name: "", networkId: "", coinId: "", endDay: "", endTime: "", lockDay: "", lockTime: "", maxSale: "", purchaseEnabled: true };
export const ICO_NAME_MAX = 60;
export type IcoProblems = Partial<Record<keyof IcoDraft, string>>;

export function draftOfIco(c: IcoCampaign): IcoDraft {
  const e = fieldsOf(c.endAt);
  const l = fieldsOf(c.lockupAt);
  return { name: c.name, networkId: c.networkId, coinId: c.coinId, endDay: e.day, endTime: e.time, lockDay: l.day, lockTime: l.time, maxSale: String(c.maxSale), purchaseEnabled: c.purchaseEnabled };
}

/** The Max token sale the ICO's share of the supply still allows (other campaigns' maxima count). */
export function saleRoomOf(rows: readonly IcoCampaign[], editingId: string | null): number {
  return ICO_ALLOCATION - rows.filter((c) => c.id !== editingId).reduce((n, c) => n + c.maxSale, 0);
}

export function icoProblemsOf(
  d: IcoDraft,
  ctx: { rows: readonly IcoCampaign[]; editing: IcoCampaign | null; sold: number; now: number; coinOk: (coinId: string, networkId: string) => boolean; momentOf: (day: string, time: string) => number | null },
): IcoProblems {
  const e: IcoProblems = {};
  const name = d.name.trim();
  if (!name) e.name = "Type the campaign's name.";
  else if (name.length > ICO_NAME_MAX) e.name = `Up to ${ICO_NAME_MAX} letters.`;
  else if (ctx.rows.some((c) => c.id !== ctx.editing?.id && c.name.trim().toLowerCase() === name.toLowerCase())) e.name = "Another campaign has this name.";
  if (!d.networkId) e.networkId = "Pick the blockchain.";
  if (!d.coinId) e.coinId = "Pick the token to sell.";
  else if (d.networkId && !ctx.coinOk(d.coinId, d.networkId)) e.coinId = "Pick a token on this blockchain.";
  const end = ctx.momentOf(d.endDay, d.endTime);
  if (!d.endDay) e.endDay = "Pick the day the sale ends.";
  else if (!d.endTime) e.endTime = "Pick the time it ends.";
  else if (end === null) e.endDay = "Pick a day and a time.";
  else if (end <= ctx.now) e.endDay = "Pick a moment from now on.";
  const lock = ctx.momentOf(d.lockDay, d.lockTime);
  if (!d.lockDay) e.lockDay = "Pick the day buyers can claim their tokens.";
  else if (!d.lockTime) e.lockTime = "Pick the time.";
  else if (lock === null) e.lockDay = "Pick a day and a time.";
  else if (end !== null && lock < end) e.lockDay = "The lockup ends on or after the sale's end.";
  const max = d.maxSale.replace(/,/g, "").trim();
  if (!max) e.maxSale = "Type the most tokens this campaign sells.";
  else if (!/^\d+$/.test(max) || Number(max) <= 0) e.maxSale = "A whole number of tokens above 0.";
  else {
    const n = Number(max);
    const room = saleRoomOf(ctx.rows, ctx.editing?.id ?? null);
    if (n > room) e.maxSale = `The ICO's share of the supply leaves room for ${room.toLocaleString("en-US")} more.`;
    else if (ctx.editing && n < ctx.sold) e.maxSale = `${ctx.sold.toLocaleString("en-US")} are sold already. Type that or more.`;
  }
  return e;
}

export function icoOfDraft(d: IcoDraft, prev: IcoCampaign | null, now: number, momentOf: (day: string, time: string) => number | null): IcoCampaign {
  const id = prev?.id ?? `ico-${Math.floor(now / 1000).toString(36)}`;
  return {
    id,
    name: d.name.trim(),
    networkId: prev?.networkId ?? d.networkId,
    coinId: prev?.coinId ?? d.coinId,
    contract: prev?.contract ?? addressOf(`ico:${id}`),
    maxSale: Number(d.maxSale.replace(/,/g, "").trim()),
    startAt: prev?.startAt ?? now,
    endAt: momentOf(d.endDay, d.endTime) ?? now,
    lockupAt: momentOf(d.lockDay, d.lockTime) ?? now,
    purchaseEnabled: d.purchaseEnabled,
    pausedAt: prev?.pausedAt ?? null,
    closedAt: prev?.closedAt ?? null,
    phases: prev?.phases ?? [],
    referPct: prev?.referPct ?? 5,
    createdAt: prev?.createdAt ?? now,
    sample: prev?.sample ?? false,
  };
}

export const withIco = (s: IcoStore, c: IcoCampaign): IcoStore => ({ ...s, saved: { ...s.saved, [c.id]: c } });
export const withoutIco = (s: IcoStore, id: string): IcoStore => ({ ...s, deleted: [...new Set([...s.deleted, id])] });
export const pausedIco = (c: IcoCampaign, now: number): IcoCampaign => ({ ...c, pausedAt: now });
export const resumedIco = (c: IcoCampaign): IcoCampaign => ({ ...c, pausedAt: null });
export const closedIco = (c: IcoCampaign, now: number): IcoCampaign => ({ ...c, closedAt: now, pausedAt: null });

/** Why a campaign can't be deleted, or null: tokens were sold or are deposited in its contract. */
export function icoDeleteHoldOf(f: IcoFigures): string | null {
  if (f.sold > 0) return "Buyers hold tokens from this contract. Close it instead.";
  if (f.deposited > 0) return "Withdraw the deposited tokens first.";
  return null;
}

/** Phases: one sells at a time. Making one Active makes the one that was Inactive. */
export function withPhaseActive(c: IcoCampaign, phaseId: string, active: boolean, today: DayKey): IcoCampaign {
  return { ...c, phases: c.phases.map((p) => (p.id === phaseId ? { ...p, active, from: active ? p.from ?? today : p.from } : active ? { ...p, active: false } : p)) };
}

export type PhaseDraft = { name: string; currency: string; general: string; whitelist: string };
export const EMPTY_PHASE_DRAFT: PhaseDraft = { name: "", currency: "", general: "", whitelist: "" };
export type PhaseProblems = Partial<Record<keyof PhaseDraft, string>>;
const PRICE_RE = /^\d+(\.\d{1,6})?$/;

export function phaseProblemsOf(d: PhaseDraft, c: IcoCampaign, editingId: string | null): PhaseProblems {
  const e: PhaseProblems = {};
  const name = d.name.trim();
  if (!name) e.name = "Type the phase's name.";
  else if (name.length > 40) e.name = "Up to 40 letters.";
  else if (c.phases.some((p) => p.id !== editingId && p.name.trim().toLowerCase() === name.toLowerCase())) e.name = "This campaign has a phase with this name.";
  if (!d.currency) e.currency = "Pick the coin buyers pay in.";
  const g = d.general.trim();
  if (!g) e.general = "Type the price of one $IDZ.";
  else if (!PRICE_RE.test(g) || Number(g) <= 0) e.general = "A price above 0, up to 6 decimals.";
  const w = d.whitelist.trim();
  if (!w) e.whitelist = "Type the whitelist price of one $IDZ.";
  else if (!PRICE_RE.test(w) || Number(w) <= 0) e.whitelist = "A price above 0, up to 6 decimals.";
  else if (!e.general && Number(w) > Number(g)) e.whitelist = "The whitelist price is the general price or lower.";
  return e;
}

export function phaseOfDraft(d: PhaseDraft, prev: IcoPhase | null, now: number): IcoPhase {
  return {
    id: prev?.id ?? `phase-${Math.floor(now / 1000).toString(36)}`,
    name: d.name.trim(),
    currency: prev?.currency ?? d.currency,
    generalPrice: Number(d.general.trim()),
    whitelistPrice: Number(d.whitelist.trim()),
    active: prev?.active ?? false,
    from: prev?.from ?? null,
    createdAt: prev?.createdAt ?? now,
  };
}

/** Why an amount of tokens won't go (a deposit up to the wallet's balance, a withdrawal up to the unsold). */
export function amountProblemOf(text: string, max: number, maxWords: string): string | null {
  const t = text.replace(/,/g, "").trim();
  if (!t) return "Type an amount.";
  if (!/^\d+(\.\d{1,2})?$/.test(t) || Number(t) <= 0) return "An amount above 0, up to 2 decimals.";
  if (Number(t) > max) return `Up to ${maxWords}.`;
  return null;
}
