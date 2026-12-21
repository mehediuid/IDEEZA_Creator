// Tokens: IDEEZA's own token, $IDZ ("IDEEZA Coin"), as the Super Admin's Tokens pages show it (Figma Super
// Admin V2 › Tokens: Token Dashboard 182:88152, IDEEZ Token 11322:12401, ICO 102:20815, Private Sale 186:34709,
// Airdrop 207:35653, ICO Refer 2417:35484, Stake 12969:98184, Team & Advisors 12858:34660).
//
// Prototype only. This file holds what every Tokens page shares: the supply and how it is shared out (the
// Total Allocation donut), the IDZ coins on each network with their mints ($IDZ Token), and the words a
// token amount, a dollar figure, an address or a day are written in. The creator side's own facts are read,
// never copied: the price is the one IDZ price (`wallet/idz-price.ts`), the contracts are `idzContractOf`, the
// networks are Blockchain Network's.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { DEMO_USD_RATES } from "../account/payout";
import { demoHex, shortAddress } from "../wallet/demo-wallet";
import { IDZ_TOKEN, idzContractOf } from "../wallet/idz";
import { IDZ_USD_PRICE } from "../wallet/idz-price";
import { SAMPLE_NETWORKS, type ChainNetwork } from "./chains";
import { mix } from "./income";

export const DAY_MS = 86_400_000;
/** Bangladesh time, where IDEEZA works (the creator side's presale ends at 11:59:59 PM there). */
const BD_MS = 6 * 3_600_000;

/** Dollars per IDZ: the one IDZ price, the same on every page. */
export const IDZ_PRICE = Number(IDZ_USD_PRICE);
/** Dollars per coin at the demo rates (`account/payout.ts`), with Bitcoin's own for the Private Sale. */
export const USD_RATES: Record<string, number> = {
  ...Object.fromEntries(Object.entries(DEMO_USD_RATES).map(([k, v]) => [k, Number(v)])),
  BTC: 95000,
};
export const usdOf = (amount: number, coin: string) => amount * (USD_RATES[coin] ?? 0);

/** The moment `hh:mm` on a day, in Bangladesh time. */
export function momentOn(day: DayKey, hh: number, mm = 0): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hh, mm) - BD_MS;
}

// ── Words ─────────────────────────────────────────────────────────────────────

const COUNT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const MONEY = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SHORT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** "1,000,000" — a token count, up to two decimals. */
export const countWords = (n: number) => COUNT.format(n);
/** "1,000,000 $IDZ". */
export const idzWords = (n: number) => `${COUNT.format(n)} $IDZ`;
/** "$1,250.00". */
export const usdWords = (n: number) => `${n < 0 ? "\u2212" : ""}$${MONEY.format(Math.abs(n))}`;
/** "1.2M" for a chart's figure. */
export const shortWords = (n: number) => SHORT.format(n);
/** "0x5f27…b256". */
export const addressWords = (address: string) => shortAddress(address);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const bd = (at: number) => new Date(at + BD_MS);
/** "8-Sep-2025", the Figma's day, in Bangladesh time. */
export function dayWords(at: number): string {
  const d = bd(at);
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
}
/** "06:12 AM". */
export function clockWords(at: number): string {
  const d = bd(at);
  const h = d.getUTCHours() % 12 || 12;
  return `${String(h).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} ${d.getUTCHours() < 12 ? "AM" : "PM"}`;
}
/** "8-Sep-2025 | 06:12 AM". */
export const dateTimeWords = (at: number) => `${dayWords(at)} | ${clockWords(at)}`;
/** The day and the time a field holds: "2025-09-08" and "06:12". */
export function fieldsOf(at: number): { day: DayKey; time: string } {
  const d = bd(at);
  const day = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  return { day, time: `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}` };
}
/** The day a moment falls on, in Bangladesh time. */
export const bdDayOf = (at: number): DayKey => fieldsOf(at).day;
/** A day and a "hh:mm" back into a moment, or null when either is missing or wrong. */
export function momentOfFields(day: string, time: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [hh, mm] = time.split(":").map(Number);
  if (hh > 23 || mm > 59) return null;
  return momentOn(day, hh, mm);
}

