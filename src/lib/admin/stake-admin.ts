// Tokens › Stake: IDEEZA's staking contracts and their configs, as the admin runs them (Figma Super Admin V2
// › Staking 12969:98184).
//
// Prototype only. The contracts are the creator side's own (`wallet/staking.ts`: IDZ Flexible Pool, IDZ
// Maker Vault, IDZ Community Pool, IDZ Launch Pool, their options shown here as configs), and an older
// pool on Mumbai that ran in 2025. Pausing or blocking one of the creator side's contracts writes the same
// record the creator side reads (`STAKE_ADMIN_KEY`), so creators see it at once; everything else the admin
// changes stays in this browser. The stakes listed are sample people's (the creator side's demo wallet
// keeps its own): each keeps to the option's window and wallet limit, as the creator side does. While a
// contract is paused or blocked nobody stakes, claims or withdraws, and a config made Inactive takes no new
// stake, each from the moment the admin did it.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { contractStatusOf, STAKE_CONTRACTS, type ContractStatus, type StakeAdmin, type StakeOption } from "../wallet/staking";
import { mix, personOf } from "./income";
import { inOffTime, SAMPLE_NETWORKS, type OffTime } from "./chains";
import { addressOf, allocationOf, DAY_MS, fieldsOf, IDZ_PRICE, momentOn, txOf } from "./tokens";

export const STAKING_ALLOCATION = allocationOf("staking");

export type TimeUnit = "year" | "month" | "week" | "day" | "hour" | "minute";
export const TIME_UNITS: readonly TimeUnit[] = ["year", "month", "week", "day", "hour", "minute"];
const UNIT_MS: Record<TimeUnit, number> = { year: 365 * DAY_MS, month: 30 * DAY_MS, week: 7 * DAY_MS, day: DAY_MS, hour: 3_600_000, minute: 60_000 };
const UNIT_WORD: Record<TimeUnit, [string, string]> = { year: ["Year", "Years"], month: ["Month", "Months"], week: ["Week", "Weeks"], day: ["Day", "Days"], hour: ["Hour", "Hours"], minute: ["Minute", "Minutes"] };
export type Span = { n: number; unit: TimeUnit };
export const spanMs = (s: Span) => s.n * UNIT_MS[s.unit];
export const spanWords = (s: Span) => `${s.n} ${UNIT_WORD[s.unit][s.n === 1 ? 0 : 1]}`;
export const unitWord = (u: TimeUnit) => UNIT_WORD[u][0];

export type StakeConfig = {
  id: string;
  contractId: string;
  name: string;
  description: string;
  rewardToken: string;
  aprBps: number;
  interval: Span;
  lockup: Span;
  autoRenewal: boolean;
  grace: Span | null;
  /** Active Stake Config: takes new stakes. */
  active: boolean;
  /** The window it takes stakes in (a sample's; an added one from when it is made). */
  startsAt: number;
  endsAt: number | null;
  createdAt: number;
  /** One of the creator side's options. */
  creator: boolean;
  /** The most IDZ one wallet holds in it (the creator side's own limit; else the contract's). */
  walletLimit?: number;
  /** When the admin had it Inactive (or deleted it): [from, until], the last one open while it is. */
  offs?: OffTime[];
};
/** Whether a config takes new stakes: switched on, and inside its window. */
export const configOpenAt = (x: StakeConfig, now: number) => x.active && now >= x.startsAt && (x.endsAt === null || now < x.endsAt);
/** Switch a config on or off from `now` on. */
export function withConfigActive(x: StakeConfig, active: boolean, now: number): StakeConfig {
  const past = (x.offs ?? []).map(([from, to]): OffTime => [from, to ?? now]);
  return { ...x, active, offs: active ? past : [...past, [now, null]] };
}

export type AdminStakeContract = {
  id: string;
  name: string;
  description: string;
  networkId: string;
  chainId: number;
  stakeToken: string;
  address: string;
  maxPerWallet: number;
  maxAmount: number;
  createdAt: number;
  /** One of the creator side's contracts: its Pause / Block reaches the creator side. */
  creator: boolean;
};

