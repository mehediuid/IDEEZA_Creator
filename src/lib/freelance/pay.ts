// The payment page in numbers and words (plan B16–B25, E15–E18, D2, F9–F12), pure, so the
// summary, the main button and the Billing Address round trip are tested:
// - which hire the page is for (a proposal, or the job's accepted offer), or why it can't go;
// - the summary: the headline (amount and time), the milestone schedule, the line of what is
//   charged, and an hourly contract's caps (the weekly pick; the monthly cap is the set limit,
//   else rate × weekly hours × 4);
// - the Billing Address the Figma asks for (Email, Country, Postal Code), kept in Settings'
//   billing details: Settings' Address field is "street, city, postcode and country, one per
//   line", so its last lines are the postcode and the country.
// Relative imports only.

import { COUNTRIES, countryCodeOf, countryNameOf } from "../account/countries";
import { durationLabel } from "./catalog";
import { REVIEW_DAYS, monthlyCapOf, perHour, proposalTerms, usd, usd2, weeklyCapOf, withFee } from "./money";
import { currentOffer, hireProblem } from "./rules";
import { FREELANCE_HREF, jobHref, orderHref } from "./routes";
import type { DurationId, FreelanceData, Job, Offer, OfferTerms, Proposal } from "./types";

// ─────────────────────────── which hire ───────────────────────────

export type PaySource = "proposal" | "offer";

export type HireTarget =
  | { ok: true; source: PaySource; job: Job; freelancerId: string; terms: OfferTerms; proposal?: Proposal; offer?: Offer }
  | { ok: false; tone: "empty" | "error"; title: string; body: string; action: { label: string; href: string } };

const OFFER_GONE: Partial<Record<Offer["status"], string>> = {
  pending: "Your offer is still waiting for an answer. You pay once it's accepted.",
  declined: "Your offer was declined, so there is nothing to pay.",
  expired: "Your offer expired without an answer, so there is nothing to pay.",
};

/**
 * The hire this page pays for: from a proposal (`proposalId`), on the proposal's own terms, or
 * without one from the job's accepted offer, on the offer's terms. When it can't go (an unknown
 * id, already hired, a declined proposal, an offer that isn't accepted) it says why and where to go.
 */
export function hireTargetOf(data: FreelanceData, jobId: string, proposalId: string | undefined, now: number): HireTarget {
  const job = data.jobs.find((j) => j.id === jobId);
  if (!job || job.status === "draft") {
    return { ok: false, tone: "error", title: "This job isn't here", body: "It may have been deleted, or the link is wrong.", action: { label: "Back to Job Posts", href: FREELANCE_HREF } };
  }
  const back = { label: "Back to the job", href: jobHref(job.id) };
  if (job.orderId) {
    return { ok: false, tone: "empty", title: "You've already hired for this job", body: "Its order is in Orders.", action: { label: "Go to Order", href: orderHref(job.orderId) } };
  }
  if (proposalId !== undefined) {
    const proposal = data.proposals.find((p) => p.id === proposalId && p.jobId === job.id && p.at <= now);
    if (!proposal) return { ok: false, tone: "error", title: "This proposal isn't here", body: "It may have been withdrawn, or the link is wrong.", action: back };
    const terms = proposalTerms(proposal, job.payType);
    const problem = hireProblem(data, { jobId: job.id, freelancerId: proposal.freelancerId, terms, proposalId: proposal.id, weeklyLimit: 40 });
    if (problem) return { ok: false, tone: "empty", title: "You can't hire from this proposal now", body: problem, action: back };
    return { ok: true, source: "proposal", job, freelancerId: proposal.freelancerId, terms, proposal };
  }
  const offer = currentOffer(job);
  if (!offer || offer.status !== "accepted") {
    const body = (offer && OFFER_GONE[offer.status]) ?? "There's no accepted offer on this job.";
    return { ok: false, tone: "empty", title: "There's no offer to pay", body, action: back };
  }
  const problem = hireProblem(data, { jobId: job.id, freelancerId: offer.freelancerId, terms: offer.terms, offerId: offer.id, weeklyLimit: 40 });
  if (problem) return { ok: false, tone: "empty", title: "There's no offer to pay", body: problem, action: back };
  return { ok: true, source: "offer", job, freelancerId: offer.freelancerId, terms: offer.terms, offer };
}

