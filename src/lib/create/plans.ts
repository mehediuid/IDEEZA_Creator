// IDEEZA plans and the account's subscription (User Panel V2, "✅ Pricing":
// plan cards 41551:109184, compare table 41551:109392, checkout and
// downgrade flows). Owner decisions 2026-10-13: the Monthly cards are the
// prices (annual is 20% off), the second plan is "Tinkerer" (Explorer stays
// the XP level's name), and no plan ever stands between a project and its
// mint, listing or sale — plans set amounts, never gates.
//
// The subscription's rules:
// - Upgrading (a bigger plan, or monthly → yearly) starts now. It is paid
//   now, less the unused share of what the current period cost.
// - Switching to a smaller plan, yearly → monthly, or cancelling takes effect
//   when the period ends. Nothing is charged and nothing is deleted.
// - At the end of a period a plan renews (auto-renew on) or the scheduled
//   change starts. Payments aren't on, so a renewal is recorded as not
//   charged (testnet demo) rather than pretending money moved.
// - Free's AI credits come ONCE, when the account starts, and never run out of
//   time (owner 2026-11-24: "there is no refill; a free user gets it all one
//   time"). Every paid plan adds its AI credits at the start of each monthly
//   period, counted from the day the plan started; they last until the period
//   ends. `grantDue` names the one grant missing now, `nextCreditsAt` when the
//   next one comes (null on Free).
//
// Pure, relative imports only.

import { addMonths, discountFor, type BillingCycle } from "./credit-pricing";
import type { AppliedCoupon } from "./coupons";

export type PlanTier = "free" | "tinkerer" | "builder" | "disruptor";

export type Plan = {
  tier: PlanTier;
  name: string;
  tagline: string;
  /** US dollars a month, billed monthly. */
  monthly: number;
  credits: number;
  queue: string;
  projects: number;
  exports: number;
  contributors: number;
  popular?: boolean;
};

export const PLANS: readonly Plan[] = [
  // Projects: Free 3 · Tinkerer 5 · Builder 20 · Disruptor 50 (owner, 2026-11-03), and the
  // one allowance that is enforced — a new project past it waits for a bigger plan
  // (upgrade plan decision 2, components/projects/project-limit.tsx).
  { tier: "free", name: "Free", tagline: "Free forever", monthly: 0, credits: 150, queue: "Basic queue", projects: 3, exports: 2, contributors: 0 },
  { tier: "tinkerer", name: "Tinkerer", tagline: "Explore IDEEZA", monthly: 8, credits: 500, queue: "Standard queue, peak waits possible", projects: 5, exports: 5, contributors: 1 },
  { tier: "builder", name: "Builder", tagline: "For building and selling", monthly: 10, credits: 700, queue: "Priority queue", projects: 20, exports: 50, contributors: 20, popular: true },
  { tier: "disruptor", name: "Disruptor", tagline: "For a hardware business", monthly: 20, credits: 1500, queue: "Fast-track queue, shortest waits", projects: 50, exports: 300, contributors: 200 },
];

/** Drafts a plan keeps: twice its projects (owner 2026-12-03, report LSQUG71isiWGrHEKoGwH1v D6).
 *  A project counts toward `projects` only once it is published; until then it is a draft. */
export const DRAFTS_PER_PROJECT = 2;

/** Annual billing takes this share off. */
export const YEARLY_OFF = 0.2;

export function planOf(tier: PlanTier): Plan {
  return PLANS.find((p) => p.tier === tier) as Plan;
}

const pct = (d: number) => `${Math.round(d * 100)}%`;
const count = (v: number) => v.toLocaleString("en-US");

/** Whether a plan's credits come every month (every paid plan) or once (Free, owner 2026-11-24). */
export function creditsMonthly(tier: PlanTier): boolean {
  return tier !== "free";
}

/** A plan's credits in words: "700 AI credits a month", Free "150 AI credits, once". */
export function creditsWordsOf(p: Plan): string {
  return `${count(p.credits)} AI credits${creditsMonthly(p.tier) ? " a month" : ", once"}`;
}

/** 720p AI video comes with Disruptor only (lib/video/types `qualityOpen`). */
export const HIGH_VIDEO_TIER: PlanTier = "disruptor";