/** The creator side names Amoy "mumbai" (its chain id is Amoy's). */
const CREATOR_NETWORK: Record<string, [string, number]> = { baseSepolia: ["base-sepolia", 84532], mumbai: ["amoy", 80002] };
const DESCRIPTIONS: Record<string, string> = {
  flex: "Short stakes for creators who want their IDZ back soon.",
  vault: "Longer stakes with the highest rewards, for makers who hold.",
  community: "A two-week pool for the IDEEZA community.",
  launch: "The pool that opened staking on IDEEZA.",
  genesis: "IDEEZA's first staking pool, on Mumbai. Closed with the testnet.",
};
const MAX_AMOUNT: Record<string, number> = { flex: 5_000_000, vault: 10_000_000, community: 2_000_000, launch: 3_000_000, genesis: 3_000_000 };

const configOfOption = (contractId: string, o: StakeOption): StakeConfig => ({
  id: o.id,
  contractId,
  name: o.name,
  description: `${o.lockDays} days locked, rewards every ${o.intervalDays === 1 ? "day" : `${o.intervalDays} days`}.`,
  rewardToken: "IDZ",
  aprBps: o.aprBps,
  interval: { n: o.intervalDays, unit: "day" },
  lockup: { n: o.lockDays, unit: "day" },
  autoRenewal: o.graceDays > 0,
  grace: o.graceDays > 0 ? { n: o.graceDays, unit: "day" } : null,
  active: true,
  startsAt: o.startsAt,
  endsAt: o.endsAt,
  createdAt: o.startsAt - DAY_MS,
  creator: true,
  walletLimit: Number(o.walletLimit),
});

/** After IDZ Seed Sale's lockup (31 Jul 2025): until then nobody held IDZ on Mumbai to stake. */
const GENESIS_FROM = momentOn("2025-08-04", 10);
const GENESIS_TO = momentOn("2025-12-31", 23, 59);
export const SAMPLE_STAKE_CONTRACTS: readonly AdminStakeContract[] = [
  ...STAKE_CONTRACTS.map((c) => {
    const [networkId, chainId] = CREATOR_NETWORK[c.network] ?? ["base-sepolia", 84532];
    const first = Math.min(...c.options.map((o) => o.startsAt));
    return {
      id: c.id,
      name: c.name,
      description: DESCRIPTIONS[c.id] ?? "",
      networkId,
      chainId,
      stakeToken: "IDZ",
      address: c.address,
      maxPerWallet: Math.max(...c.options.map((o) => Number(o.walletLimit))),
      maxAmount: MAX_AMOUNT[c.id] ?? 1_000_000,
      createdAt: first - 2 * DAY_MS,
      creator: true,
    };
  }),
  {
    id: "genesis",
    name: "IDZ Genesis Pool",
    description: DESCRIPTIONS.genesis,
    networkId: "mumbai",
    chainId: SAMPLE_NETWORKS.find((n) => n.id === "mumbai")?.chainId ?? 80001,
    stakeToken: "IDZ",
    address: addressOf("stake:genesis"),
    maxPerWallet: 2_000,
    maxAmount: MAX_AMOUNT.genesis,
    createdAt: GENESIS_FROM - 2 * DAY_MS,
    creator: false,
  },
];

export const SAMPLE_CONFIGS: readonly StakeConfig[] = [
  ...STAKE_CONTRACTS.flatMap((c) => c.options.map((o) => configOfOption(c.id, o))),
  {
    id: "genesis-30",
    contractId: "genesis",
    name: "Genesis · 30 days",
    description: "30 days locked, rewards every day.",
    rewardToken: "IDZ",
    aprBps: 2000,
    interval: { n: 1, unit: "day" },
    lockup: { n: 30, unit: "day" },
    autoRenewal: false,
    grace: null,
    active: true,
    startsAt: GENESIS_FROM,
    endsAt: GENESIS_TO,
    createdAt: GENESIS_FROM - DAY_MS,
    creator: false,
  },
  {
    id: "genesis-90",
    contractId: "genesis",
    name: "Genesis · 90 days",
    description: "90 days locked, rewards every week.",
    rewardToken: "IDZ",
    aprBps: 3500,
    interval: { n: 1, unit: "week" },
    lockup: { n: 90, unit: "day" },
    autoRenewal: true,
    grace: { n: 3, unit: "day" },
    active: true,
    startsAt: GENESIS_FROM,
    endsAt: GENESIS_TO,
    createdAt: GENESIS_FROM - DAY_MS,
    creator: false,
  },
];

