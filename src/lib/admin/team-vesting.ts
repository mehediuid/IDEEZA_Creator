// Tokens › Team & Advisors: the IDZ set aside for IDEEZA's team and advisors, released in parts (Figma
// Super Admin V2 › Team & advisor 12858:34660).
//
// Prototype only. A vesting is one person's plan: a wallet on a blockchain and one or more parts ("Add
// Another Vesting"). A part is
//  - Linear: the admin releases it (deposits its IDZ into the vesting contract) on its Release Date; the
//    person can claim from the Cliff Date, a little more each day until the End Date. A part whose cliff has
//    passed before it was released needs a new cliff first.
//  - Simple: released on its Release Date, claimable at once until its End Date.
// A part never released by its End Date has Expired (it can be deleted). The samples: IDEEZA's nine heads
// and three legal advisors (Finance › Payroll), and four outside advisors, each in five (team) or four
// (advisors) equal parts every six months from July 2025, or from the first such day after someone who
// joined later has started. An amount is a person's own and never changes as others join or leave. Names,
// roles and who works here are the payroll's as it stands (Members Manage and Payroll's changes too); the
// parts due after someone's last day are not released.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { mix, personOf } from "./income";
import { BASE_WORLD, employeeIn, EMPLOYEES, monthKeyOf, payOf, type Employee, type World } from "./payroll";
import { addressOf, allocationOf, DAY_MS, momentOn, txOf } from "./tokens";

export const TEAM_ALLOCATION = allocationOf("team");

export type BlockKind = "linear" | "simple";
export const BLOCK_KIND_WORD: Record<BlockKind, string> = { linear: "Linear Vesting", simple: "Simple Vesting" };

export type VestBlock = {
  id: string;
  kind: BlockKind;
  allocation: number;
  releaseAt: number;
  /** Linear only: claims start here. */
  cliffAt: number | null;
  endAt: number;
  releasedAt: number | null;
  /** When the person claimed all of it (a sample's; nothing on this page claims). */
  claimedAt: number | null;
  tx: string | null;
};

export type Member = { id: string; name: string; role: string; kind: "team" | "advisor" };
export type Vesting = { id: string; member: Member; networkId: string; wallet: string; blocks: VestBlock[]; createdAt: number; sample: boolean };

// ── Who can be vested ──────────────────────────────────────────────────────────

const ADVISORS: readonly { person: number; role: string }[] = [
  { person: 83_001, role: "Advisor · Hardware" },
  { person: 83_002, role: "Advisor · Token economics" },
  { person: 83_003, role: "Advisor · Manufacturing" },
  { person: 83_004, role: "Advisor · Growth" },
];

const staffMember = (e: Employee, today: DayKey, w: World): Member => ({ id: e.id, name: e.name, role: payOf(e, monthKeyOf(e.left && e.left < today ? e.left : today), w).role, kind: "team" });

/** Everyone the Team User Name list holds: who works at IDEEZA today, then the outside advisors. */
export function membersOf(today: DayKey, w: World = BASE_WORLD): Member[] {
  const staff = w.employees.filter((e) => e.joined <= today && (!e.left || e.left >= today)).map((e) => staffMember(e, today, w));
  const advisors = ADVISORS.map((a) => ({ id: `adv-${a.person}`, name: personOf(a.person).name, role: a.role, kind: "advisor" as const }));
  return [...staff, ...advisors].sort((a, b) => a.name.localeCompare(b.name));
}

const isHead = (role: string) => role.startsWith("Head of") || ["Operations Manager", "Admin Manager", "Finance Manager", "Support Lead"].includes(role);

// ── The samples ────────────────────────────────────────────────────────────────

const VESTED_ON: DayKey = "2025-06-20";
const FIRST_RELEASE: DayKey = "2025-07-01";
const blockAt = (i: number) => addDays(FIRST_RELEASE, Math.round(i * 182.5));