/** "D: 02  H: 12  M: 34  S: 10", the Figma's countdown chips, to a moment (all zero once it has come). */
export function countdownOf(to: number, now: number): { d: number; h: number; m: number; s: number } {
  const ms = Math.max(0, to - now);
  return { d: Math.floor(ms / DAY_MS), h: Math.floor(ms / 3_600_000) % 24, m: Math.floor(ms / 60_000) % 60, s: Math.floor(ms / 1000) % 60 };
}

/** A sample address or hash from a seed: the same seed, the same one, everywhere. */
export const addressOf = (seed: string) => `0x${demoHex(`ideeza:admin-demo:${seed}`, 40)}`;
export const txOf = (seed: string) => `0x${demoHex(`ideeza:admin-demo:tx:${seed}`, 64)}`;
export const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
/** A whole number of tokens typed in ("1,000", "1000 $IDZ"), or null. */
export function tokensOfText(text: string): number | null {
  const t = text.replace(/\$?IDZ/gi, "").replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

// ── The supply and how it is shared out ───────────────────────────────────────

/** Every IDZ there will ever be (the sample tokenomics). */
export const IDZ_SUPPLY = 1_000_000_000;

export type AllocationKey = "ico" | "ieo" | "private" | "campaign" | "airdrop" | "staking" | "team";
/** The Figma's Total Allocation, in its legend's order, with Team & Advisors (whose tokens have to come from
 *  somewhere) after it. Each share in percent of the supply; they add up to 100. */
export const ALLOCATIONS: readonly { key: AllocationKey; label: string; pct: number }[] = [
  { key: "ico", label: "ICO", pct: 40 },
  { key: "ieo", label: "IEO", pct: 10 },
  { key: "private", label: "Private Sale", pct: 12 },
  { key: "campaign", label: "Campaign", pct: 3 },
  { key: "airdrop", label: "Airdrop", pct: 10 },
  { key: "staking", label: "Staking", pct: 15 },
  { key: "team", label: "Team & Advisors", pct: 10 },
];
export const allocationOf = (key: AllocationKey) => ((ALLOCATIONS.find((a) => a.key === key)?.pct ?? 0) * IDZ_SUPPLY) / 100;

/** IDZ sold on an exchange (the Figma's IEO): IDEEZA has no page for it, so it is a sample of its own. */
export const IEO_ROUNDS: readonly { name: string; from: DayKey; to: DayKey; tokens: number }[] = [
  { name: "IEO on a partner exchange", from: "2026-03-02", to: "2026-03-15", tokens: 18_000_000 },
];
/** Dollars an IEO round took on a day (the same share each of its days). */
export function ieoOn(day: DayKey): { tokens: number; usd: number } {
  let tokens = 0;
  for (const r of IEO_ROUNDS) {
    if (day < r.from || day > r.to) continue;
    const days = (Date.parse(r.to) - Date.parse(r.from)) / DAY_MS + 1;
    tokens += r.tokens / days;
  }
  return { tokens, usd: tokens * IDZ_PRICE * 0.9 };
}

// ── The IDZ coins ($IDZ Token) ────────────────────────────────────────────────

export type IdzCoin = {
  id: string;
  /** Name of Coin. */
  name: string;
  /** Symbol of coin ("IDZ"). */
  symbol: string;
  /** Blockchain Mint: a Blockchain Network row. */
  networkId: string;
  contract: string;
  /** Image for Collection (a data URL or a file in /public). */
  image: string | null;
  externalLink: string;
  appUrl: string;
  /** Platform fee basis points (250 = 2.5 %). */
  feeBps: number;
  description: string;
  createdAt: number;
  sample: boolean;
};

export type Mint = { id: string; coinId: string; amount: number; wallet: string; tx: string; at: number };

/** IDEEZA's minting wallet in the samples (the IDEEZA Wallet the creator side names). */
export const IDEEZA_TREASURY = addressOf("treasury");
export const COIN_IMAGE = "/images/idz-coin.png";
const DESCRIPTION =
  "IDZ is IDEEZA's own token. Creators buy AI credits and plans with it, stake it, and earn it from referrals; IDEEZA pays creators in it when they withdraw.";

const sampleCoin = (id: string, name: string, symbol: string, networkId: string, on: DayKey, contract: string, extra: Partial<IdzCoin> = {}): IdzCoin => ({
  id,
  name,
  symbol,
  networkId,
  contract,
  image: COIN_IMAGE,
  externalLink: "https://ideeza.com/idz",
  appUrl: "https://app.ideeza.com",
  feeBps: 250,
  description: DESCRIPTION,
  createdAt: momentOn(on, 10),
  sample: true,
  ...extra,
});

/** The coins: IDZ on each network IDEEZA has sold it on: first on Mumbai (inactive since the testnet closed),
 *  then on Base Sepolia (the default, where the creator side's wallet holds it) and on Amoy. */
export const SAMPLE_COINS: readonly IdzCoin[] = [
  sampleCoin("idz-mumbai", IDZ_TOKEN.name, IDZ_TOKEN.symbol, "mumbai", "2024-12-20", addressOf("coin:idz-mumbai")),
  sampleCoin("idz-base-sepolia", IDZ_TOKEN.name, IDZ_TOKEN.symbol, "base-sepolia", "2025-06-02", idzContractOf("baseSepolia")),
  sampleCoin("idz-amoy", IDZ_TOKEN.name, IDZ_TOKEN.symbol, "amoy", "2025-06-02", idzContractOf("mumbai")),
];
export const DEFAULT_COIN_ID = "idz-base-sepolia";
/** The IDZ coin on a network, if there is one. */
export const coinIdOfNetwork = (networkId: string) => `idz-${networkId}`;

const sampleMint = (coinId: string, on: DayKey, hh: number, amount: number): Mint => ({
  id: `mint-${coinId}-${on}`,
  coinId,
  amount,
  wallet: IDEEZA_TREASURY,
  tx: txOf(`mint:${coinId}:${on}`),
  at: momentOn(on, hh, 30),
});
/** IDZ minted so far, as it was needed: 710M of the supply (100M on Mumbai, 550M on Base Sepolia, 60M on
 *  Amoy); the other 290M can still be minted. */
export const SAMPLE_MINTS: readonly Mint[] = [
  sampleMint("idz-mumbai", "2024-12-20", 10, 100_000_000),
  sampleMint("idz-base-sepolia", "2025-06-02", 10, 400_000_000),
  sampleMint("idz-base-sepolia", "2026-06-01", 10, 150_000_000),
  sampleMint("idz-amoy", "2025-06-02", 12, 40_000_000),
  sampleMint("idz-amoy", "2026-09-15", 12, 20_000_000),
];

export type CoinsStore = { v: 1; saved: Record<string, IdzCoin>; deleted: string[]; mints: Mint[]; defaultId: string | null };
export const COINS_KEY = "ideeza:admin:tokens:coins";
export const EMPTY_COINS: CoinsStore = { v: 1, saved: {}, deleted: [], mints: [], defaultId: null };

const isStr = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isDict = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

function coinIn(x: unknown): IdzCoin | null {
  if (!isDict(x)) return null;
  const ok =
    isStr(x.id) && isStr(x.name) && isStr(x.symbol) && isStr(x.networkId) && isStr(x.contract) && (x.image === null || isStr(x.image)) &&
    isStr(x.externalLink) && isStr(x.appUrl) && isNum(x.feeBps) && isStr(x.description) && isNum(x.createdAt);
  return ok ? ({ ...(x as IdzCoin), sample: x.sample === true }) : null;
}
function mintIn(x: unknown): Mint | null {
  if (!isDict(x)) return null;
  return isStr(x.id) && isStr(x.coinId) && isNum(x.amount) && x.amount > 0 && isStr(x.wallet) && isStr(x.tx) && isNum(x.at) ? (x as Mint) : null;
}

export function coinsStoreOf(raw: unknown): CoinsStore {
  if (!isDict(raw) || raw.v !== 1) return EMPTY_COINS;
  const saved: Record<string, IdzCoin> = {};
  if (isDict(raw.saved)) for (const [k, v] of Object.entries(raw.saved)) {
    const c = coinIn(v);
    if (c && c.id === k) saved[k] = c;
  }
  return {
    v: 1,
    saved,
    deleted: Array.isArray(raw.deleted) ? raw.deleted.filter(isStr) : [],
    mints: Array.isArray(raw.mints) ? raw.mints.map(mintIn).filter((m): m is Mint => !!m) : [],
    defaultId: isStr(raw.defaultId) ? raw.defaultId : null,
  };
}

/** Every coin, newest first (the samples as the admin left them, and the ones added). */
export function coinsOf(s: CoinsStore): IdzCoin[] {
  const gone = new Set(s.deleted);
  const samples = SAMPLE_COINS.filter((c) => !gone.has(c.id)).map((c) => s.saved[c.id] ?? c);
  const added = Object.values(s.saved).filter((c) => !SAMPLE_COINS.some((x) => x.id === c.id) && !gone.has(c.id));
  return [...samples, ...added].sort((a, b) => b.createdAt - a.createdAt);
}
export const coinById = (s: CoinsStore, id: string) => coinsOf(s).find((c) => c.id === id) ?? null;
/** The default coin: the one the admin made default, else Base Sepolia's while it is there, else none. */
export function defaultCoinIdOf(s: CoinsStore): string | null {
  const ids = new Set(coinsOf(s).map((c) => c.id));
  if (s.defaultId && ids.has(s.defaultId)) return s.defaultId;
  return ids.has(DEFAULT_COIN_ID) ? DEFAULT_COIN_ID : null;
}
export const withDefault = (s: CoinsStore, id: string): CoinsStore => ({ ...s, defaultId: id });

/** A coin's mints, newest first. */
export function mintsOf(s: CoinsStore, coinId: string): Mint[] {
  const gone = new Set(s.deleted);
  if (gone.has(coinId)) return [];
  return [...SAMPLE_MINTS, ...s.mints].filter((m) => m.coinId === coinId).sort((a, b) => b.at - a.at);
}
export const mintedOf = (s: CoinsStore, coinId: string) => mintsOf(s, coinId).reduce((n, m) => n + m.amount, 0);
/** Every IDZ minted on every network (the IDZ coins only: a coin of another symbol is its own token). */
export function idzMintedOf(s: CoinsStore, until = Infinity): number {
  return coinsOf(s)
    .filter((c) => c.symbol.toUpperCase() === "IDZ")
    .flatMap((c) => mintsOf(s, c.id))
    .filter((m) => m.at <= until)
    .reduce((n, m) => n + m.amount, 0);
}

export function withCoin(s: CoinsStore, c: IdzCoin): CoinsStore {
  return { ...s, saved: { ...s.saved, [c.id]: c } };
}
export function withoutCoin(s: CoinsStore, id: string): CoinsStore {
  return { ...s, deleted: [...new Set([...s.deleted, id])], defaultId: s.defaultId === id ? null : s.defaultId };
}
export function withMint(s: CoinsStore, m: Mint): CoinsStore {
  return { ...s, mints: [...s.mints, m] };
}

/** Why a coin can't be deleted now, or null: the default coin, and a coin an ICO campaign sells. */
export function deleteHoldOf(c: IdzCoin, s: CoinsStore, soldBy: string | null): string | null {
  if (defaultCoinIdOf(s) === c.id) return "This is the default coin. Make another coin the default first.";
  if (soldBy) return `${soldBy} sells this coin. Delete it once no ICO campaign uses it.`;
  return null;
}

// ── The Add New IDEEZA Coin drawer ─────────────────────────────────────────────

export type CoinDraft = {
  name: string;
  symbol: string;
  networkId: string;
  externalLink: string;
  appUrl: string;
  /** Platform fee basis points, as typed. */
  fee: string;
  description: string;
  terms: boolean;
  image: string | null;
};
export const EMPTY_COIN_DRAFT: CoinDraft = { name: "", symbol: "", networkId: "", externalLink: "", appUrl: "", fee: "", description: "", terms: false, image: null };
export const COIN_NAME_MAX = 60;
export const COIN_DESCRIPTION_MAX = 500;
export const FEE_BPS_MAX = 10_000;

export type CoinProblems = Partial<Record<keyof CoinDraft, string>>;
const URL_RE = /^https?:\/\/[^\s.]+\.[^\s]+$/i;

export function coinProblemsOf(d: CoinDraft, coins: readonly IdzCoin[], networks: readonly ChainNetwork[]): CoinProblems {
  const e: CoinProblems = {};
  const name = d.name.trim();
  if (!name) e.name = "Type the coin's name.";
  else if (name.length > COIN_NAME_MAX) e.name = `Up to ${COIN_NAME_MAX} letters.`;
  const symbol = d.symbol.trim().toUpperCase();
  if (!symbol) e.symbol = "Type the coin's symbol.";
  else if (!/^[A-Z0-9]{2,8}$/.test(symbol)) e.symbol = "2 to 8 letters or numbers, like IDZ.";
  const net = networks.find((n) => n.id === d.networkId);
  if (!net) e.networkId = "Pick the blockchain to mint it on.";
  else if (net.status !== "active") e.networkId = `${net.name} is inactive on Blockchain Network.`;
  else if (symbol && coins.some((c) => c.networkId === d.networkId && c.symbol.toUpperCase() === symbol)) e.symbol = `${net.name} already has a ${symbol} coin.`;
  if (d.externalLink.trim() && !URL_RE.test(d.externalLink.trim())) e.externalLink = "A link that starts with https://.";
  if (!d.appUrl.trim()) e.appUrl = "Type the URL of the deployed app.";
  else if (!URL_RE.test(d.appUrl.trim())) e.appUrl = "A link that starts with https://.";
  const fee = d.fee.trim();
  if (!fee) e.fee = "Type the platform fee in basis points (250 = 2.5%).";
  else if (!/^\d+$/.test(fee) || Number(fee) > FEE_BPS_MAX) e.fee = `A whole number from 0 to ${FEE_BPS_MAX}.`;
  if (!d.description.trim()) e.description = "Write what the coin is for.";
  else if (d.description.trim().length > COIN_DESCRIPTION_MAX) e.description = `Up to ${COIN_DESCRIPTION_MAX} letters.`;
  if (!d.image) e.image = "Choose an image for the coin.";
  if (!d.terms) e.terms = "Tick the box to confirm the gas fee.";
  return e;
}
export const hasCoinProblems = (e: CoinProblems) => Object.keys(e).length > 0;

export function coinOfDraft(d: CoinDraft, now: number): IdzCoin {
  const symbol = d.symbol.trim().toUpperCase();
  const id = `coin-${symbol.toLowerCase()}-${d.networkId}-${Math.floor(now / 1000)}`;
  return {
    id,
    name: d.name.trim(),
    symbol,
    networkId: d.networkId,
    contract: addressOf(`coin:${id}`),
    image: d.image,
    externalLink: d.externalLink.trim(),
    appUrl: d.appUrl.trim(),
    feeBps: Number(d.fee.trim()),
    description: d.description.trim(),
    createdAt: now,
    sample: false,
  };
}

// ── Mint Tokens ─────────────────────────────────────────────────────────────────

/** The most one mint can add: the supply left to mint, for IDZ; a test coin has no cap. */
export function mintRoomOf(c: IdzCoin, s: CoinsStore): number {
  return c.symbol.toUpperCase() === "IDZ" ? Math.max(0, IDZ_SUPPLY - idzMintedOf(s)) : 1_000_000_000;
}
/** Why a mint amount won't go, or null. */
export function mintProblemOf(text: string, c: IdzCoin, s: CoinsStore): string | null {
  if (!text.trim()) return "Type how many tokens to mint.";
  const n = tokensOfText(text);
  if (n === null || n <= 0) return "A number of tokens above 0.";
  if (!Number.isInteger(n)) return "Whole tokens only.";
  const room = mintRoomOf(c, s);
  if (n > room) return room === 0 ? `All ${countWords(IDZ_SUPPLY)} IDZ are minted.` : `Up to ${countWords(room)} more can be minted.`;
  return null;
}
/** Why a mint fails on the chain, or null: the coin's network has to be active on Blockchain Network. */
export function mintFailureOf(c: IdzCoin, networks: readonly ChainNetwork[]): string | null {
  const n = networks.find((x) => x.id === c.networkId);
  if (!n) return "The coin's network is gone from Blockchain Network.";
  if (n.status !== "active") return `${n.name} is inactive on Blockchain Network, so the contract can't be reached. Make the network active, then mint again.`;
  return null;
}
export function mintOf(c: IdzCoin, amount: number, wallet: string, now: number): Mint {
  return { id: `mint-${c.id}-${now}`, coinId: c.id, amount, wallet, tx: txOf(`mint:${c.id}:${now}`), at: now };
}

/** The network a coin is minted on, from Blockchain Network's rows (the samples if the store has none). */
export const networkOfCoin = (c: IdzCoin, networks: readonly ChainNetwork[] = SAMPLE_NETWORKS) => networks.find((n) => n.id === c.networkId) ?? null;

/** A day `n` days before `day`, for samples. */
export const daysBefore = (day: DayKey, n: number) => addDays(day, -n);
/** A number from 0 to 1 for a sample, from its seeds. */
export const roll = (a: number, b = 0, c = 0, d = 0) => mix(a, b, c, d);
/** A seed number from a string. */
export function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