// ── The admin's record ─────────────────────────────────────────────────────────

export type RewardDeposit = { id: string; contractId: string; token: string; amount: number; at: number; tx: string };
export type StakeStore = {
  v: 1;
  contracts: Record<string, AdminStakeContract>;
  deletedContracts: string[];
  configs: Record<string, StakeConfig>;
  deletedConfigs: string[];
  /** The status of a contract that isn't the creator side's (theirs is in STAKE_ADMIN_KEY), and when each
   *  was paused or blocked. */
  status: Record<string, "paused" | "blocked">;
  offs?: Record<string, OffTime[]>;
  /** The creator side's record of the same for its own contracts, laid over this one (withSharedStatus),
   *  never kept here. */
  sharedOffs?: Record<string, OffTime[]>;
  deposits: RewardDeposit[];
};
export const STAKE_STORE_KEY = "ideeza:admin:tokens:stake";
export const EMPTY_STAKE: StakeStore = { v: 1, contracts: {}, deletedContracts: [], configs: {}, deletedConfigs: [], status: { genesis: "blocked" }, deposits: [] };

const isStr = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isDict = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const isUnit = (x: unknown): x is TimeUnit => typeof x === "string" && (TIME_UNITS as readonly string[]).includes(x);
const spanIn = (x: unknown): Span | null => (isDict(x) && isNum(x.n) && isUnit(x.unit) ? { n: x.n, unit: x.unit } : null);

const offsIn = (x: unknown): OffTime[] => (Array.isArray(x) ? x.filter((o): o is OffTime => Array.isArray(o) && isNum(o[0]) && (o[1] === null || isNum(o[1]))) : []);

function contractIn(x: unknown): AdminStakeContract | null {
  if (!isDict(x)) return null;
  const ok = isStr(x.id) && isStr(x.name) && isStr(x.description) && isStr(x.networkId) && isNum(x.chainId) && isStr(x.stakeToken) && isStr(x.address) && isNum(x.maxPerWallet) && isNum(x.maxAmount) && isNum(x.createdAt);
  return ok ? { ...(x as AdminStakeContract), creator: x.creator === true } : null;
}
function configIn(x: unknown): StakeConfig | null {
  if (!isDict(x)) return null;
  const interval = spanIn(x.interval);
  const lockup = spanIn(x.lockup);
  const ok = isStr(x.id) && isStr(x.contractId) && isStr(x.name) && isStr(x.description) && isStr(x.rewardToken) && isNum(x.aprBps) && interval && lockup && typeof x.autoRenewal === "boolean" && typeof x.active === "boolean" && isNum(x.startsAt) && (x.endsAt === null || isNum(x.endsAt)) && isNum(x.createdAt);
  return ok ? { ...(x as StakeConfig), interval: interval!, lockup: lockup!, grace: spanIn(x.grace), creator: x.creator === true, offs: offsIn(x.offs) } : null;
}

export function stakeStoreOf(raw: unknown): StakeStore {
  if (!isDict(raw) || raw.v !== 1) return EMPTY_STAKE;
  const contracts: Record<string, AdminStakeContract> = {};
  if (isDict(raw.contracts)) for (const [k, v] of Object.entries(raw.contracts)) {
    const c = contractIn(v);
    if (c && c.id === k) contracts[k] = c;
  }
  const configs: Record<string, StakeConfig> = {};
  if (isDict(raw.configs)) for (const [k, v] of Object.entries(raw.configs)) {
    const c = configIn(v);
    if (c && c.id === k) configs[k] = c;
  }
  const status: Record<string, "paused" | "blocked"> = {};
  if (isDict(raw.status)) for (const [k, v] of Object.entries(raw.status)) if (v === "paused" || v === "blocked") status[k] = v;
  return {
    v: 1,
    contracts,
    deletedContracts: Array.isArray(raw.deletedContracts) ? raw.deletedContracts.filter(isStr) : [],
    configs,
    deletedConfigs: Array.isArray(raw.deletedConfigs) ? raw.deletedConfigs.filter(isStr) : [],
    status,
    offs: isDict(raw.offs) ? Object.fromEntries(Object.entries(raw.offs).map(([k, v]) => [k, offsIn(v)])) : {},
    deposits: Array.isArray(raw.deposits)
      ? raw.deposits.filter((d): d is RewardDeposit => isDict(d) && isStr(d.id) && isStr(d.contractId) && isStr(d.token) && isNum(d.amount) && isNum(d.at) && isStr(d.tx))
      : [],
  };
}