function sampleVesting(member: Member, joined: DayKey | null, parts: number, total: number, kind: BlockKind, today: DayKey, seed: number): Vesting {
  // Someone who joined later is vested ten days in, and gets their first part on the next release day.
  const on = joined && addDays(joined, 10) > VESTED_ON ? addDays(joined, 10) : VESTED_ON;
  let from = 0;
  while (blockAt(from) < addDays(on, 7)) from++;
  const now = momentOn(today, 23, 59);
  const each = Math.floor(total / parts);
  const blocks: VestBlock[] = Array.from({ length: parts }, (_, i) => {
    const release = blockAt(from + i);
    const releaseAt = momentOn(release, 10);
    const cliffAt = kind === "linear" ? momentOn(addDays(release, 30), 10) : null;
    const endAt = momentOn(addDays(release, kind === "linear" ? 180 : 120), 23, 59);
    // A part is released on its day, except that a few people have one left unreleased (some past its end:
    // Expired; some waiting: "Release Tokens").
    const skipped = (seed % 5 === 1 && i === 1) || (seed % 5 === 3 && i === 2);
    const releasedAt = !skipped && releaseAt <= now ? releaseAt + Math.floor(mix(seed, i, 1) * 3 * 3_600_000) : null;
    const claimAt = releasedAt !== null ? (cliffAt ?? releasedAt) + Math.floor((3 + mix(seed, i, 2) * 40) * DAY_MS) : null;
    return {
      id: `vb-${member.id}-${i + 1}`,
      kind,
      allocation: i === parts - 1 ? total - each * i : each,
      releaseAt,
      cliffAt,
      endAt,
      releasedAt,
      claimedAt: claimAt !== null && claimAt <= now && claimAt <= endAt ? claimAt : null,
      tx: releasedAt !== null ? txOf(`vest:${member.id}:${i}`) : null,
    };
  });
  return { id: `vest-${member.id}`, member, networkId: "base-sepolia", wallet: addressOf(`member:${member.id}`), blocks, createdAt: momentOn(on, 11), sample: true };
}

/** The samples: heads (and the legal advisors on the payroll) in five linear parts, outside advisors in four
 *  simple parts. Who and how much come from what they were hired as, so neither changes later. */
export function sampleVestingsOf(today: DayKey, w: World = BASE_WORLD): Vesting[] {
  const now = momentOn(today, 23, 59);
  const team = EMPLOYEES.filter((e) => isHead(e.startRole) || e.startRole === "Legal Advisor").map((e) => {
    const seed = Number(e.id.replace(/\D/g, ""));
    const total = (isHead(e.startRole) ? 3_000_000 : 800_000) + Math.round(mix(seed, 3) * 10) * 100_000;
    return sampleVesting(staffMember(employeeIn(w, e.id) ?? e, today, w), e.joined, 5, total, "linear", today, seed);
  });
  const advisors = ADVISORS.map((a) =>
    sampleVesting({ id: `adv-${a.person}`, name: personOf(a.person).name, role: a.role, kind: "advisor" }, null, 4, 600_000 + Math.round(mix(a.person, 4) * 8) * 100_000, "simple", today, a.person),
  );
  return [...team, ...advisors].filter((v) => v.createdAt <= now).sort((a, b) => a.member.name.localeCompare(b.member.name));
}

/** A vesting as the payroll has the person now: their name and role, and no part due after their last day. */
function asEmployed(v: Vesting, today: DayKey, w: World): Vesting {
  const e = v.member.kind === "team" ? employeeIn(w, v.member.id) : null;
  if (!e) return v;
  const end = e.left ? momentOn(e.left, 23, 59) : Infinity;
  return { ...v, member: staffMember(e, today, w), blocks: v.blocks.filter((b) => b.releasedAt !== null && b.releasedAt <= end ? true : b.releaseAt <= end) };
}

// ── The admin's record ─────────────────────────────────────────────────────────

export type VestingStore = { v: 1; saved: Record<string, Vesting>; deleted: string[] };
export const VESTING_KEY = "ideeza:admin:tokens:team-vesting";
export const EMPTY_VESTING: VestingStore = { v: 1, saved: {}, deleted: [] };

const isStr = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isDict = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const numOrNull = (x: unknown) => x === null || isNum(x);

function blockIn(x: unknown): VestBlock | null {
  if (!isDict(x)) return null;
  const ok = isStr(x.id) && (x.kind === "linear" || x.kind === "simple") && isNum(x.allocation) && isNum(x.releaseAt) && numOrNull(x.cliffAt) && isNum(x.endAt) && numOrNull(x.releasedAt) && numOrNull(x.claimedAt) && (x.tx === null || isStr(x.tx));
  return ok ? (x as VestBlock) : null;
}
function vestingIn(x: unknown): Vesting | null {
  if (!isDict(x)) return null;
  const m = x.member;
  if (!isDict(m) || !isStr(m.id) || !isStr(m.name) || !isStr(m.role) || (m.kind !== "team" && m.kind !== "advisor")) return null;
  if (!isStr(x.id) || !isStr(x.networkId) || !isStr(x.wallet) || !Array.isArray(x.blocks) || !isNum(x.createdAt)) return null;
  return { ...(x as Vesting), member: m as Member, blocks: x.blocks.map(blockIn).filter((b): b is VestBlock => !!b), sample: x.sample === true };
}

