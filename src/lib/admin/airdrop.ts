// Tokens › Airdrop: points (and the IDZ they turn into, 1 point = 1 IDZ) given to people (Figma Super Admin
// V2 › Airdrop 207:35653).
//
// Prototype only. An airdrop is one gift of points to one person:
//  - Referral Based Claim: a creator whose invited friend joined asks for their points ("User Active"); the
//    admin approves the request (the list's Approve button), then they claim it within 30 days.
//  - Direct Claim: the admin sends points to IDEEZA users or to people outside IDEEZA ("Manual"). People
//    outside claim from an airdrop contract the admin made and filled with IDZ first.
//  - Campaign: points every entrant of a campaign or hackathon got ("Manual").
// A gift not claimed within 30 days expires. Total Point is every point given; Total Token is what was
// claimed as IDZ.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { LAUNCH } from "./dashboard-data";
import { mix, personOf } from "./income";
import { addressOf, allocationOf, DAY_MS, fieldsOf, momentOn, txOf } from "./tokens";

export const CLAIM_DAYS = 30;
export const AIRDROP_ALLOCATION = allocationOf("airdrop");

export type AirdropKind = "referral" | "direct" | "campaign";
export const KIND_WORD: Record<AirdropKind, string> = { referral: "Referral Based Claim", direct: "Direct Claim", campaign: "Campaign" };
export type GivenBy = "manual" | "user-active";
export const GIVEN_WORD: Record<GivenBy, string> = { manual: "Manual", "user-active": "User Active" };

export type Airdrop = {
  id: string;
  /** Who gets it: an IDEEZA user (a sample person's number) or someone outside IDEEZA. */
  person: number | null;
  outside: { name: string; email: string; phone: string; address: string } | null;
  wallet: string;
  networkId: string;
  title: string;
  kind: AirdropKind;
  givenBy: GivenBy;
  /** Who gave it: "IDEEZA" for a request the system made, the admin's role for one sent by hand. */
  giver: string;
  points: number;
  /** When it was asked for (a request) or sent. */
  at: number;
  /** A request: when the admin approved it; null while it waits. A sent one counts as approved when sent. */
  approvedAt: number | null;
  claimedAt: number | null;
  tx: string;
};

export type AirdropStatus = "pending" | "approved" | "not-claimed" | "claimed" | "expired";
export const AIRDROP_STATUS_WORD: Record<AirdropStatus, string> = { pending: "Waiting for approval", approved: "Approved", "not-claimed": "Not Claim", claimed: "Claimed", expired: "Expired" };

export function airdropStatusOf(a: Airdrop, now: number): AirdropStatus {
  if (a.claimedAt !== null && a.claimedAt <= now) return "claimed";
  if (a.approvedAt === null || a.approvedAt > now) return "pending";
  if (now >= a.approvedAt + CLAIM_DAYS * DAY_MS) return "expired";
  return a.givenBy === "user-active" ? "approved" : "not-claimed";
}

// ── The samples ────────────────────────────────────────────────────────────────

const PEOPLE = 240;
const PERSON_FROM = 62_000;
const REFERRAL_TITLES = ["Friend joined with your link", "Two friends joined with your link", "Referral bonus"];
const DIRECT_TITLES = ["Thank you for your feedback", "Bug report reward", "Top creator of the month", "Community helper reward"];
const CAMPAIGN_TITLES: readonly [DayKey, DayKey, string][] = [
  ["2025-03-01", "2025-03-31", "Seed Sale launch airdrop"],
  ["2025-06-02", "2025-06-30", "Base Sepolia launch airdrop"],
  ["2025-11-14", "2025-11-30", "Vibe Inventing Ethiopia entry"],
  ["2026-03-02", "2026-03-15", "IEO launch airdrop"],
  ["2026-06-01", "2026-06-30", "Sale For Promotion launch"],
  ["2026-10-01", "2026-10-31", "Staking pools launch"],
];
export const walletOfAirdropPerson = (id: number) => addressOf(`person:${id}`);