export function stakeContractsOf(s: StakeStore): AdminStakeContract[] {
  const gone = new Set(s.deletedContracts);
  const samples = SAMPLE_STAKE_CONTRACTS.filter((c) => !gone.has(c.id)).map((c) => s.contracts[c.id] ?? c);
  const added = Object.values(s.contracts).filter((c) => !SAMPLE_STAKE_CONTRACTS.some((x) => x.id === c.id) && !gone.has(c.id));
  return [...samples, ...added].sort((a, b) => b.createdAt - a.createdAt);
}
export const stakeContractById = (s: StakeStore, id: string) => stakeContractsOf(s).find((c) => c.id === id) ?? null;

export function configsOf(s: StakeStore, contractId: string): StakeConfig[] {
  const gone = new Set(s.deletedConfigs);
  const samples = SAMPLE_CONFIGS.filter((c) => c.contractId === contractId && !gone.has(c.id)).map((c) => s.configs[c.id] ?? c);
  const added = Object.values(s.configs).filter((c) => c.contractId === contractId && !SAMPLE_CONFIGS.some((x) => x.id === c.id) && !gone.has(c.id));
  return [...samples, ...added].sort((a, b) => a.createdAt - b.createdAt);
}

/** Active, Pause or Blocked: the creator side's record for its own contracts, this browser's for the rest. */
export function statusOfContract(c: AdminStakeContract, s: StakeStore, shared: StakeAdmin): ContractStatus {
  if (c.creator) return contractStatusOf(shared, c.id);
  return s.status[c.id] ?? "active";
}
/** The record with the creator side's pauses and blocks laid over it. */
export const withSharedStatus = (s: StakeStore, shared: StakeAdmin): StakeStore => (shared.offs ? { ...s, sharedOffs: shared.offs } : s);
/** The status of a contract that isn't the creator side's, from `now` on. */
export function withOwnStatus(s: StakeStore, id: string, to: ContractStatus, now: number): StakeStore {
  const status = { ...s.status };
  if (to === "active") delete status[id];
  else status[id] = to;
  const was = s.offs?.[id] ?? [];
  const mine: OffTime[] = to === "active" ? was.map(([from, until]) => [from, until ?? now]) : was.some(([, until]) => until === null) ? was : [...was, [now, null]];
  return { ...s, status, offs: { ...s.offs, [id]: mine } };
}
const offsOf = (s: StakeStore, contractId: string): OffTime[] => [...(s.offs?.[contractId] ?? []), ...(s.sharedOffs?.[contractId] ?? [])];
export const CONTRACT_STATUS_WORD: Record<ContractStatus, string> = { active: "Active", paused: "Pause", blocked: "Blocked" };

// ── The stakes (samples) ───────────────────────────────────────────────────────

export type AdminStake = {
  id: string;
  contractId: string;
  configId: string;
  person: number;
  amount: number;
  at: number;
  lockEndsAt: number;
  withdrawnAt: number | null;
  /** The whole reward for the lock-up, and what was claimed. */
  reward: number;
  claimed: number;
  /** The part of what is paid out by now that this person has claimed. */
  claims: number;
  tx: string;
};

export type StakePhase = "locked" | "grace" | "open" | "withdrawn";
export const STAKE_PHASE_WORD: Record<StakePhase, string> = { locked: "Locked", grace: "In grace period", open: "Ready to withdraw", withdrawn: "Withdrawn" };
export function stakePhaseOf(x: AdminStake, cfg: StakeConfig | null, now: number): StakePhase {
  if (x.withdrawnAt !== null && x.withdrawnAt <= now) return "withdrawn";
  if (now < x.lockEndsAt) return "locked";
  if (cfg?.grace && now < x.lockEndsAt + spanMs(cfg.grace)) return "grace";
  return "open";
}

const STAKERS = 420;
const STAKER_FROM = 95_000;
const rewardOf = (amount: number, aprBps: number, lockMs: number) => Math.round(((amount * aprBps) / 10_000) * (lockMs / (365 * DAY_MS)) * 100) / 100;

