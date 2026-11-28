// The freelance money rules (plan › Money and timing rules), in whole cents:
// - IDEEZA's 10% platform fee is added on top of what the creator pays (owner 2026-11-26: "the
//   platform fee is added to the budget, then they pay"): the agreed price goes into escrow and
//   reaches the freelancer in full; the fee is paid with each funding and each weekly charge
//   (the marketplace's 2.5% is a separate rule, lib/market/fee.ts).
// - Fixed: the whole price into escrow at hire. Milestone: milestone 1 at hire, each next one
//   before its work starts. Hourly: nothing upfront, charged weekly for approved hours, up to the
//   weekly limit (and the monthly limit when one is set; else rate × weekly hours × 4).
// - A direct offer is on the job's terms (E04).
// Pure, relative imports.

import type { Freelancer, Job, MilestonePlan, OfferTerms, PayType, Proposal } from "./types";

export const FEE_PCT = 10;
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
/** A delivery waits this long for Approve or Revision, then releases on its own. */
export const REVIEW_DAYS = 14;
/** A direct offer waits this long for an answer. */
export const OFFER_DAYS = 3;
/** An accepted offer is funded within this many days. */
export const FUND_DAYS = 2;
/** The freelancer has this long to answer a cancellation. */
export const CANCEL_ANSWER_DAYS = 3;
/** IDEEZA decides a dispute within this many business days. */
export const DISPUTE_DAYS = 7;

/** "$1,100" for whole dollars, "$162.50" otherwise. */
export function usd(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100);
  const rest = abs % 100;
  const body = `$${whole.toLocaleString("en-US")}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
  return neg ? `−${body}` : body;
}

/** Always two decimals: "$108.00". For lines about exact payouts. */
export function usd2(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const body = `$${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
  return neg ? `−${body}` : body;
}

/** "$42/hr". */
export const perHour = (cents: number): string => `${usd(cents)}/hr`;

/** Dollars typed in a field → cents; null when it isn't a positive amount with at most 2 decimals. */
export function centsOf(typed: string): number | null {
  const t = typed.trim().replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const n = Math.round(Number(t) * 100);
  return n > 0 ? n : null;
}

/** Cents back to what a field shows: 150000 → "1500", 4250 → "42.50". */
export function typedOf(cents: number): string {
  if (!cents) return "";
  return cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);
}

/** IDEEZA's 10% on an amount. */
export const feeOf = (cents: number): number => Math.round((cents * FEE_PCT) / 100);
/** What the creator pays for an amount: the amount and the 10% platform fee on top. */
export const withFee = (cents: number): number => cents + feeOf(cents);

/** An escrow row's line (the row's amount is what left your wallet: the escrow and the fee). */
export const escrowNoteOf = (amount: number): string =>
  `${usd2(amount)} held in escrow until you approve · ${usd2(feeOf(amount))} platform fee (10%)`;

/** A release row's line: the freelancer gets the whole amount (the fee was paid on top). */
export const releaseNoteOf = (amount: number): string => `Freelancer receives the full ${usd2(amount)}`;

export const milestonesTotal = (ms: readonly MilestonePlan[]): number => ms.reduce((s, m) => s + m.amount, 0);

/** The weekly most an hourly contract can cost. */
export const weeklyCapOf = (rate: number, weeklyHours: number): number => rate * weeklyHours;

/** B22: the set monthly limit, else rate × weekly hours × 4. */
export const monthlyCapOf = (rate: number, weeklyHours: number, monthlyLimit: number | null): number =>
  monthlyLimit ?? rate * weeklyHours * 4;

/** Minutes × hourly rate → cents, rounded to the cent. */
export const chargeFor = (minutes: number, rate: number): number => Math.round((minutes * rate) / 60);

/** "2h 40m", "12h", "40m". */
export function hoursText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** "32:00 hrs". */
export function clockHours(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")} hrs`;
}