let cache: { today: DayKey; rows: Airdrop[] } | null = null;
/** Every sample airdrop up to `today`, oldest first. */
export function sampleAirdropsOf(today: DayKey): Airdrop[] {
  if (cache && cache.today === today) return cache.rows;
  const rows: Airdrop[] = [];
  const end = momentOn(today, 23, 59);
  for (let d = LAUNCH; d <= today; d = addDays(d, 1)) {
    const seed = Number(d.replace(/-/g, ""));
    const campaign = CAMPAIGN_TITLES.find(([from, to]) => d >= from && d <= to);
    const n = Math.floor(mix(seed, 1) * 3) + (campaign ? 3 : 0);
    for (let i = 0; i < n; i++) {
      const person = PERSON_FROM + Math.floor(mix(seed, i, 2) * PEOPLE);
      const roll = mix(seed, i, 3);
      const kind: AirdropKind = campaign && i >= n - 3 ? "campaign" : roll < 0.62 ? "referral" : "direct";
      const at = momentOn(d, 9 + Math.floor(mix(seed, i, 4) * 12), Math.floor(mix(seed, i, 5) * 60));
      const points =
        kind === "referral" ? 50 * (1 + Math.floor(mix(seed, i, 6) * 6)) : kind === "direct" ? 100 * (1 + Math.floor(mix(seed, i, 6) * 20)) : 250 * (1 + Math.floor(mix(seed, i, 6) * 4));
      const title = kind === "campaign" ? campaign![2] : kind === "referral" ? REFERRAL_TITLES[Math.floor(mix(seed, i, 7) * REFERRAL_TITLES.length)] : DIRECT_TITLES[Math.floor(mix(seed, i, 7) * DIRECT_TITLES.length)];
      const request = kind === "referral";
      // A request waits a day or two for the admin; the newest few still wait.
      const approvedAt = request ? at + Math.floor((0.5 + mix(seed, i, 8) * 4.5) * DAY_MS) : at;
      const approved = approvedAt <= end ? approvedAt : null;
      // Most people claim within a week; about 1 in 9 never does.
      const claimAt = approved !== null && mix(seed, i, 9) > 0.11 ? approved + Math.floor((0.2 + mix(seed, i, 10) * 9) * DAY_MS) : null;
      rows.push({
        id: `ad-${d}-${i}`,
        person,
        outside: null,
        wallet: walletOfAirdropPerson(person),
        // Before 2 Jun 2025 IDEEZA's only network was Mumbai.
        networkId: d < "2025-06-02" ? "mumbai" : mix(person, 11) < 0.82 ? "base-sepolia" : "amoy",
        title,
        kind,
        givenBy: request ? "user-active" : "manual",
        giver: request ? "IDEEZA" : "Super Admin",
        points,
        at,
        approvedAt: approved,
        claimedAt: claimAt !== null && claimAt <= end ? claimAt : null,
        tx: txOf(`airdrop:${d}:${i}`),
      });
    }
  }
  cache = { today, rows };
  return rows;
}

// ── The admin's record ─────────────────────────────────────────────────────────

export type OutsideContract = { networkId: string; address: string; createdAt: number; deposits: { amount: number; at: number; tx: string }[] };
export type AirdropStore = {
  v: 1;
  /** Airdrops sent here. */
  sent: Airdrop[];
  /** Sample requests approved here: id → when. */
  approved: Record<string, number>;
  /** The airdrop contract for people outside IDEEZA, per network. */
  contracts: Record<string, OutsideContract>;
};
export const AIRDROP_KEY = "ideeza:admin:tokens:airdrop";
export const EMPTY_AIRDROP: AirdropStore = { v: 1, sent: [], approved: {}, contracts: {} };

const isStr = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isDict = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

function airdropIn(x: unknown): Airdrop | null {
  if (!isDict(x)) return null;
  const ok =
    isStr(x.id) && (x.person === null || isNum(x.person)) && isStr(x.wallet) && isStr(x.networkId) && isStr(x.title) && (x.kind === "referral" || x.kind === "direct" || x.kind === "campaign") &&
    (x.givenBy === "manual" || x.givenBy === "user-active") && isStr(x.giver) && isNum(x.points) && isNum(x.at) && (x.approvedAt === null || isNum(x.approvedAt)) &&
    (x.claimedAt === null || isNum(x.claimedAt)) && isStr(x.tx);
  if (!ok) return null;
  const o = x.outside;
  const outside = isDict(o) && isStr(o.name) && isStr(o.email) && isStr(o.phone) && isStr(o.address) ? { name: o.name, email: o.email, phone: o.phone, address: o.address } : null;
  return { ...(x as Airdrop), outside };
}