/** What was claimed by a moment: whole reward intervals gone by, the part of them this person claims (all of
 *  it once withdrawn). */
function claimedBy(x: AdminStake, at: number): number {
  if (x.withdrawnAt !== null && x.withdrawnAt <= at) return x.reward;
  const cfg = SAMPLE_CONFIGS.find((c) => c.id === x.configId);
  if (!cfg) return 0;
  const every = spanMs(cfg.interval);
  const lock = x.lockEndsAt - x.at;
  const gone = Math.floor(Math.max(0, Math.min(at, x.lockEndsAt) - x.at) / every) * every;
  return Math.round(x.reward * Math.min(1, gone / lock) * x.claims * 100) / 100;
}

let plan: { today: DayKey; rows: AdminStake[] } | null = null;
/** Every sample stake up to `today` as it would run were nothing paused, oldest first: a few a day into each
 *  config while it takes stakes. A person puts in no more than the config's wallet limit and the contract's
 *  allow, counting what they still have there. */
function plannedStakes(today: DayKey): AdminStake[] {
  if (plan && plan.today === today) return plan.rows;
  const rows: AdminStake[] = [];
  const end = momentOn(today, 23, 59);
  for (const contract of SAMPLE_STAKE_CONTRACTS) {
    const wants: { cfg: StakeConfig; seed: number; d: DayKey; i: number; at: number }[] = [];
    for (const cfg of SAMPLE_CONFIGS) {
      if (cfg.contractId !== contract.id) continue;
      const first = fieldsOf(cfg.startsAt).day;
      const last = fieldsOf(Math.min(cfg.endsAt ?? end, end)).day;
      for (let d = first; d <= last; d = addDays(d, 1)) {
        const seed = Number(d.replace(/-/g, "")) + cfg.id.length * 7;
        const n = Math.floor(mix(seed, 1, cfg.aprBps) * 4);
        for (let i = 0; i < n; i++) {
          const at = momentOn(d, 9 + Math.floor(mix(seed, i, 2) * 12), Math.floor(mix(seed, i, 3) * 60));
          if (at < cfg.startsAt || (cfg.endsAt !== null && at >= cfg.endsAt) || at > end) continue;
          wants.push({ cfg, seed, d, i, at });
        }
      }
    }
    wants.sort((a, b) => a.at - b.at || (a.cfg.id < b.cfg.id ? -1 : 1));
    const held = new Map<number, AdminStake[]>();
    for (const { cfg, seed, d, i, at } of wants) {
      const limit = Math.min(cfg.walletLimit ?? contract.maxPerWallet, contract.maxPerWallet);
      const first = Math.floor(mix(seed, i, 4) * STAKERS);
      // Someone already at the limit stakes nothing more: the next person does.
      let person = 0;
      let room = 0;
      for (let k = 0; k < 8 && room < 100; k++) {
        person = STAKER_FROM + ((first + k * 37) % STAKERS);
        const mine = (held.get(person) ?? []).filter((x) => x.withdrawnAt === null || x.withdrawnAt > at);
        const inConfig = mine.filter((x) => x.configId === cfg.id).reduce((n, x) => n + x.amount, 0);
        room = Math.min(limit - inConfig, contract.maxPerWallet - mine.reduce((n, x) => n + x.amount, 0));
      }
      if (room < 100) continue;
      const amount = Math.min(room, Math.max(100, Math.round(((0.1 + mix(seed, i, 5) * 0.9) * limit) / 50) * 50));
      const lockEndsAt = at + spanMs(cfg.lockup);
      // Most withdraw within a few days of the lock-up ending; some leave it a few weeks longer.
      const late = mix(seed, i, 6) < 0.85 ? mix(seed, i, 7) * 5 : 20 + mix(seed, i, 7) * 40;
      const row: AdminStake = {
        id: `stk-${cfg.id}-${d}-${i}`,
        contractId: cfg.contractId,
        configId: cfg.id,
        person,
        amount,
        at,
        lockEndsAt,
        withdrawnAt: lockEndsAt + Math.floor((cfg.grace ? spanMs(cfg.grace) : 0) + late * DAY_MS),
        reward: rewardOf(amount, cfg.aprBps, spanMs(cfg.lockup)),
        claimed: 0,
        claims: 0.6 + mix(seed, i, 8) * 0.4,
        tx: txOf(`stake:${cfg.id}:${d}:${i}`),
      };
      rows.push(row);
      held.set(person, [...(held.get(person) ?? []), row]);
    }
  }
  rows.sort((a, b) => a.at - b.at);
  plan = { today, rows };
  return rows;
}

