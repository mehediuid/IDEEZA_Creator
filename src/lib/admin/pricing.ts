// Users › Plan & Pricing and Users › AI Credits (Figma Super Admin V2 › Plan & Pricing - Ai Credits:
// "Pricing Plan" 13544:46037 and "AI Credit System" 13869:99102). Pure: what the admin sees and can
// change about IDEEZA's plans and AI credits, and the checks a change has to pass.
//
// Every starting value is read from the creator side's own tables, so the admin never shows a number
// the app doesn't charge: the four plans (lib/create/plans.ts PLANS, the yearly price `priceOf`), what a
// plan gives (its card's lines, `featuresOf`), the credit packs, the custom amount's rate and limits,
// the plan discounts (lib/create/credit-pricing.ts) and what each piece of AI work costs
// (lib/create/pieces.ts PIECES, OPTIMIZE_COST; lib/create/credits.tsx CONCEPT_COST).
//
// The admin's changes are kept in this browser under ideeza:admin:pricing (Prototype only): what
// creators see and pay doesn't follow them yet.
//
// Where the Figma and IDEEZA part (said to the owner):
// - The plans are IDEEZA's four (Free · Tinkerer · Builder · Disruptor); the Figma's Explorer is an old
//   name. The Figma's "Add New Package" form belongs to an older list (search, 14 sample plans) and the
//   current list has no Add button, so plans are edited, not added; its "Enable Features" part is what
//   Manage features keeps, with the limits IDEEZA really has (credits, published projects, exports,
//   contributors, AI queue, video quality), not the old form's sample groups.
// - Annual is what a year costs (the Edit Plan dialog's $220), with what that comes to a month under it.
// - Base credit rate: the custom amount's rate (CUSTOM_RATE) is the dollar rate. USDT is paid one for
//   one with dollars and IDZ at the one IDZ price (lib/wallet/idz-price.ts), so those two rows follow
//   the dollar rate instead of having their own. Credit packs keep their own prices.
// - AI services: the pieces a build makes (by Quality where it has levels), Optimize and an extra
//   concept picture. Videos cost nothing in IDEEZA, so they have no row.

import { PLANS, YEARLY_OFF, DRAFTS_PER_PROJECT, HIGH_VIDEO_TIER, priceOf, type PlanTier } from "../create/plans";
import { CREDIT_PACKS, CUSTOM_MAX, CUSTOM_MIN, CUSTOM_RATE, VALIDITY_MONTHS, discountFor } from "../create/credit-pricing";
import { OPTIMIZE_COST, PIECES } from "../create/pieces";
import { CONCEPT_COST } from "../create/credits";
import { IDZ_USD_PRICE } from "../wallet/idz-price";

export { type PlanTier };

// ── Numbers in words ─────────────────────────────────────────────────────────

const cents = (n: number) => Math.round(n * 100) / 100;

