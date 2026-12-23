// Tokens › Analytics, the page the Figma titles "$IDZ Token" (Super Admin V2 › Token dashboard 182:88152):
// the figures of every Tokens page put together for one period.
//
// Prototype only. Nothing here is a number of its own: Token Deployed and Total Purchase are the ICO
// contracts' deposits (less what came back out, on its day) and sales (the Dashboard's "$IDZ Token
// Dynamics" reads the same, and the ICO list's Deposited Token adds up to it), Total Investor the
// people who bought IDZ in the ICO or a private sale, Airdrop Points the points given; Fund Raising adds the
// ICO, the IEO, the presell campaigns (Products › Campaign) and the private sales in dollars.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey, type DayRange } from "../blog/date-range";
import { airdropsOf, airdropTotalsOf, type Airdrop, type AirdropStore } from "./airdrop";
import { buysOf, figuresOf, icoCampaignsOf, referrersOf, saleEndOf, tokenMovesOf, type IcoStore } from "./ico";
import { SAMPLE_CAMPAIGNS, claimsAt, type Campaign } from "./presell";
import { usdPaidOf, type PrivateSale } from "./private-sale";
import { coinsOf, mintsOf, type CoinsStore } from "./tokens";
import { configsOf, EMPTY_STAKE, rewardDepositsOf, sampleStakesAt, spanMs, SAMPLE_CONFIGS, stakeContractsOf, type StakeStore } from "./stake-admin";
import { ALLOCATIONS, DAY_MS, IEO_ROUNDS, ieoOn, momentOn, USD_RATES } from "./tokens";
import { blockStatusOf, ordinal, type Vesting } from "./team-vesting";
import { type Bucket } from "./dashboard-data";

const startOf = (d: DayKey) => momentOn(d, 0);
const endOf = (d: DayKey) => momentOn(d, 23, 59) + 59_999;
const inRange = (at: number, r: DayRange) => at >= startOf(r.from) && at <= endOf(r.to);

/** What went into the ICO contracts in a range, less what was taken back out in it. */
export function deployedIn(r: DayRange, ico: IcoStore, now: number): number {
  return Math.round(icoCampaignsOf(ico).reduce((n, c) => n + tokenMovesOf(c, ico, now).filter((m) => inRange(m.at, r)).reduce((s, m) => s + m.amount, 0), 0) * 100) / 100;
}

/** IDZ bought in the ICO in a range (every campaign). */
export function purchasedIn(r: DayRange, ico: IcoStore, now: number): number {
  return icoCampaignsOf(ico).reduce((n, c) => n + buysOf(c, now).filter((b) => inRange(b.at, r)).reduce((s, b) => s + b.idz, 0), 0);
}

/** People who bought IDZ in a range: ICO buyers and private sale buyers. */
export function investorsIn(r: DayRange, ico: IcoStore, sales: readonly PrivateSale[], now: number): number {
  const people = new Set<string>();
  for (const c of icoCampaignsOf(ico)) for (const b of buysOf(c, now)) if (inRange(b.at, r)) people.add(`p${b.buyer}`);
  for (const x of sales) if (inRange(x.createdAt, r)) people.add(`s${x.email.toLowerCase()}`);
  return people.size;
}

export type TokenCards = { deployed: number; purchased: number; investors: number; airdropPoints: number };
export function tokenCardsOf(r: DayRange, ctx: { ico: IcoStore; sales: readonly PrivateSale[]; airdrops: readonly Airdrop[]; now: number; today: DayKey }): TokenCards {
  return {
    deployed: deployedIn(r, ctx.ico, ctx.now),
    purchased: purchasedIn(r, ctx.ico, ctx.now),
    investors: investorsIn(r, ctx.ico, ctx.sales, ctx.now),
    airdropPoints: airdropTotalsOf(ctx.airdrops, startOf(r.from), endOf(r.to)).all,
  };
}

/** Total Allocation: the supply shared out (percent of it). */
export const allocationSlicesOf = () => ALLOCATIONS.map((a) => ({ key: a.key, label: a.label, pct: a.pct }));

// ── Fund Raising ───────────────────────────────────────────────────────────────

/** Dollars a presell campaign took in a range: each NFT claimed at its price. */
export function presellUsdIn(c: Campaign, r: DayRange, now: number): number {
  const each = Number(c.price) * (USD_RATES[c.token] ?? 0);
  return claimsAt(c, now).filter((p) => inRange(p.at, r)).length * each;
}

export type FundRaising = { ico: number; ieo: number; campaign: number; privateSale: number };
export function fundRaisingOf(r: DayRange, ctx: { ico: IcoStore; sales: readonly PrivateSale[]; campaigns?: readonly Campaign[]; now: number; today: DayKey }): FundRaising {
  const ico = icoCampaignsOf(ctx.ico).reduce((n, c) => n + buysOf(c, ctx.now).filter((b) => inRange(b.at, r)).reduce((s, b) => s + b.usd, 0), 0);
  let ieo = 0;
  for (let d = r.from; d <= r.to && d <= ctx.today; d = addDays(d, 1)) ieo += ieoOn(d).usd;
  const campaign = (ctx.campaigns ?? SAMPLE_CAMPAIGNS).reduce((n, c) => n + presellUsdIn(c, r, ctx.now), 0);
  const privateSale = ctx.sales.filter((x) => inRange(x.createdAt, r)).reduce((n, x) => n + usdPaidOf(x), 0);
  return { ico: Math.round(ico), ieo: Math.round(ieo), campaign: Math.round(campaign), privateSale: Math.round(privateSale) };
}