let cache: { s: StakeStore; now: number; rows: AdminStake[] } | null = null;
/** Every sample stake up to `now` as it stands, oldest first: nothing staked, claimed or withdrawn while its
 *  contract was paused or blocked (a withdrawal due then waits until it is Active again), and nothing new
 *  staked in a config while it was Inactive. */
export function sampleStakesAt(now: number, s: StakeStore = EMPTY_STAKE): AdminStake[] {
  if (cache && cache.s === s && cache.now === now) return cache.rows;
  const rows: AdminStake[] = [];
  for (const x of plannedStakes(fieldsOf(now).day)) {
    if (x.at > now) break;
    const offs = offsOf(s, x.contractId);
    if (inOffTime(offs, x.at) || inOffTime(s.configs[x.configId]?.offs, x.at)) continue;
    let out = x.withdrawnAt;
    for (const [from, to] of offs) if (out !== null && out >= from && (to === null || out < to)) out = to === null ? null : to + 3_600_000;
    const row = { ...x, withdrawnAt: out !== null && out <= now ? out : null };
    const held = offs.find(([from, to]) => from <= now && (to === null || now < to));
    rows.push({ ...row, claimed: claimedBy(row, held ? held[0] : now) });
  }
  cache = { s, now, rows };
  return rows;
}
/** The same at the end of a day. */
export const sampleStakesOf = (today: DayKey, s: StakeStore = EMPTY_STAKE) => sampleStakesAt(momentOn(today, 23, 59), s);

export const stakesOfContract = (contractId: string, now: number, s: StakeStore = EMPTY_STAKE) => sampleStakesAt(now, s).filter((x) => x.contractId === contractId);
export const stakerOf = (x: AdminStake) => personOf(x.person);

/** Reward IDZ IDEEZA put into a contract: a sample's at its start (a tenth of its cap), and the admin's. */
export function rewardDepositsOf(c: AdminStakeContract, s: StakeStore, now: number): RewardDeposit[] {
  const sample = SAMPLE_STAKE_CONTRACTS.some((x) => x.id === c.id) ? [{ id: `rd-${c.id}`, contractId: c.id, token: "IDZ", amount: Math.round(c.maxAmount * 0.1), at: c.createdAt + DAY_MS, tx: txOf(`reward-deposit:${c.id}`) }] : [];
  return [...sample, ...s.deposits.filter((d) => d.contractId === c.id)].filter((d) => d.at <= now).sort((a, b) => b.at - a.at);
}

export type ContractFigures = { configs: number; totalStaked: number; currentStaked: number; deposited: number; claimed: number; stakers: number };
export function contractFiguresOf(c: AdminStakeContract, s: StakeStore, now: number): ContractFigures {
  const stakes = stakesOfContract(c.id, now, s);
  return {
    configs: configsOf(s, c.id).length,
    totalStaked: stakes.reduce((n, x) => n + x.amount, 0),
    currentStaked: stakes.filter((x) => x.withdrawnAt === null).reduce((n, x) => n + x.amount, 0),
    deposited: rewardDepositsOf(c, s, now).filter((d) => d.token === "IDZ").reduce((n, d) => n + d.amount, 0),
    claimed: Math.round(stakes.reduce((n, x) => n + x.claimed, 0) * 100) / 100,
    stakers: new Set(stakes.map((x) => x.person)).size,
  };
}
export const configStakedOf = (configId: string, contractId: string, now: number, s: StakeStore = EMPTY_STAKE) =>
  stakesOfContract(contractId, now, s).filter((x) => x.configId === configId && x.withdrawnAt === null).reduce((n, x) => n + x.amount, 0);