export function airdropStoreOf(raw: unknown): AirdropStore {
  if (!isDict(raw) || raw.v !== 1) return EMPTY_AIRDROP;
  const approved: Record<string, number> = {};
  if (isDict(raw.approved)) for (const [k, v] of Object.entries(raw.approved)) if (isNum(v)) approved[k] = v;
  const contracts: Record<string, OutsideContract> = {};
  if (isDict(raw.contracts)) for (const [k, v] of Object.entries(raw.contracts)) {
    if (!isDict(v) || !isStr(v.address) || !isNum(v.createdAt) || !Array.isArray(v.deposits)) continue;
    contracts[k] = { networkId: k, address: v.address, createdAt: v.createdAt, deposits: v.deposits.filter((d): d is OutsideContract["deposits"][number] => isDict(d) && isNum(d.amount) && isNum(d.at) && isStr(d.tx)) };
  }
  return { v: 1, sent: Array.isArray(raw.sent) ? raw.sent.map(airdropIn).filter((a): a is Airdrop => !!a) : [], approved, contracts };
}

/** Every airdrop up to `now`, the samples with the admin's approvals, newest first. */
export function airdropsOf(s: AirdropStore, now: number): Airdrop[] {
  const today = fieldsOf(now).day;
  const samples = sampleAirdropsOf(today).map((a) => (a.approvedAt === null && s.approved[a.id] ? { ...a, approvedAt: s.approved[a.id] } : a));
  return [...samples, ...s.sent].filter((a) => a.at <= now).sort((a, b) => b.at - a.at);
}

export type RecipientRow = {
  key: string;
  name: string;
  initials: string;
  email: string;
  outside: boolean;
  wallet: string;
  networkId: string;
  /** Total Token: points claimed as IDZ. */
  tokens: number;
  /** Total Point: every point given. */
  points: number;
  /** The newest airdrop, and whether it waits for the admin. */
  last: Airdrop;
  lastStatus: AirdropStatus;
  airdrops: Airdrop[];
};

const keyOf = (a: Airdrop) => (a.person !== null ? `p${a.person}` : `o${a.wallet.toLowerCase()}`);

/** The list: one row a person, newest airdrop first. */
export function recipientsOf(rows: readonly Airdrop[], now: number): RecipientRow[] {
  const by = new Map<string, RecipientRow>();
  for (const a of rows) {
    const k = keyOf(a);
    let r = by.get(k);
    if (!r) {
      const p = a.person !== null ? personOf(a.person) : null;
      const name = p ? p.name : a.outside?.name ?? "";
      r = {
        key: k,
        name,
        initials: p ? p.initials : name.split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 2).toUpperCase(),
        email: p ? p.email : a.outside?.email ?? "",
        outside: a.person === null,
        wallet: a.wallet,
        networkId: a.networkId,
        tokens: 0,
        points: 0,
        last: a,
        lastStatus: airdropStatusOf(a, now),
        airdrops: [],
      };
      by.set(k, r);
    }
    r.airdrops.push(a);
    r.points += a.points;
    if (airdropStatusOf(a, now) === "claimed") r.tokens += a.points;
  }
  return [...by.values()];
}

export const approvedAirdrop = (s: AirdropStore, a: Airdrop, now: number): AirdropStore =>
  a.id.startsWith("ad-") ? { ...s, approved: { ...s.approved, [a.id]: now } } : { ...s, sent: s.sent.map((x) => (x.id === a.id ? { ...x, approvedAt: now } : x)) };

/** Points given (and claimed) in a range, by kind: Overall Airdrop. */
export function airdropTotalsOf(rows: readonly Airdrop[], from: number, to: number): Record<AirdropKind, number> & { all: number; claimed: number } {
  const t = { referral: 0, direct: 0, campaign: 0, all: 0, claimed: 0 };
  for (const a of rows) {
    if (a.at < from || a.at > to) continue;
    t[a.kind] += a.points;
    t.all += a.points;
    if (a.claimedAt !== null && a.claimedAt <= to) t.claimed += a.points;
  }
  return t;
}

// ── The outside airdrop contract ───────────────────────────────────────────────