// ─────────────────────────── hourly limits (B21, B22, E16) ───────────────────────────

export const WEEKLY_PROBLEM = "Enter whole hours a week, from 1 to 168.";
export const MONTHLY_PROBLEM = "Enter a monthly limit, or remove it.";

/** A typed weekly limit: whole hours, 1 to 168 (the order's Change Limit takes the same). */
export function weeklyHoursOf(typed: string): number | null {
  const t = typed.trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 168 ? n : null;
}

// ─────────────────────────── the summary ───────────────────────────

export type PaySummary = {
  /** The headline: "$2,500" · "Fixed-price". */
  amount: string;
  amountLabel: string;
  /** "3 weeks" · "Delivery"; null when the job names no duration. */
  time: string | null;
  timeLabel: string;
  /** Milestone: "1. Schematic + component selection" · "$500". */
  schedule: { title: string; amount: string }[];
  /** What is charged today, or an hourly contract's caps. */
  lines: { label: string; value: string }[];
  /** Cents going into escrow today: the whole fixed price, milestone 1, or nothing (hourly). */
  escrow: number;
  /** Cents charged today: the escrow and the 10% platform fee on top of it (money.ts). */
  charge: number;
  /** The one primary, naming the amount. */
  primary: string;
  /** The note under it (B19, B20, B24). */
  note: string;
};

export type SummaryInput = {
  source: PaySource;
  terms: OfferTerms;
  /** The proposal's delivery ("3 weeks"); unused for an offer. */
  delivery: string;
  /** The job's duration: an offer's Deadline. */
  duration: DurationId | null;
  /** Hourly: the weekly pick (null while a typed one isn't valid) and the monthly limit set. */
  weekly: number | null;
  monthlyLimit: number | null;
};

export const NOTE = {
  fixed: `Full amount funded into escrow. Released after you approve or auto-releases after ${REVIEW_DAYS} days.`,
  milestone: "You'll fund the first milestone now. Each next milestone funds before work begins.",
  hourly: "No upfront payment. Charged weekly for verified hours you approve Mon–Wed, with the 10% platform fee on top.",
} as const;

export const TERMS_LINE = "By continuing, you agree to the IDEEZA Terms & Conditions and IDEEZA AI Product Specific terms.";

/**
 * The summary beside the form. From a proposal it reads as S16–S19 (Fixed · Delivery, First
 * Milestone · Timeline, Rate · Weekly cap); from an offer as O11–O13 (Fixed-price · Deadline,
 * Hourly · Estimate, Milestone · Schedule). The weekly cap and the monthly cap follow the pick
 * (F11, F12); amounts keep their cents where the Figma shows them (F9).
 */