/** E04: what a direct offer asks — Fixed the job's Max Budget, Hourly the freelancer's own rate,
 *  Milestone the job's milestones. */
export function offerTermsOf(job: Pick<Job, "payType" | "max" | "milestones">, freelancer: Pick<Freelancer, "rate">): OfferTerms {
  if (job.payType === "fixed") return { payType: "fixed", amount: job.max };
  if (job.payType === "hourly") return { payType: "hourly", rate: freelancer.rate };
  return { payType: "milestone", milestones: job.milestones.map((m) => ({ ...m })) };
}

/** The offer's headline amount: the total, or the hourly rate. */
export function termsAmount(t: OfferTerms): number {
  if (t.payType === "fixed") return t.amount;
  if (t.payType === "hourly") return t.rate;
  return milestonesTotal(t.milestones);
}

/** E03's fee box: the amount, IDEEZA's 10% on top, what the creator pays, what the freelancer
 *  receives (the whole amount), and for a milestone offer what is paid now (milestone 1 + fee). */
export function feeBoxOf(t: OfferTerms): { amount: number; fee: number; total: number; gets: number; fundedNow: number | null; payType: PayType } {
  const amount = termsAmount(t);
  return {
    amount,
    fee: feeOf(amount),
    total: withFee(amount),
    gets: amount,
    fundedNow: t.payType === "milestone" ? withFee(t.milestones[0]?.amount ?? 0) : null,
    payType: t.payType,
  };
}

/** What goes into escrow when a hire is funded: the whole fixed price, milestone 1, or nothing. */
export function chargedToday(payType: PayType, price: number, milestones: readonly MilestonePlan[]): number {
  if (payType === "fixed") return price;
  if (payType === "milestone") return milestones[0]?.amount ?? 0;
  return 0;
}

/** A proposal's own terms, as an offer would carry them. */
export function proposalTerms(p: Pick<Proposal, "price" | "milestones">, payType: PayType): OfferTerms {
  if (payType === "fixed") return { payType: "fixed", amount: p.price };
  if (payType === "hourly") return { payType: "hourly", rate: p.price };
  return { payType: "milestone", milestones: p.milestones.map((m) => ({ ...m })) };
}

/** A job's budget as the lists show it: "$1,500 – $2,500", "$30 – $60/hr", or the milestones' total. */
export function budgetText(job: Pick<Job, "payType" | "min" | "max" | "milestones">): string {
  if (job.payType === "milestone") return usd(milestonesTotal(job.milestones));
  const range = job.min && job.max ? (job.min === job.max ? usd(job.min) : `${usd(job.min)} – ${usd(job.max)}`) : job.max ? usd(job.max) : "—";
  return job.payType === "hourly" && range !== "—" ? `${range}/hr` : range;
}

/** A price in the job's pay type: "$2,000" or "$42/hr". */
export const priceText = (payType: PayType, cents: number): string => (payType === "hourly" ? perHour(cents) : usd(cents));

// ─────────────────────────── dates ───────────────────────────

/** Start of the local day. */
export function dayStart(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** "31 Jul 2026". */
export const dateText = (ms: number): string =>
  new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** "26 Jun". */
export const dayMonth = (ms: number): string => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** "Mon, Jun 25, 2026" — the diary's date stepper. */
export const diaryDate = (ms: number): string =>
  new Date(ms).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

/** "2h ago", "3d ago", "just now". */
export function agoText(ms: number, now: number): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return dateText(ms);
}

/** Whole days left until `ms` (0 when it has passed). */
export const daysLeft = (ms: number, now: number): number => Math.max(0, Math.ceil((ms - now) / DAY_MS));

/** Monday 00:00 of the week `ms` falls in. */
export function weekStart(ms: number): number {
  const d = new Date(dayStart(ms));
  const back = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - back);
  return d.getTime();
}

/** `ms` + n local days (DST-safe). */
export function addDays(ms: number, n: number): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + n);
  return d.getTime();
}