/** Fund Raising from Campaign: each presell campaign that took money in the range, largest first. */
export function campaignFundsOf(r: DayRange, now: number, campaigns: readonly Campaign[] = SAMPLE_CAMPAIGNS): { id: string; name: string; usd: number }[] {
  return campaigns
    .map((c) => ({ id: c.id, name: c.name, usd: Math.round(presellUsdIn(c, r, now)) }))
    .filter((x) => x.usd > 0)
    .sort((a, b) => b.usd - a.usd);
}

// ── Staking Overview ───────────────────────────────────────────────────────────

/** Per bucket: people who staked, and IDZ staked. */
export function stakingByBucketOf(buckets: readonly Bucket[], now: number, stake: StakeStore = EMPTY_STAKE): { people: number[]; amount: number[] } {
  const there = new Set(stakeContractsOf(stake).map((c) => c.id));
  const stakes = sampleStakesAt(now, stake).filter((x) => there.has(x.contractId));
  const people: number[] = [];
  const amount: number[] = [];
  for (const b of buckets) {
    const inB = stakes.filter((x) => inRange(x.at, b.range));
    people.push(new Set(inB.map((x) => x.person)).size);
    amount.push(inB.reduce((n, x) => n + x.amount, 0));
  }
  return { people, amount };
}

/** The Dashboard's "$IDZ Token Dynamics", per bucket, from the same records. */
export function tokenDynamicsOf(buckets: readonly Bucket[], ctx: { ico: IcoStore; now: number; today: DayKey }): { deployed: number[]; purchased: number[] } {
  return {
    deployed: buckets.map((b) => deployedIn(b.range, ctx.ico, ctx.now)),
    purchased: buckets.map((b) => purchasedIn(b.range, ctx.ico, ctx.now)),
  };
}

// ── Events ─────────────────────────────────────────────────────────────────────

export type TokenEvent = { id: string; at: number; title: string; with: string };

/** What happens on the token side, from the records: sales opening and ending, lock-ups ending, staking
 *  configs opening and closing, team releases, the IEO, presell campaigns. */