export function paySummaryOf(i: SummaryInput): PaySummary {
  const t = i.terms;
  const offer = i.source === "offer";
  const delivery = i.delivery.trim() || null;
  const deadline = i.duration ? durationLabel(i.duration) : null;

  if (t.payType === "fixed") {
    return {
      amount: usd(t.amount),
      amountLabel: offer ? "Fixed-price" : "Fixed",
      time: offer ? deadline : delivery,
      timeLabel: offer ? "Deadline" : "Delivery",
      schedule: [],
      lines: [{ label: "Charged today", value: usd2(withFee(t.amount)) }],
      escrow: t.amount,
      charge: withFee(t.amount),
      primary: `Confirm & Fund Escrow — ${usd(withFee(t.amount))}`,
      note: NOTE.fixed,
    };
  }

  if (t.payType === "milestone") {
    const first = t.milestones[0]?.amount ?? 0;
    const total = t.milestones.reduce((s, m) => s + m.amount, 0);
    const n = t.milestones.length;
    return {
      amount: offer ? usd(total) : usd2(first),
      amountLabel: offer ? "Milestone" : "First Milestone",
      time: offer ? `${n} ${n === 1 ? "milestone" : "milestones"}` : delivery,
      timeLabel: offer ? "Schedule" : "Timeline",
      schedule: t.milestones.map((m, k) => ({ title: `${k + 1}. ${m.title}`, amount: usd(m.amount) })),
      lines: [{ label: offer ? "Charged today" : "You will be charged", value: usd2(withFee(first)) }],
      escrow: first,
      charge: withFee(first),
      primary: `Fund Milestone 1 — ${usd(withFee(first))}`,
      note: NOTE.milestone,
    };
  }

  const rate = t.rate;
  const w = i.weekly;
  const monthly = w === null ? (i.monthlyLimit === null ? "—" : usd(i.monthlyLimit)) : usd(monthlyCapOf(rate, w, i.monthlyLimit));
  const lines = [{ label: "Monthly cap", value: monthly }];
  if (offer) lines.unshift({ label: `Est. total (${w ?? "—"} hrs)`, value: w === null ? "—" : usd(weeklyCapOf(rate, w)) });
  return {
    amount: perHour(rate),
    amountLabel: offer ? "Hourly" : "Rate",
    time: w === null ? "—" : offer ? `${w} hrs est.` : `${w} hrs/week`,
    timeLabel: offer ? "Estimate" : "Weekly cap",
    schedule: [],
    lines,
    escrow: 0,
    charge: 0,
    primary: "Start Hourly Contract",
    note: NOTE.hourly,
  };
}

/** The wallet's heading for a hire: "Fund escrow for Kurt Bates", "Fund milestone 1 for Sarah Lindqvist". */
export function fundTitleOf(payType: OfferTerms["payType"], name: string, milestone = 1): string {
  return payType === "milestone" ? `Fund milestone ${milestone} for ${name}` : `Fund escrow for ${name}`;
}

// ─────────────────────────── Billing Address (B17, E17) ───────────────────────────

export type BillingAddress = { email: string; country: string; postalCode: string };

/** A postcode as written on a line of its own: a digit somewhere, letters and digits with at most
 *  one space or hyphen, up to 10 characters ("7343", "SW1A 1AA", "94103-1234"). */
const POSTCODE = /^(?=.*\d)(?=.{2,10}$)[A-Za-z0-9]+(?:[ -][A-Za-z0-9]+)?$/;

export const POSTCODE_PROBLEM = "Enter a postal code like 7343 or SW1A 1AA.";

/** Why a typed postal code can't be kept, or null (it is optional). */
export function postalProblem(typed: string): string | null {
  const t = typed.trim();
  return t && !POSTCODE.test(t) ? POSTCODE_PROBLEM : null;
}

function countryOfLine(line: string): string {
  const t = line.trim().toLowerCase();
  return countryCodeOf(line) ?? COUNTRIES.find((c) => c.name.toLowerCase() === t)?.code ?? "";
}

/** Settings' Address as street lines, then (at its end) a postcode line and a country line. */
function splitAddress(address: string): { rest: string[]; country: string; postalCode: string } {
  const rest = address
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  let country = "";
  if (rest.length) {
    country = countryOfLine(rest[rest.length - 1]);
    if (country) rest.pop();
  }
  let postalCode = "";
  if (rest.length && POSTCODE.test(rest[rest.length - 1])) postalCode = rest.pop()!;
  return { rest, country, postalCode };
}

/** The Billing Address from Settings' billing details; an empty email or country is filled from
 *  the signed-in account (its email, and the country it was made in). */
export function billingAddressOf(details: { email: string; address: string }, account: { email: string; country: string } | null): BillingAddress {
  const { country, postalCode } = splitAddress(details.address);
  return {
    email: details.email || account?.email || "",
    country: country || countryCodeOf(account?.country) || "",
    postalCode,
  };
}

/** The billing details with this Billing Address saved into them: the email, and the address's
 *  street lines kept with the postcode and the country written as its last two lines. */
export function billingWithAddress<T extends { email: string; address: string }>(details: T, next: BillingAddress): T {
  const { rest } = splitAddress(details.address);
  const lines = [...rest, next.postalCode.trim(), next.country ? countryNameOf(next.country) : ""].filter(Boolean);
  return { ...details, email: next.email.trim(), address: lines.join("\n") };
}