/** Display currencies on Stake Details: IDZ, or its worth in dollars and three others (sample rates). */
export const FIAT_PER_USD: Record<string, number> = { USD: 1, AUD: 1.53, GBP: 0.79, CAD: 1.38 };
export const STAKE_CURRENCIES = ["IDZ", "USD", "AUD", "GBP", "CAD"] as const;
export type StakeCurrency = (typeof STAKE_CURRENCIES)[number];
export function inCurrency(idz: number, cur: StakeCurrency): number {
  return cur === "IDZ" ? idz : idz * IDZ_PRICE * FIAT_PER_USD[cur];
}

// ── Forms ──────────────────────────────────────────────────────────────────────

export type ContractDraft = { name: string; description: string; networkId: string; stakeToken: string; maxAmount: string; maxPerWallet: string };
export const EMPTY_CONTRACT_DRAFT: ContractDraft = { name: "", description: "", networkId: "", stakeToken: "", maxAmount: "", maxPerWallet: "" };
export type ContractProblems = Partial<Record<keyof ContractDraft, string>>;
const whole = (t: string) => {
  const v = t.replace(/,/g, "").trim();
  return /^\d+$/.test(v) && Number(v) > 0 ? Number(v) : null;
};

export const draftOfContract = (c: AdminStakeContract): ContractDraft => ({ name: c.name, description: c.description, networkId: c.networkId, stakeToken: c.stakeToken, maxAmount: String(c.maxAmount), maxPerWallet: String(c.maxPerWallet) });

/** The staking share of the supply other contracts haven't capped yet. */
export const stakeRoomOf = (rows: readonly AdminStakeContract[], editingId: string | null) => STAKING_ALLOCATION - rows.filter((c) => c.id !== editingId).reduce((n, c) => n + c.maxAmount, 0);

export function contractProblemsOf(d: ContractDraft, rows: readonly AdminStakeContract[], editing: AdminStakeContract | null, staked: number): ContractProblems {
  const e: ContractProblems = {};
  const name = d.name.trim();
  if (!name) e.name = "Type the contract's name.";
  else if (name.length > 60) e.name = "Up to 60 letters.";
  else if (rows.some((c) => c.id !== editing?.id && c.name.trim().toLowerCase() === name.toLowerCase())) e.name = "Another contract has this name.";
  if (!d.description.trim()) e.description = "Write what the contract is for.";
  else if (d.description.trim().length > 300) e.description = "Up to 300 letters.";
  if (!d.networkId) e.networkId = "Pick the blockchain.";
  if (!d.stakeToken) e.stakeToken = "Pick the token people stake.";
  const max = whole(d.maxAmount);
  const per = whole(d.maxPerWallet);
  if (!d.maxAmount.trim()) e.maxAmount = "Type the most tokens the contract holds.";
  else if (max === null) e.maxAmount = "A whole number of tokens above 0.";
  else if (max > stakeRoomOf(rows, editing?.id ?? null)) e.maxAmount = `The staking share of the supply leaves room for ${stakeRoomOf(rows, editing?.id ?? null).toLocaleString("en-US")}.`;
  else if (editing && max < staked) e.maxAmount = `${staked.toLocaleString("en-US")} are staked now. Type that or more.`;
  if (!d.maxPerWallet.trim()) e.maxPerWallet = "Type the most one wallet can stake.";
  else if (per === null) e.maxPerWallet = "A whole number of tokens above 0.";
  else if (max !== null && per > max) e.maxPerWallet = "One wallet can stake up to the contract's most, not more.";
  return e;
}

export function contractOfDraft(d: ContractDraft, prev: AdminStakeContract | null, chainId: number, now: number): AdminStakeContract {
  const id = prev?.id ?? `stake-${Math.floor(now / 1000).toString(36)}`;
  return {
    id,
    name: d.name.trim(),
    description: d.description.trim(),
    networkId: prev?.networkId ?? d.networkId,
    chainId: prev?.chainId ?? chainId,
    stakeToken: prev?.stakeToken ?? d.stakeToken,
    address: prev?.address ?? addressOf(`stake:${id}`),
    maxPerWallet: Number(d.maxPerWallet.replace(/,/g, "")),
    maxAmount: Number(d.maxAmount.replace(/,/g, "")),
    createdAt: prev?.createdAt ?? now,
    creator: prev?.creator ?? false,
  };
}