/** "$8", "$7.50", "$1,234": whole dollars without cents (the Figma's list), else two places. */
export function dollars(n: number): string {
  const c = cents(n);
  const whole = Number.isInteger(c);
  return `$${c.toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** "1,200". */
export const count = (n: number) => n.toLocaleString("en-US");

/** "1 credit" / "15 credits". */
export const creditsWord = (n: number) => `${count(n)} ${n === 1 ? "credit" : "credits"}`;

// ── Plans ────────────────────────────────────────────────────────────────────

export const PLAN_TIERS: readonly PlanTier[] = PLANS.map((p) => p.tier);

/** The AI queue a plan's work waits in (the card's line, Basic → Fast-track). */
export const QUEUES: readonly string[] = PLANS.map((p) => p.queue);

/** Video quality a plan's AI videos come out at (lib/video: 720p on Disruptor only). */
export type VideoQuality = "480p" | "720p";
export const VIDEO_QUALITIES: readonly VideoQuality[] = ["480p", "720p"];

/** What a plan gives that the admin can change (Manage features). */
export type PlanFeatures = {
  /** AI credits: once on Free, every month on a paid plan (owner 2026-11-24). */
  credits: number;
  /** Published projects; drafts are twice this. */
  projects: number;
  exports: number;
  contributors: number;
  queue: string;
  video: VideoQuality;
};

export type Trial = { days: number; label: string };

/** A plan as the admin's list shows it. */
export type AdminPlan = {
  tier: PlanTier;
  name: string;
  tagline: string;
  /** US dollars, billed monthly. */
  monthly: number;
  /** US dollars for a year, billed yearly. */
  annual: number;
  trial: Trial | null;
  popular: boolean;
  features: PlanFeatures;
};

/** What Edit pricing changes. */
export type PlanPricing = Pick<AdminPlan, "name" | "tagline" | "monthly" | "annual" | "trial">;

export const TRIAL_MAX_DAYS = 14;
export const NAME_MAX = 24;
export const TAGLINE_MAX = 40;
export const TRIAL_LABEL_MAX = 24;

function codePlan(tier: PlanTier): AdminPlan {
  const p = PLANS.find((x) => x.tier === tier)!;
  return {
    tier,
    name: p.name,
    tagline: p.tagline,
    monthly: p.monthly,
    annual: priceOf(tier, "yearly").period,
    trial: null,
    popular: !!p.popular,
    features: {
      credits: p.credits,
      projects: p.projects,
      exports: p.exports,
      contributors: p.contributors,
      queue: p.queue,
      video: tier === HIGH_VIDEO_TIER ? "720p" : "480p",
    },
  };
}

/** The yearly price as a share off twelve months ("20% off"), for the Edit dialog's hint. */
export const YEARLY_OFF_WORDS = `${Math.round(YEARLY_OFF * 100)}% off`;

/** What a year costs at the yearly share off (the creator side's `priceOf`). */
export const yearlyAt = (monthly: number) => cents(cents(monthly * (1 - YEARLY_OFF)) * 12);

// ── Credits ──────────────────────────────────────────────────────────────────

/** The currencies credits can be paid in (Base settings). */
export type Currency = "usd" | "usdt" | "idz";
export const CURRENCIES: readonly Currency[] = ["usd", "usdt", "idz"];
export const CURRENCY_WORD: Record<Currency, string> = { usd: "USD", usdt: "USDT", idz: "IDZ Token" };
/** One unit of the currency, as the Figma writes it: "$1 =", "USDT 1 =", "IDZ 1 =". */
export const CURRENCY_UNIT: Record<Currency, string> = { usd: "$1", usdt: "1 USDT", idz: "1 IDZ" };

const IDZ_USD = Number(IDZ_USD_PRICE);

/** Credits one unit of a currency buys at the dollar rate (credits per $1). */
export function creditsPer(currency: Currency, usdRate: number): number {
  return currency === "idz" ? usdRate * IDZ_USD : usdRate;
}

/** "1 credit = $0.0300" / "1 credit = 0.0300 USDT" / "1 credit = 1.1966 IDZ". */
export function perCreditWords(currency: Currency, usdRate: number): string {
  const each = 1 / creditsPer(currency, usdRate);
  const v = each.toFixed(4);
  return currency === "usd" ? `1 credit = $${v}` : `1 credit = ${v} ${currency === "usdt" ? "USDT" : "IDZ"}`;
}

/** "33.33" (two places, no trailing zeros). */
export const rateWords = (n: number) => Number(n.toFixed(2)).toLocaleString("en-US", { maximumFractionDigits: 2 });

/** Why a row follows the dollar rate instead of having its own. */
export const FOLLOWS_WORDS: Record<Exclude<Currency, "usd">, string> = {
  usdt: "Follows the USD rate: USDT is paid one for one with dollars.",
  idz: `Follows the USD rate at the one IDZ price, 1 IDZ = $${IDZ_USD_PRICE}.`,
};

/** The work credits pay for (AI services), each with one price, or one by Quality. */
export type ServiceKey = "3d" | "pcb" | "code" | "wiring" | "assembly" | "optimize" | "concept";
export const SERVICE_KEYS: readonly ServiceKey[] = ["3d", "pcb", "code", "wiring", "assembly", "optimize", "concept"];
export type Quality = "low" | "medium" | "high";
export const QUALITIES: readonly Quality[] = ["low", "medium", "high"];
export const QUALITY_WORD: Record<Quality, string> = { low: "Low", medium: "Medium", high: "High" };

/** A service's price: one for every Quality, or one each. */
export type ServiceCost = { byQuality: false; cost: number } | { byQuality: true; cost: Record<Quality, number> };

export function serviceName(key: ServiceKey): string {
  if (key === "optimize") return "Optimize";
  if (key === "concept") return "Concept picture";
  return PIECES[key].name;
}

export function serviceLine(key: ServiceKey): string {
  if (key === "optimize") return "Makes a piece better: a smaller board, lower power, a print-ready enclosure.";
  if (key === "concept") return "Another picture of a product. Its first picture comes with the product.";
  return PIECES[key].sub;
}

function codeService(key: ServiceKey): ServiceCost {
  if (key === "optimize") return { byQuality: false, cost: OPTIMIZE_COST };
  if (key === "concept") return { byQuality: false, cost: CONCEPT_COST };
  const p = PIECES[key];
  return p.quality ? { byQuality: true, cost: { ...p.price } } : { byQuality: false, cost: p.price.medium };
}

/** What a service costs at a Quality. */
export const costAt = (s: ServiceCost, q: Quality) => (s.byQuality ? s.cost[q] : s.cost);

/** What a whole product costs at a Quality: its pieces (the parts list costs nothing), the first
 *  picture included, as the creator side's `wholeProductCost`. */
export function productCost(services: Record<ServiceKey, ServiceCost>, q: Quality): number {
  return (["3d", "pcb", "code", "wiring", "assembly"] as const).reduce((s, k) => s + costAt(services[k], q), 0);
}

export type PackId = string;

export type AdminPack = {
  id: PackId;
  name: string;
  /** US dollars, before a plan's discount. */
  price: number;
  base: number;
  bonus: number;
  /** Months the bought credits last. */
  validity: number;
  /** Shown on Plan & pricing › Credits. */
  visible: boolean;
};

export const packTotal = (p: Pick<AdminPack, "base" | "bonus">) => p.base + p.bonus;

/** What a credit in the pack costs, for comparing with a custom amount. */
export const perCredit = (p: Pick<AdminPack, "price" | "base" | "bonus">) => p.price / Math.max(1, packTotal(p));

/** The paid plans a credit discount goes with (Free has none). */
export type DiscountTier = Exclude<PlanTier, "free">;
export const DISCOUNT_TIERS: readonly DiscountTier[] = PLAN_TIERS.filter((t): t is DiscountTier => t !== "free");
export type Cycle = "monthly" | "yearly";
export const CYCLES: readonly Cycle[] = ["monthly", "yearly"];
export const CYCLE_WORD: Record<Cycle, string> = { monthly: "Monthly", yearly: "Yearly" };

/** Percent off, whole numbers. */
export type Discounts = Record<DiscountTier, Record<Cycle, number>>;

export type CreditSettings = {
  /** Credits one US dollar buys (a custom amount's rate). */
  usdRate: number;
  custom: { on: boolean; min: number; max: number };
  services: Record<ServiceKey, ServiceCost>;
  packs: { on: boolean; list: AdminPack[]; popular: PackId | null };
  discounts: { on: boolean; table: Discounts };
};

function codeCredits(): CreditSettings {
  const table = {} as Discounts;
  for (const t of DISCOUNT_TIERS) table[t] = { monthly: Math.round(discountFor(t, "monthly") * 100), yearly: Math.round(discountFor(t, "yearly") * 100) };
  const services = {} as Record<ServiceKey, ServiceCost>;
  for (const k of SERVICE_KEYS) services[k] = codeService(k);
  return {
    usdRate: Number((1 / CUSTOM_RATE).toFixed(2)),
    custom: { on: true, min: CUSTOM_MIN, max: CUSTOM_MAX },
    services,
    packs: {
      on: true,
      list: CREDIT_PACKS.map((p) => ({ id: p.id, name: p.name, price: p.price, base: p.base, bonus: p.bonus, validity: VALIDITY_MONTHS, visible: true })),
      popular: CREDIT_PACKS.find((p) => p.popular)?.id ?? null,
    },
    discounts: { on: true, table },
  };
}

// ── The record kept in this browser ──────────────────────────────────────────

export const PRICING_KEY = "ideeza:admin:pricing";

/** Only what the admin changed; everything else is read from the code each time. */
export type AdminPricingStore = {
  v: 1;
  order: PlanTier[] | null;
  /** The plan marked most popular; null = none, undefined = the code's. */
  popular?: PlanTier | null;
  pricing: Partial<Record<PlanTier, PlanPricing>>;
  features: Partial<Record<PlanTier, PlanFeatures>>;
  credits: Partial<CreditSettings>;
};

export const EMPTY_PRICING: AdminPricingStore = { v: 1, order: null, pricing: {}, features: {}, credits: {} };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isTier = (v: unknown): v is PlanTier => typeof v === "string" && (PLAN_TIERS as readonly string[]).includes(v);

/** Read a stored record, keeping only what is well formed. */
export function pricingStoreOf(raw: unknown): AdminPricingStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_PRICING;
  const order = Array.isArray(raw.order) && raw.order.length === PLAN_TIERS.length && raw.order.every(isTier) && new Set(raw.order).size === PLAN_TIERS.length ? (raw.order as PlanTier[]) : null;
  const popular = raw.popular === null ? null : isTier(raw.popular) ? raw.popular : undefined;
  const pick = <T>(o: unknown): Partial<Record<PlanTier, T>> => {
    const out: Partial<Record<PlanTier, T>> = {};
    if (isObj(o)) for (const t of PLAN_TIERS) if (isObj(o[t])) out[t] = o[t] as T;
    return out;
  };
  return { v: 1, order, popular, pricing: pick<PlanPricing>(raw.pricing), features: pick<PlanFeatures>(raw.features), credits: isObj(raw.credits) ? (raw.credits as Partial<CreditSettings>) : {} };
}

/** The four plans, in the order creators see them, with the admin's changes. */
export function plansOf(store: AdminPricingStore): AdminPlan[] {
  const order = store.order ?? [...PLAN_TIERS];
  return order.map((tier) => {
    const base = codePlan(tier);
    const popular = store.popular === undefined ? base.popular : store.popular === tier;
    return { ...base, ...(store.pricing[tier] ?? {}), features: { ...base.features, ...(store.features[tier] ?? {}) }, popular };
  });
}

export function planIn(store: AdminPricingStore, tier: PlanTier): AdminPlan {
  return plansOf(store).find((p) => p.tier === tier)!;
}

/** Credit settings with the admin's changes (each part whole as it was saved). */
export function creditsOf(store: AdminPricingStore): CreditSettings {
  const base = codeCredits();
  const c = store.credits;
  return {
    usdRate: typeof c.usdRate === "number" ? c.usdRate : base.usdRate,
    custom: c.custom ?? base.custom,
    services: { ...base.services, ...(c.services ?? {}) },
    packs: c.packs ?? base.packs,
    discounts: c.discounts ?? base.discounts,
  };
}

/** The order after moving a plan one place up (-1) or down (+1); unchanged at an end. */
export function movePlan(order: readonly PlanTier[], tier: PlanTier, by: -1 | 1): PlanTier[] {
  const i = order.indexOf(tier);
  const j = i + by;
  if (i < 0 || j < 0 || j >= order.length) return [...order];
  const next = [...order];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** The order after dropping `tier` where `before` is (or at the end). */
export function dropPlan(order: readonly PlanTier[], tier: PlanTier, before: PlanTier | null): PlanTier[] {
  const rest = order.filter((t) => t !== tier);
  const at = before ? rest.indexOf(before) : rest.length;
  rest.splice(at < 0 ? rest.length : at, 0, tier);
  return rest;
}

// ── What a plan's card says (Manage features' preview) ───────────────────────

const pct = (n: number) => `${n}%`;

/** The plan card's lines for these features and discounts, in the creator side's own words
 *  (lib/create/plans.ts `featuresOf`): with nothing changed, they are the same lines. */
export function cardLinesOf(tier: PlanTier, f: PlanFeatures, discounts: CreditSettings["discounts"]): string[] {
  const d = tier === "free" || !discounts.on ? null : discounts.table[tier];
  return [
    `${count(f.credits)} AI credits${tier === "free" ? ", once" : " a month"}`,
    f.queue,
    `${count(f.projects)} published ${f.projects === 1 ? "project" : "projects"} · ${count(f.projects * DRAFTS_PER_PROJECT)} drafts`,
    `${count(f.exports)} exports a month`,
    f.contributors === 0 ? "Just you, no contributors" : `${count(f.contributors)} ${f.contributors === 1 ? "contributor" : "contributors"}`,
    ...(d && d.monthly > 0 ? [`${pct(d.monthly)} off credits (${pct(d.yearly)} yearly)`] : []),
    ...(f.video === "720p" ? ["720p AI video"] : []),
  ];
}

export const draftsOf = (projects: number) => projects * DRAFTS_PER_PROJECT;

// ── Checks ───────────────────────────────────────────────────────────────────

/** A typed money amount: digits with up to two places. null when it isn't one. */
export function moneyOf(text: string): number | null {
  const t = text.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

/** A typed whole number. null when it isn't one. */
export function wholeOf(text: string): number | null {
  const t = text.trim().replace(/,/g, "");
  if (!/^\d+$/.test(t)) return null;
  return Number(t);
}

/** A typed rate: up to two places. */
export function rateOf(text: string): number | null {
  const t = text.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

export type PricingForm = { name: string; tagline: string; monthly: string; annual: string; trialOn: boolean; trialDays: string; trialLabel: string };

export function pricingFormOf(p: AdminPlan): PricingForm {
  return {
    name: p.name,
    tagline: p.tagline,
    monthly: String(p.monthly),
    annual: String(p.annual),
    trialOn: !!p.trial,
    trialDays: p.trial ? String(p.trial.days) : String(TRIAL_MAX_DAYS),
    trialLabel: p.trial?.label ?? `${TRIAL_MAX_DAYS}-day trial`,
  };
}

export type PricingErrors = Partial<Record<"name" | "tagline" | "monthly" | "annual" | "trialDays" | "trialLabel", string>>;

/** What stops a plan's pricing from saving; empty when nothing does. Free stays free and has no trial. */
export function pricingErrors(f: PricingForm, tier: PlanTier, plans: readonly AdminPlan[]): PricingErrors {
  const e: PricingErrors = {};
  const name = f.name.trim();
  if (!name) e.name = "Give the plan a name.";
  else if (name.length > NAME_MAX) e.name = `Keep the name to ${NAME_MAX} characters.`;
  else if (plans.some((p) => p.tier !== tier && p.name.trim().toLowerCase() === name.toLowerCase())) e.name = `Another plan is called ${name}.`;
  if (!f.tagline.trim()) e.tagline = "Write the line under the plan's name.";
  else if (f.tagline.trim().length > TAGLINE_MAX) e.tagline = `Keep it to ${TAGLINE_MAX} characters.`;
  if (tier === "free") return e;
  const monthly = moneyOf(f.monthly);
  const annual = moneyOf(f.annual);
  if (monthly === null || monthly <= 0) e.monthly = "Type a price above $0, like 10 or 9.50.";
  else if (monthly > 999) e.monthly = "Keep it under $1,000 a month.";
  if (annual === null || annual <= 0) e.annual = "Type a price above $0, like 96.";
  else if (monthly !== null && monthly > 0 && annual >= monthly * 12) e.annual = `A year should cost less than 12 months: under ${dollars(monthly * 12)}.`;
  if (f.trialOn) {
    const days = wholeOf(f.trialDays);
    if (days === null || days < 1 || days > TRIAL_MAX_DAYS) e.trialDays = `Pick 1 to ${TRIAL_MAX_DAYS} days.`;
    if (!f.trialLabel.trim()) e.trialLabel = "Write what the plan's card says, like 14-day trial.";
    else if (f.trialLabel.trim().length > TRIAL_LABEL_MAX) e.trialLabel = `Keep it to ${TRIAL_LABEL_MAX} characters.`;
  }
  return e;
}

export function pricingFrom(f: PricingForm, tier: PlanTier): PlanPricing {
  const free = tier === "free";
  return {
    name: f.name.trim(),
    tagline: f.tagline.trim(),
    monthly: free ? 0 : (moneyOf(f.monthly) ?? 0),
    annual: free ? 0 : (moneyOf(f.annual) ?? 0),
    trial: !free && f.trialOn ? { days: wholeOf(f.trialDays) ?? TRIAL_MAX_DAYS, label: f.trialLabel.trim() } : null,
  };
}

export type FeatureForm = { credits: string; projects: string; exports: string; contributors: string; queue: string; video: VideoQuality };

export const featureFormOf = (f: PlanFeatures): FeatureForm => ({
  credits: String(f.credits),
  projects: String(f.projects),
  exports: String(f.exports),
  contributors: String(f.contributors),
  queue: f.queue,
  video: f.video,
});

export type FeatureErrors = Partial<Record<"credits" | "projects" | "exports" | "contributors", string>>;

export const FEATURE_MAX = { credits: 1_000_000, projects: 1000, exports: 10_000, contributors: 1000 } as const;

export function featureErrors(f: FeatureForm): FeatureErrors {
  const e: FeatureErrors = {};
  const check = (k: keyof FeatureErrors, min: number, word: string) => {
    const n = wholeOf(f[k]);
    if (n === null) e[k] = `Type a whole number of ${word}.`;
    else if (n < min) e[k] = `At least ${count(min)}.`;
    else if (n > FEATURE_MAX[k]) e[k] = `At most ${count(FEATURE_MAX[k])}.`;
  };
  check("credits", 0, "credits");
  check("projects", 1, "projects");
  check("exports", 0, "exports");
  check("contributors", 0, "contributors");
  return e;
}

export const featuresFrom = (f: FeatureForm): PlanFeatures => ({
  credits: wholeOf(f.credits) ?? 0,
  projects: wholeOf(f.projects) ?? 1,
  exports: wholeOf(f.exports) ?? 0,
  contributors: wholeOf(f.contributors) ?? 0,
  queue: f.queue,
  video: f.video,
});

export const RATE_MAX = 10_000;

export function rateError(text: string): string | null {
  const n = rateOf(text);
  if (n === null) return "Type credits for $1, like 33.33.";
  if (n > RATE_MAX) return `At most ${count(RATE_MAX)} credits for $1.`;
  return null;
}

export const LIMIT_MAX = 10_000_000;

export function limitError(which: "min" | "max", text: string, other: number): string | null {
  const n = wholeOf(text);
  if (n === null || n < 1) return "Type a whole number of credits, 1 or more.";
  if (n > LIMIT_MAX) return `At most ${count(LIMIT_MAX)} credits.`;
  if (which === "min" && n >= other) return `Keep it under the most, ${count(other)}.`;
  if (which === "max" && n <= other) return `Keep it above the least, ${count(other)}.`;
  return null;
}

export const SERVICE_MAX = 1000;

export function serviceCostError(text: string): string | null {
  const n = wholeOf(text);
  if (n === null) return "Type a whole number of credits.";
  if (n > SERVICE_MAX) return `At most ${count(SERVICE_MAX)} credits.`;
  return null;
}

export type PackForm = { name: string; price: string; validity: string; base: string; bonus: string };

export const EMPTY_PACK: PackForm = { name: "", price: "", validity: String(VALIDITY_MONTHS), base: "", bonus: "" };

export const packFormOf = (p: AdminPack): PackForm => ({ name: p.name, price: String(p.price), validity: String(p.validity), base: String(p.base), bonus: p.bonus ? String(p.bonus) : "" });

export type PackErrors = Partial<Record<keyof PackForm, string>>;

export const PACK_NAME_MAX = 20;
export const VALIDITY_MAX = 36;

export function packErrors(f: PackForm, packs: readonly AdminPack[], editing: PackId | null): PackErrors {
  const e: PackErrors = {};
  const name = f.name.trim();
  if (!name) e.name = "Give the pack a name.";
  else if (name.length > PACK_NAME_MAX) e.name = `Keep the name to ${PACK_NAME_MAX} characters.`;
  else if (packs.some((p) => p.id !== editing && p.name.trim().toLowerCase() === name.toLowerCase())) e.name = `There is a pack called ${name} already.`;
  const price = moneyOf(f.price);
  if (price === null || price <= 0) e.price = "Type a price above $0, like 5 or 9.99.";
  else if (price > 1000) e.price = "Keep it under $1,000.";
  const validity = wholeOf(f.validity);
  if (validity === null || validity < 1 || validity > VALIDITY_MAX) e.validity = `Pick 1 to ${VALIDITY_MAX} months.`;
  const base = wholeOf(f.base);
  if (base === null || base < 1) e.base = "Type the credits it gives, 1 or more.";
  else if (base > 1_000_000) e.base = "At most 1,000,000 credits.";
  if (f.bonus.trim()) {
    const bonus = wholeOf(f.bonus);
    if (bonus === null) e.bonus = "Type a whole number, or leave it empty.";
    else if (bonus > 1_000_000) e.bonus = "At most 1,000,000 credits.";
  }
  return e;
}

/** The pack a form makes; a new one takes an id from its name. */
export function packFrom(f: PackForm, packs: readonly AdminPack[], editing: AdminPack | null): AdminPack {
  const name = f.name.trim();
  let id = editing?.id ?? (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pack");
  if (!editing) {
    const taken = new Set(packs.map((p) => p.id));
    const root = id;
    for (let n = 2; taken.has(id); n++) id = `${root}-${n}`;
  }
  return {
    id,
    name,
    price: moneyOf(f.price) ?? 0,
    validity: wholeOf(f.validity) ?? VALIDITY_MONTHS,
    base: wholeOf(f.base) ?? 0,
    bonus: f.bonus.trim() ? (wholeOf(f.bonus) ?? 0) : 0,
    visible: editing?.visible ?? true,
  };
}

/** Credits a form adds up to (the dialog's Total credits box). */
export function formTotal(f: PackForm): number {
  return (wholeOf(f.base) ?? 0) + (f.bonus.trim() ? (wholeOf(f.bonus) ?? 0) : 0);
}

export const DISCOUNT_MAX = 90;

export function discountError(text: string): string | null {
  const n = wholeOf(text);
  if (n === null) return "Type a whole percent, 0 to 90.";
  if (n > DISCOUNT_MAX) return `At most ${DISCOUNT_MAX}%.`;
  return null;
}

/** "100 credits = $2.55 (save $0.45)" at the custom amount's rate: the Figma's preview line. */
export function discountPreview(percent: number, usdRate: number): string {
  const full = 100 / usdRate;
  const paid = full * (1 - percent / 100);
  return percent > 0 ? `100 credits = ${dollars(paid)} (save ${dollars(full - paid)})` : `100 credits = ${dollars(full)}, no discount`;
}

/** Whether people can still buy credits some way: a custom amount, or a pack that shows. */
export function canBuyCredits(c: Pick<CreditSettings, "custom" | "packs">): boolean {
  return c.custom.on || (c.packs.on && c.packs.list.some((p) => p.visible));
}

/** A record with part of the credit settings changed (each part saved whole). */
export function withCredits(s: AdminPricingStore, patch: Partial<CreditSettings>): AdminPricingStore {
  return { ...s, credits: { ...s.credits, ...patch } };
}

/** "$5.00": a pack's price, always with cents (the Figma's pack table). */
export const price2 = (n: number) => `$${cents(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