export const contractOfNetwork = (s: AirdropStore, networkId: string) => s.contracts[networkId] ?? null;
export const createdContract = (s: AirdropStore, networkId: string, now: number): AirdropStore => ({
  ...s,
  contracts: { ...s.contracts, [networkId]: { networkId, address: addressOf(`airdrop-contract:${networkId}:${now}`), createdAt: now, deposits: [] } },
});
export const depositedContract = (s: AirdropStore, networkId: string, amount: number, now: number): AirdropStore => {
  const c = s.contracts[networkId];
  if (!c) return s;
  return { ...s, contracts: { ...s.contracts, [networkId]: { ...c, deposits: [...c.deposits, { amount, at: now, tx: txOf(`airdrop-deposit:${networkId}:${now}`) }] } } };
};
/** What the outside contract on a network still holds: deposited, less what was sent to people outside. */
export function contractBalanceOf(s: AirdropStore, networkId: string): number {
  const c = s.contracts[networkId];
  if (!c) return 0;
  const deposited = c.deposits.reduce((n, d) => n + d.amount, 0);
  const sent = s.sent.filter((a) => a.person === null && a.networkId === networkId).reduce((n, a) => n + a.points, 0);
  return deposited - sent;
}

// ── Send Airdrops ──────────────────────────────────────────────────────────────

export type SystemCard = { person: number | null; name: string; wallet: string; points: string };
export type OutsideCard = { name: string; email: string; phone: string; address: string; wallet: string; points: string };
export const EMPTY_SYSTEM_CARD: SystemCard = { person: null, name: "", wallet: "", points: "" };
export const EMPTY_OUTSIDE_CARD: OutsideCard = { name: "", email: "", phone: "", address: "", wallet: "", points: "" };
export const CARDS_MAX = 20;
export const POINTS_MAX = 1_000_000;

const WALLET_RE = /^0x[0-9a-fA-F]{40}$/;
const pointsProblem = (t: string) => {
  const v = t.replace(/,/g, "").trim();
  if (!v) return "Type the points.";
  if (!/^\d+$/.test(v) || Number(v) <= 0) return "Whole points above 0.";
  if (Number(v) > POINTS_MAX) return `Up to ${POINTS_MAX.toLocaleString("en-US")} points.`;
  return null;
};

export function systemCardProblemsOf(c: SystemCard): Partial<Record<"name" | "wallet" | "points", string>> {
  const e: Partial<Record<"name" | "wallet" | "points", string>> = {};
  if (c.person === null) e.name = c.name.trim() ? "Pick someone from the list." : "Type a name and pick the person.";
  if (!WALLET_RE.test(c.wallet.trim())) e.wallet = "A wallet address: 0x and 40 letters or numbers.";
  const p = pointsProblem(c.points);
  if (p) e.points = p;
  return e;
}
export function outsideCardProblemsOf(c: OutsideCard): Partial<Record<keyof OutsideCard, string>> {
  const e: Partial<Record<keyof OutsideCard, string>> = {};
  if (!c.name.trim()) e.name = "Type their name.";
  if (!c.email.trim()) e.email = "Type their email address.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) e.email = "An email address like name@example.com.";
  const phone = c.phone.replace(/[\s-]/g, "");
  if (!phone) e.phone = "Type their phone number.";
  else if (!/^\+?\d{7,15}$/.test(phone)) e.phone = "A phone number with the country code.";
  if (!WALLET_RE.test(c.wallet.trim())) e.wallet = "A wallet address: 0x and 40 letters or numbers.";
  const p = pointsProblem(c.points);
  if (p) e.points = p;
  return e;
}

export function sentAirdropsOf(networkId: string, system: readonly SystemCard[], outside: readonly OutsideCard[], now: number): Airdrop[] {
  const base = (i: number) => ({ id: `ad-sent-${now}-${i}`, networkId, kind: "direct" as const, givenBy: "manual" as const, giver: "Super Admin", at: now, approvedAt: now, claimedAt: null, tx: txOf(`airdrop-sent:${now}:${i}`) });
  return [
    ...system.map((c, i) => ({ ...base(i), person: c.person, outside: null, wallet: c.wallet.trim(), title: "Airdrop from IDEEZA", points: Number(c.points.replace(/,/g, "")) })),
    ...outside.map((c, i) => ({
      ...base(system.length + i),
      person: null,
      outside: { name: c.name.trim(), email: c.email.trim(), phone: c.phone.trim(), address: c.address.trim() },
      wallet: c.wallet.trim(),
      title: "Airdrop from IDEEZA",
      points: Number(c.points.replace(/,/g, "")),
    })),
  ];
}

/** The IDEEZA users an airdrop can go to (the Name suggestions): every sample person who got one. */
export function systemPeopleOf(): { person: number; name: string; email: string; wallet: string }[] {
  return Array.from({ length: PEOPLE }, (_, i) => {
    const p = personOf(PERSON_FROM + i);
    return { person: p.id, name: p.name, email: p.email, wallet: walletOfAirdropPerson(p.id) };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