export type ConfigDraft = {
  name: string;
  description: string;
  rewardToken: string;
  apr: string;
  intervalN: string;
  intervalUnit: TimeUnit | "";
  lockN: string;
  lockUnit: TimeUnit | "";
  autoRenewal: boolean;
  graceN: string;
  graceUnit: TimeUnit | "";
  active: boolean;
};
export const EMPTY_CONFIG_DRAFT: ConfigDraft = { name: "", description: "", rewardToken: "", apr: "", intervalN: "", intervalUnit: "", lockN: "", lockUnit: "", autoRenewal: false, graceN: "", graceUnit: "", active: true };
export type ConfigProblems = Partial<Record<keyof ConfigDraft, string>>;

export function configProblemsOf(d: ConfigDraft, siblings: readonly StakeConfig[], editingId: string | null): ConfigProblems {
  const e: ConfigProblems = {};
  const name = d.name.trim();
  if (!name) e.name = "Type the config's name.";
  else if (name.length > 60) e.name = "Up to 60 letters.";
  else if (siblings.some((c) => c.id !== editingId && c.name.trim().toLowerCase() === name.toLowerCase())) e.name = "This contract has a config with this name.";
  if (!d.description.trim()) e.description = "Write what the config is for.";
  else if (d.description.trim().length > 300) e.description = "Up to 300 letters.";
  if (editingId) return e;
  if (!d.rewardToken) e.rewardToken = "Pick the token rewards are paid in.";
  const apr = d.apr.replace("%", "").trim();
  if (!apr) e.apr = "Type the yearly reward in percent.";
  else if (!/^\d+(\.\d{1,2})?$/.test(apr) || Number(apr) <= 0 || Number(apr) > 500) e.apr = "A percent above 0, up to 500.";
  const span = (n: string, u: TimeUnit | "", key: "intervalN" | "lockN" | "graceN", what: string) => {
    if (!n.trim()) e[key] = `Type the ${what}.`;
    else if (!/^\d+$/.test(n.trim()) || Number(n) <= 0) e[key] = "A whole number above 0.";
    else if (!u) e[key] = "Pick the unit.";
  };
  span(d.intervalN, d.intervalUnit, "intervalN", "reward interval");
  span(d.lockN, d.lockUnit, "lockN", "lockup period");
  if (d.autoRenewal) span(d.graceN, d.graceUnit, "graceN", "grace period");
  if (!e.intervalN && !e.lockN && d.intervalUnit && d.lockUnit && spanMs({ n: Number(d.intervalN), unit: d.intervalUnit }) > spanMs({ n: Number(d.lockN), unit: d.lockUnit }))
    e.intervalN = "Rewards come at least once in the lockup: the interval is the lockup or shorter.";
  return e;
}

export function configOfDraft(d: ConfigDraft, contractId: string, prev: StakeConfig | null, now: number): StakeConfig {
  if (prev) return { ...prev, name: d.name.trim(), description: d.description.trim() };
  return {
    id: `cfg-${Math.floor(now / 1000).toString(36)}`,
    contractId,
    name: d.name.trim(),
    description: d.description.trim(),
    rewardToken: d.rewardToken,
    aprBps: Math.round(Number(d.apr.replace("%", "").trim()) * 100),
    interval: { n: Number(d.intervalN), unit: d.intervalUnit as TimeUnit },
    lockup: { n: Number(d.lockN), unit: d.lockUnit as TimeUnit },
    autoRenewal: d.autoRenewal,
    grace: d.autoRenewal ? { n: Number(d.graceN), unit: d.graceUnit as TimeUnit } : null,
    active: d.active,
    startsAt: now,
    endsAt: null,
    createdAt: now,
    creator: false,
  };
}

export const aprWords = (bps: number) => `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 2)}%`;
/** Why a config can't be deleted, or null: stakes are still in it. */
export const configDeleteHoldOf = (staked: number): string | null => (staked > 0 ? "People still have IDZ staked in this config. Make it Inactive instead." : null);
/** Why a contract can't be deleted, or null: stakes are still in it, or it is one the creator side shows. */
export function contractDeleteHoldOf(c: AdminStakeContract, f: ContractFigures): string | null {
  if (f.currentStaked > 0) return "People still have IDZ staked in this contract. Block it instead.";
  if (c.creator) return "Creators see this contract in their wallet. Block it instead.";
  return null;
}