export function vestingStoreOf(raw: unknown): VestingStore {
  if (!isDict(raw) || raw.v !== 1) return EMPTY_VESTING;
  const saved: Record<string, Vesting> = {};
  if (isDict(raw.saved)) for (const [k, v] of Object.entries(raw.saved)) {
    const x = vestingIn(v);
    if (x && x.id === k) saved[k] = x;
  }
  return { v: 1, saved, deleted: Array.isArray(raw.deleted) ? raw.deleted.filter(isStr) : [] };
}

/** Every vesting, newest first. */
export function vestingsOf(s: VestingStore, today: DayKey, w: World = BASE_WORLD): Vesting[] {
  const gone = new Set(s.deleted);
  const samples = sampleVestingsOf(today, w);
  const rows = samples.filter((v) => !gone.has(v.id)).map((v) => s.saved[v.id] ?? v);
  const added = Object.values(s.saved).filter((v) => !samples.some((x) => x.id === v.id) && !gone.has(v.id));
  return [...rows, ...added].map((v) => asEmployed(v, today, w)).sort((a, b) => b.createdAt - a.createdAt || a.member.name.localeCompare(b.member.name));
}
export const withVesting = (s: VestingStore, v: Vesting): VestingStore => ({ ...s, saved: { ...s.saved, [v.id]: v } });

// ── Where each part stands ─────────────────────────────────────────────────────

export type BlockStatus = "claimed" | "not-claimed" | "due" | "upcoming" | "expired";
export const BLOCK_STATUS_WORD: Record<BlockStatus, string> = { claimed: "Claimed", "not-claimed": "Not Claimed", due: "Release Tokens", upcoming: "Upcoming", expired: "Expired" };

export function blockStatusOf(b: VestBlock, now: number): BlockStatus {
  if (b.releasedAt !== null && b.releasedAt <= now) return b.claimedAt !== null && b.claimedAt <= now ? "claimed" : "not-claimed";
  if (now > b.endAt) return "expired";
  return b.releaseAt <= now ? "due" : "upcoming";
}
/** A part that can't change any more: released, or expired. */
export const isLocked = (b: VestBlock, now: number) => ["claimed", "not-claimed", "expired"].includes(blockStatusOf(b, now));
/** Releasing a linear part whose cliff has passed needs a new cliff first. */
export const needsNewCliff = (b: VestBlock, now: number) => b.kind === "linear" && b.cliffAt !== null && b.cliffAt <= now;

export type VestingFigures = { total: number; released: number; next: { at: number; pct: number; block: VestBlock } | null; expired: VestBlock[] };
export function vestingFiguresOf(v: Vesting, now: number): VestingFigures {
  const live = v.blocks.filter((b) => blockStatusOf(b, now) !== "expired");
  const total = live.reduce((n, b) => n + b.allocation, 0);
  const released = v.blocks.filter((b) => b.releasedAt !== null && b.releasedAt <= now).reduce((n, b) => n + b.allocation, 0);
  const waiting = live.filter((b) => b.releasedAt === null).sort((a, b) => a.releaseAt - b.releaseAt)[0] ?? null;
  return {
    total,
    released,
    next: waiting ? { at: waiting.releaseAt, pct: total ? Math.round((waiting.allocation / total) * 100) : 0, block: waiting } : null,
    expired: v.blocks.filter((b) => blockStatusOf(b, now) === "expired"),
  };
}
/** "1st", "2nd", "3rd", "4th"… Release. */
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

export const releasedBlock = (v: Vesting, blockId: string, now: number, newCliff: number | null): Vesting => ({
  ...v,
  blocks: v.blocks.map((b) => (b.id === blockId ? { ...b, cliffAt: newCliff ?? b.cliffAt, releasedAt: now, tx: txOf(`vest-release:${blockId}:${now}`) } : b)),
});
export const withoutBlock = (v: Vesting, blockId: string): Vesting => ({ ...v, blocks: v.blocks.filter((b) => b.id !== blockId) });

/** The team's share of the supply not yet promised to anyone. */
export const teamRoomOf = (rows: readonly Vesting[], now: number, editingId: string | null) =>
  TEAM_ALLOCATION - rows.filter((v) => v.id !== editingId).reduce((n, v) => n + vestingFiguresOf(v, now).total, 0);

// ── Add New Vesting / Edit Vesting ─────────────────────────────────────────────