/** What a plan gives, as its card lists it. */
export function featuresOf(p: Plan): string[] {
  const discount = discountFor(p.tier, "monthly");
  return [
    creditsWordsOf(p),
    p.queue,
    `${count(p.projects)} published ${p.projects === 1 ? "project" : "projects"} · ${count(p.projects * DRAFTS_PER_PROJECT)} drafts`,
    `${count(p.exports)} exports a month`,
    p.contributors === 0 ? "Just you, no contributors" : `${count(p.contributors)} ${p.contributors === 1 ? "contributor" : "contributors"}`,
    ...(discount > 0 ? [`${pct(discount)} off credits (${pct(discountFor(p.tier, "yearly"))} yearly)`] : []),
    ...(p.tier === HIGH_VIDEO_TIER ? ["720p AI video"] : []),
  ];
}

/** What gets smaller moving from one plan to another: "AI credits: 700 → 500 a month", to Free
 *  "Monthly AI credits: 700 → none" (Free's come once). Empty when nothing does. */
export function lossesOf(from: Plan, to: Plan): string[] {
  const out: string[] = [];
  const queueName = (q: string) => q.split(",")[0].replace(/ queue$/, "");
  const people = (n: number) => (n === 0 ? "none" : count(n));
  if (creditsMonthly(from.tier) && !creditsMonthly(to.tier)) out.push(`Monthly AI credits: ${count(from.credits)} → none`);
  else if (to.credits < from.credits) out.push(`AI credits: ${count(from.credits)} → ${count(to.credits)} a month`);
  if (rank(to.tier) < rank(from.tier) && to.queue !== from.queue) out.push(`AI queue: ${queueName(from.queue)} → ${queueName(to.queue)}`);
  if (to.projects < from.projects) out.push(`Published projects: ${count(from.projects)} → ${count(to.projects)}`);
  if (to.exports < from.exports) out.push(`Exports: ${count(from.exports)} → ${count(to.exports)} a month`);
  if (to.contributors < from.contributors) out.push(`Contributors: ${people(from.contributors)} → ${people(to.contributors)}`);
  const d1 = discountFor(from.tier, "monthly");
  const d2 = discountFor(to.tier, "monthly");
  if (d2 < d1) out.push(`Credit discount: ${pct(d1)} → ${d2 === 0 ? "none" : pct(d2)}`);
  if (from.tier === HIGH_VIDEO_TIER && to.tier !== HIGH_VIDEO_TIER) out.push("720p AI video: 480p only");
  return out;
}

function rank(tier: PlanTier): number {
  return PLANS.findIndex((p) => p.tier === tier);
}
const cents = (n: number) => Math.round(n * 100) / 100;

/** Per month, and what one billing period charges. */
export function priceOf(tier: PlanTier, cycle: BillingCycle): { perMonth: number; period: number } {
  const monthly = planOf(tier).monthly;
  if (cycle === "monthly") return { perMonth: monthly, period: monthly };
  const perMonth = cents(monthly * (1 - YEARLY_OFF));
  return { perMonth, period: cents(perMonth * 12) };
}

export const cycleMonths = (cycle: BillingCycle) => (cycle === "yearly" ? 12 : 1);

// ── the subscription ────────────────────────────────────────────────────

export type PlanOrder = {
  orderId: string;
  ts: number;
  tier: PlanTier;
  cycle: BillingCycle;
  /** Dollars: paid now (a start), or what the period costs (a renewal). */
  amount: number;
  /** "IDZ · demo wallet"; a renewal: "Not charged (testnet demo)". */
  paidWith: string;
  kind: "start" | "renewal";
  /** A start: the new period's price, and the unused time of the plan it
   *  replaced taken off it (`amount` = price − credit). Older orders lack
   *  them; read `price ?? amount`. */
  price?: number;
  credit?: number;
  creditFrom?: PlanTier;
  /** The welcome offer's half off the first payment (lib/account/welcome-offer.ts):
   *  `amount` = price − credit − offer. */
  offer?: number;
  /** A coupon code and what it took off (lib/create/coupons.ts): `amount` =
   *  price − credit − coupon. One discount per order, so never beside `offer`. */
  coupon?: AppliedCoupon;
  /** The wallet's transaction and the address that paid. */
  txHash?: string;
  payer?: string;
};