export function tokenEventsOf(ctx: { ico: IcoStore; stake?: StakeStore; vestings: readonly Vesting[]; campaigns?: readonly Campaign[]; networkName: (id: string) => string; now: number }): TokenEvent[] {
  const out: TokenEvent[] = [];
  for (const c of icoCampaignsOf(ctx.ico)) {
    const net = ctx.networkName(c.networkId);
    out.push({ id: `${c.id}-start`, at: c.startAt, title: `${c.name} opens`, with: `ICO · ${net}` });
    out.push({ id: `${c.id}-end`, at: saleEndOf(c), title: `${c.name} ends`, with: `ICO · ${net}` });
    out.push({ id: `${c.id}-lock`, at: c.lockupAt, title: `${c.name} lockup ends`, with: "Buyers can claim their $IDZ" });
  }
  // Several of a kind on one day read as one event.
  const grouped = (items: { at: number; title: string; with: string; id: string }[], many: (n: number) => { title: string; with: string }) => {
    const byDay = new Map<string, typeof items>();
    for (const x of items) {
      const k = new Date(x.at).toISOString().slice(0, 10);
      byDay.set(k, [...(byDay.get(k) ?? []), x]);
    }
    for (const [k, xs] of byDay) out.push(xs.length > 2 ? { id: `${xs[0].id}-day-${k}`, at: xs[0].at, ...many(xs.length) } : xs[0], ...(xs.length > 2 || xs.length === 1 ? [] : xs.slice(1)));
  };
  // The configs on the Stake pages now. One that is Inactive opened if it was open before; it won't close.
  const stake = ctx.stake ?? EMPTY_STAKE;
  const configs = stakeContractsOf(stake).flatMap((c) => configsOf(stake, c.id));
  const real = (cfg: (typeof configs)[number], at: number) => cfg.active || (at <= ctx.now && SAMPLE_CONFIGS.some((x) => x.id === cfg.id));
  const opens = configs.filter((cfg) => real(cfg, cfg.startsAt)).map((cfg) => ({ id: `${cfg.id}-open`, at: cfg.startsAt, title: `${cfg.name} opens`, with: "Stake" }));
  grouped(opens, (n) => ({ title: `${n} stake configs open`, with: "Stake" }));
  const closes = configs.filter((cfg) => cfg.endsAt && real(cfg, cfg.endsAt)).map((cfg) => ({ id: `${cfg.id}-close`, at: cfg.endsAt as number, title: `${cfg.name} stops taking stakes`, with: `Stake · ${spanMs(cfg.lockup) / DAY_MS} days locked` }));
  grouped(closes, (n) => ({ title: `${n} stake configs stop taking stakes`, with: "Stake" }));
  const releases = ctx.vestings.flatMap((v) =>
    v.blocks.flatMap((b, i) => (blockStatusOf(b, ctx.now) === "expired" ? [] : [{ id: `${b.id}-release`, at: b.releaseAt, title: `${ordinal(i + 1)} release for ${v.member.name}`, with: `Team & Advisors · ${v.member.role}` }])),
  );
  grouped(releases, (n) => ({ title: `${n} team and advisor releases`, with: "Team & Advisors" }));
  for (const r of IEO_ROUNDS) out.push({ id: `ieo-${r.from}`, at: momentOn(r.from, 10), title: `${r.name} opens`, with: "IEO" });
  for (const c of ctx.campaigns ?? SAMPLE_CAMPAIGNS) {
    if (c.canceledAt !== null) continue;
    out.push({ id: `${c.id}-drop`, at: momentOn(c.startDay, 10), title: `${c.name} drop opens`, with: "Campaign" });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Events in Today / This Week (Monday to Sunday) / This Month, around `today`. */
export function eventsInOf(events: readonly TokenEvent[], tab: "today" | "week" | "month", today: DayKey): TokenEvent[] {
  let r: DayRange;
  if (tab === "today") r = { from: today, to: today };
  else if (tab === "week") {
    const wd = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    r = { from: addDays(today, -wd), to: addDays(today, 6 - wd) };
  } else r = { from: `${today.slice(0, 7)}-01`, to: monthEnd(today) };
  return events.filter((e) => inRange(e.at, r));
}
function monthEnd(today: DayKey): DayKey {
  let d = `${today.slice(0, 7)}-28`;
  while (addDays(d, 1).slice(0, 7) === today.slice(0, 7)) d = addDays(d, 1);
  return d;
}

// ── IDEEZA's wallet ────────────────────────────────────────────────────────────

/** The network the IEO's tokens were sent from. */
const IEO_NETWORK = "base-sepolia";

/** The IDZ in IDEEZA's wallet on a network: what was minted there, less everything that left it: into the ICO
 *  contracts (net of what came back), the staking reward deposits, the outside airdrop contract, airdrops
 *  IDEEZA users claimed, approved referral rewards, the IEO, private sale and team releases. */
export function treasuryOf(
  networkId: string,
  ctx: { coins: CoinsStore; ico: IcoStore; stake: StakeStore; airdrop: AirdropStore; sales: readonly PrivateSale[]; vestings: readonly Vesting[]; now: number },
): number {
  const minted = coinsOf(ctx.coins)
    .filter((c) => c.networkId === networkId && c.symbol.toUpperCase() === "IDZ")
    .reduce((n, c) => n + mintsOf(ctx.coins, c.id).filter((m) => m.at <= ctx.now).reduce((s, m) => s + m.amount, 0), 0);
  const ico = icoCampaignsOf(ctx.ico)
    .filter((c) => c.networkId === networkId)
    .reduce((n, c) => n + figuresOf(c, ctx.ico, ctx.now).deposited, 0);
  const stake = stakeContractsOf(ctx.stake)
    .filter((c) => c.networkId === networkId)
    .reduce((n, c) => n + rewardDepositsOf(c, ctx.stake, ctx.now).filter((d) => d.token === "IDZ").reduce((s, d) => s + d.amount, 0), 0);
  // People outside IDEEZA claim from the contract; users from IDEEZA's wallet.
  const airdrop =
    (ctx.airdrop.contracts[networkId]?.deposits.reduce((n, d) => n + d.amount, 0) ?? 0) +
    airdropsOf(ctx.airdrop, ctx.now)
      .filter((a) => a.networkId === networkId && a.outside === null && a.claimedAt !== null && a.claimedAt <= ctx.now)
      .reduce((n, a) => n + a.points, 0);
  const referrals = icoCampaignsOf(ctx.ico)
    .filter((c) => c.networkId === networkId && c.lockupAt <= ctx.now)
    .reduce((n, c) => n + referrersOf(c, ctx.ico, ctx.now).filter((r) => r.status === "approved").reduce((s, r) => s + r.earned, 0), 0);
  let ieo = 0;
  if (networkId === IEO_NETWORK) for (const r of IEO_ROUNDS) for (let d = r.from; d <= r.to && momentOn(d, 0) <= ctx.now; d = addDays(d, 1)) ieo += ieoOn(d).tokens;
  const sales = ctx.sales.reduce(
    (n, x) => n + x.releases.filter((r) => r.at <= ctx.now && (r.networkId ?? "base-sepolia") === networkId).reduce((s, r) => s + r.amount, 0),
    0,
  );
  const team = ctx.vestings
    .filter((v) => v.networkId === networkId)
    .reduce((n, v) => n + v.blocks.filter((b) => b.releasedAt !== null && b.releasedAt <= ctx.now).reduce((s, b) => s + b.allocation, 0), 0);
  return Math.round(minted - ico - stake - airdrop - referrals - ieo - sales - team);
}