export type BlockDraft = {
  id: string | null;
  kind: BlockKind;
  allocation: string;
  releaseDay: string;
  releaseTime: string;
  cliffDay: string;
  cliffTime: string;
  endDay: string;
  endTime: string;
};
export type VestingDraft = { memberId: string; networkId: string; wallet: string; blocks: BlockDraft[] };
export const emptyBlock = (kind: BlockKind = "linear"): BlockDraft => ({ id: null, kind, allocation: "", releaseDay: "", releaseTime: "", cliffDay: "", cliffTime: "", endDay: "", endTime: "" });
export const EMPTY_VESTING_DRAFT: VestingDraft = { memberId: "", networkId: "", wallet: "", blocks: [emptyBlock()] };
export const BLOCKS_MAX = 12;

export type BlockProblems = Partial<Record<"allocation" | "releaseDay" | "cliffDay" | "endDay", string>>;
export type VestingProblems = { memberId?: string; networkId?: string; wallet?: string; total?: string; blocks: BlockProblems[] };

export function vestingProblemsOf(
  d: VestingDraft,
  ctx: { rows: readonly Vesting[]; editing: Vesting | null; now: number; momentOf: (day: string, time: string) => number | null },
): VestingProblems {
  const e: VestingProblems = { blocks: [] };
  if (!d.memberId) e.memberId = "Pick who this vesting is for.";
  else if (!ctx.editing && ctx.rows.some((v) => v.member.id === d.memberId)) e.memberId = "This person already has a vesting. Edit theirs instead.";
  if (!d.networkId) e.networkId = "Pick the blockchain.";
  if (!/^0x[0-9a-fA-F]{40}$/.test(d.wallet.trim())) e.wallet = d.wallet.trim() ? "A wallet address: 0x and 40 letters or numbers." : "Type the wallet the tokens go to.";
  let total = 0;
  d.blocks.forEach((b, i) => {
    const p: BlockProblems = {};
    const prev = b.id ? ctx.editing?.blocks.find((x) => x.id === b.id) : null;
    if (prev && isLocked(prev, ctx.now)) {
      total += prev.allocation;
      e.blocks[i] = p;
      return;
    }
    const a = b.allocation.replace(/,/g, "").trim();
    if (!a) p.allocation = "Type how many IDZ.";
    else if (!/^\d+$/.test(a) || Number(a) <= 0) p.allocation = "A whole number of tokens above 0.";
    else total += Number(a);
    const rel = ctx.momentOf(b.releaseDay, b.releaseTime);
    const end = ctx.momentOf(b.endDay, b.endTime);
    if (rel === null) p.releaseDay = "Pick the release day and time.";
    else if (!prev && rel < ctx.now) p.releaseDay = "Pick a moment from now on.";
    if (b.kind === "linear") {
      const cliff = ctx.momentOf(b.cliffDay, b.cliffTime);
      if (cliff === null) p.cliffDay = "Pick the cliff day and time.";
      else if (rel !== null && cliff < rel) p.cliffDay = "The cliff comes on or after the release.";
      if (end !== null && cliff !== null && end <= cliff) p.endDay = "The end comes after the cliff.";
    }
    if (end === null) p.endDay = p.endDay ?? "Pick the end day and time.";
    else if (rel !== null && end <= rel) p.endDay = "The end comes after the release.";
    e.blocks[i] = p;
  });
  const room = teamRoomOf(ctx.rows, ctx.now, ctx.editing?.id ?? null);
  if (total > room) e.total = `The team's share of the supply has ${room.toLocaleString("en-US")} IDZ left.`;
  return e;
}
export const hasVestingProblems = (e: VestingProblems) => !!(e.memberId || e.networkId || e.wallet || e.total || e.blocks.some((b) => Object.keys(b).length));

export function vestingOfDraft(d: VestingDraft, member: Member, prev: Vesting | null, now: number, momentOf: (day: string, time: string) => number | null): Vesting {
  const id = prev?.id ?? `vest-${member.id}-${Math.floor(now / 1000).toString(36)}`;
  const blocks = d.blocks.map((b, i): VestBlock => {
    const old = b.id ? prev?.blocks.find((x) => x.id === b.id) : null;
    if (old && isLocked(old, now)) return old;
    return {
      id: old?.id ?? `${id}-b${i + 1}-${now}`,
      kind: b.kind,
      allocation: Number(b.allocation.replace(/,/g, "").trim()),
      releaseAt: momentOf(b.releaseDay, b.releaseTime) ?? now,
      cliffAt: b.kind === "linear" ? momentOf(b.cliffDay, b.cliffTime) : null,
      endAt: momentOf(b.endDay, b.endTime) ?? now,
      releasedAt: null,
      claimedAt: null,
      tx: null,
    };
  });
  return { id, member, networkId: prev?.networkId ?? d.networkId, wallet: d.wallet.trim(), blocks, createdAt: prev?.createdAt ?? now, sample: prev?.sample ?? false };
}