/** What `startPlan` records of a payment. */
export type PlanPayment = {
  orderId: string;
  amount: number;
  paidWith: string;
  price?: number;
  credit?: number;
  offer?: number;
  coupon?: AppliedCoupon;
  txHash?: string;
  payer?: string;
};

export type Subscription = {
  /** Changes whenever a plan starts: the key monthly credit grants hang on. */
  id: string;
  tier: PlanTier;
  cycle: BillingCycle;
  /** When this plan started: monthly credit periods count from here. */
  startedAt: number;
  /** When the paid period ends; null on Free. */
  renewsAt: number | null;
  /** Off once cancelled: the plan ends at `renewsAt`. */
  autoRenew: boolean;
  /** A change waiting for the period's end: a smaller plan, a cycle, or Free (a cancel). */
  pending: { tier: PlanTier; cycle: BillingCycle } | null;
  orders: PlanOrder[];
};

export function freeSubscription(now: number, id = `sub_${now.toString(36)}`): Subscription {
  return { id, tier: "free", cycle: "monthly", startedAt: now, renewsAt: null, autoRenew: true, pending: null, orders: [] };
}

/** How a plan and cycle stand to the current subscription — what its button says. */
export type Relation = "current" | "upgrade" | "downgrade" | "scheduled";

export function relationOf(sub: Subscription, tier: PlanTier, cycle: BillingCycle): Relation {
  if (sub.pending && sub.pending.tier === tier && (tier === "free" || sub.pending.cycle === cycle)) return "scheduled";
  if (sub.tier === tier && (tier === "free" || sub.cycle === cycle)) return "current";
  if (rank(tier) > rank(sub.tier)) return "upgrade";
  if (rank(tier) < rank(sub.tier)) return "downgrade";
  // Same plan, the other cycle: yearly is a commitment up, monthly one down.
  return cycle === "yearly" ? "upgrade" : "downgrade";
}

/** What an upgrade costs now: the new period, less the unused share of the current one. */
export function quoteUpgrade(sub: Subscription, tier: PlanTier, cycle: BillingCycle, now: number) {
  const price = priceOf(tier, cycle).period;
  let unused = 0;
  if (sub.tier !== "free" && sub.renewsAt !== null && sub.renewsAt > now) {
    const paid = priceOf(sub.tier, sub.cycle).period;
    const span = sub.renewsAt - sub.startedAt;
    unused = span > 0 ? cents((paid * (sub.renewsAt - now)) / span) : 0;
  }
  const due = cents(Math.max(0, price - unused));
  return { price, unused, due, renewsAt: addMonths(now, cycleMonths(cycle)) };
}

/** An upgrade, paid: the new plan starts now. */
export function startPlan(
  sub: Subscription,
  tier: PlanTier,
  cycle: BillingCycle,
  now: number,
  pay: PlanPayment,
): Subscription {
  if (sub.orders.some((o) => o.orderId === pay.orderId)) return sub;
  const order: PlanOrder = {
    orderId: pay.orderId,
    ts: now,
    tier,
    cycle,
    amount: pay.amount,
    paidWith: pay.paidWith,
    kind: "start",
    ...(pay.price !== undefined ? { price: pay.price } : {}),
    ...(pay.credit ? { credit: pay.credit, creditFrom: sub.tier } : {}),
    ...(pay.offer ? { offer: pay.offer } : {}),
    ...(pay.coupon && pay.coupon.amount > 0 ? { coupon: { ...pay.coupon } } : {}),
    ...(pay.txHash ? { txHash: pay.txHash } : {}),
    ...(pay.payer ? { payer: pay.payer } : {}),
  };
  return {
    id: `sub_${pay.orderId}`,
    tier,
    cycle,
    startedAt: now,
    renewsAt: tier === "free" ? null : addMonths(now, cycleMonths(cycle)),
    autoRenew: true,
    pending: null,
    orders: [...sub.orders, order],
  };
}

/** A smaller plan or the monthly cycle, from the end of the period. */
export function scheduleSwitch(sub: Subscription, tier: PlanTier, cycle: BillingCycle): Subscription {
  if (sub.renewsAt === null) return sub;
  return { ...sub, autoRenew: true, pending: { tier, cycle: tier === "free" ? "monthly" : cycle } };
}

/** Cancel: Free from the end of the period. */
export function cancelPlan(sub: Subscription): Subscription {
  if (sub.renewsAt === null) return sub;
  return { ...sub, autoRenew: false, pending: { tier: "free", cycle: "monthly" } };
}

/** Keep the plan after all: the scheduled change or cancel is dropped. */
export function keepPlan(sub: Subscription): Subscription {
  return { ...sub, autoRenew: true, pending: null };
}

/** Every period end up to `now`: a renewal, or the scheduled change starting. */
export function advance(sub: Subscription, now: number): Subscription {
  let s = sub;
  for (let guard = 0; s.renewsAt !== null && s.renewsAt <= now && guard < 240; guard++) {
    const at = s.renewsAt;
    const next = s.pending ?? (s.autoRenew ? { tier: s.tier, cycle: s.cycle } : { tier: "free" as const, cycle: "monthly" as const });
    const fresh = next.tier !== s.tier || next.cycle !== s.cycle;
    const orderId = `renew_${s.id}_${at.toString(36)}`;
    const orders =
      next.tier === "free"
        ? s.orders
        : [
            ...s.orders,
            { orderId, ts: at, tier: next.tier, cycle: next.cycle, amount: priceOf(next.tier, next.cycle).period, paidWith: "Not charged (testnet demo)", kind: "renewal" as const },
          ];
    s = {
      id: fresh ? `sub_${orderId}` : s.id,
      tier: next.tier,
      cycle: next.cycle,
      startedAt: fresh ? at : s.startedAt,
      renewsAt: next.tier === "free" ? null : addMonths(at, cycleMonths(next.cycle)),
      autoRenew: true,
      pending: null,
      orders,
    };
  }
  return s;
}

/** The monthly credit period `now` falls in, counted from the plan's start. */
export function creditPeriod(sub: Subscription, now: number): { index: number; start: number; end: number } {
  let index = 0;
  while (addMonths(sub.startedAt, index + 1) <= now && index < 10_000) index++;
  return { index, start: addMonths(sub.startedAt, index), end: addMonths(sub.startedAt, index + 1) };
}

/** A grant's credits: its period's end, or null for Free's one grant, which never runs out of time. */
export type Grant = { orderId: string; credits: number; plan: string; ts: number; expiresAt: number | null };

/** Free's one grant, whatever the subscription (an account gets it once, ever). */
export const FREE_GRANT_ID = "grant_free";

/** The grant ids a ledger already holds, for `grantDue`. Any Free grant counts as Free's one grant:
 *  ledgers from before 2026-11-24 hold one a month, and those accounts have had theirs. */
export function grantedIdsOf(lines: readonly { reason: string; orderId?: string; pack?: string }[]): Set<string> {
  const ids = new Set<string>();
  const free = planOf("free").name;
  for (const l of lines) {
    if (l.reason !== "grant" || !l.orderId) continue;
    ids.add(l.orderId);
    if (l.pack === free) ids.add(FREE_GRANT_ID);
  }
  return ids;
}

/** The credit grant owed now and not had yet; null when it has it. Free: its one grant, once ever;
 *  a paid plan: this monthly period's. */
export function grantDue(sub: Subscription, granted: ReadonlySet<string>, now: number): Grant | null {
  const plan = planOf(sub.tier);
  if (!creditsMonthly(sub.tier)) {
    return granted.has(FREE_GRANT_ID) ? null : { orderId: FREE_GRANT_ID, credits: plan.credits, plan: plan.name, ts: now, expiresAt: null };
  }
  const period = creditPeriod(sub, now);
  const orderId = `grant_${sub.id}_${period.index}`;
  if (granted.has(orderId)) return null;
  return { orderId, credits: plan.credits, plan: plan.name, ts: now, expiresAt: period.end };
}

/** When the next plan credits come: the monthly period's end on a paid plan that goes on past it;
 *  null on Free (its credits come once) and when the plan turns Free at that end. */
export function nextCreditsAt(sub: Subscription, now: number): number | null {
  if (!creditsMonthly(sub.tier)) return null;
  const end = creditPeriod(sub, now).end;
  const turnsFree = sub.renewsAt !== null && end >= sub.renewsAt && (sub.pending ? sub.pending.tier === "free" : !sub.autoRenew);
  return turnsFree ? null : end;
}
