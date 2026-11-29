// The job page's words and derived facts (plan B01–B07, E02–E14): the one proposal count, the
// Status filter, a direct offer's line, its banner and date row, and the button that funds it.
// Pure, so the job page, Browse Freelancers and node:test read one copy.
//
// Relative imports only.

import { PAY_LABEL, durationLabel } from "./catalog";
import { dateText, dayMonth, perHour, termsAmount, usd, withFee } from "./money";
import type { DurationId, Offer, OfferTerms, PayType, Proposal, ProposalStatus } from "./types";

export type ProposalFilter = "all" | ProposalStatus;

/** B04's Status filter. All leaves out declined cards (B07: Decline hides the card). */
export const PROPOSAL_FILTERS: readonly { value: ProposalFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "declined", label: "Declined" },
  { value: "hired", label: "Hired" },
];

export function filterProposals(list: readonly Proposal[], filter: ProposalFilter): Proposal[] {
  return list.filter((p) => (filter === "all" ? p.status !== "declined" : p.status === filter));
}

/** F6: the one proposal count the job shows everywhere (the Proposals heading, Job Overview):
 *  every proposal that has arrived and isn't declined — the cards under All. */
export const proposalCount = (arrived: readonly Proposal[]): number => filterProposals(arrived, "all").length;

/** "$2,500" or "$45/hr": what an offer asks. */
export const termsMoney = (t: OfferTerms): string => (t.payType === "hourly" ? perHour(t.rate) : usd(termsAmount(t)));

/** E08: "$2,500 · Fixed Price · 1-3 months" (the duration only when the job names one). */
export function offerLine(t: OfferTerms, duration: DurationId | null): string {
  return [termsMoney(t), PAY_LABEL[t.payType], duration ? durationLabel(duration) : null].filter(Boolean).join(" · ");
}

/** E13: the accepted offer's primary, naming what happens and what it costs: what the payment
 *  page will charge, so the escrow plus the 10% platform fee (as the payment page's own primary). */
export function fundLabel(t: OfferTerms): string {
  if (t.payType === "hourly") return "Start Hourly Contract";
  if (t.payType === "milestone") return `Fund Milestone 1 — ${usd(withFee(t.milestones[0]?.amount ?? 0))}`;
  return `Fund Escrow — ${usd(withFee(t.amount))}`;
}

/** E02: the Send Offer note in the job's pay-type words. */
export function offerNote(payType: PayType, name: string): string {
  const head = `These are the terms from your job post — ${name} can only accept or decline them.`;
  if (payType === "hourly") return `${head} No upfront payment; you are charged weekly for approved hours. The offer expires in 3 days.`;
  if (payType === "milestone") return `${head} You fund milestone 1 after acceptance. The offer expires in 3 days.`;
  return `${head} Nothing is charged until they accept, and the offer expires in 3 days.`;
}

/** E04's money row in Send Offer: Budget for a fixed or milestone offer, Rate for hourly. */
export function offerMoneyRow(t: OfferTerms): [string, string] {
  return [t.payType === "hourly" ? "Rate" : "Budget", termsMoney(t)];
}

export type OfferBanner = { tone: "attention" | "error" | "good"; text: string };

/** The line over the Direct Offer card (E07, E11, E12, E13), or null when the offer shows none.
 *  `proposalsShown` is the job's proposal count, for the declined line. */
export function offerBanner(offer: Offer, name: string, proposalsShown: number): OfferBanner | null {
  switch (offer.status) {
    case "pending":
      return {
        tone: "attention",
        text: `Offer sent to ${name} — awaiting their response. You cannot send another offer for this job until they respond or the offer expires on ${dateText(offer.expiresAt)}.`,
      };
    case "declined": {
      const on = offer.answeredAt ? ` on ${dateText(offer.answeredAt)}` : "";
      const rest =
        proposalsShown === 0
          ? "You can send an offer to another freelancer."
          : `You can send an offer to another freelancer, or review the ${proposalsShown === 1 ? "proposal" : `${proposalsShown} proposals`} below.`;
      return { tone: "error", text: `${name} declined your offer${on}. ${rest}` };
    }
    case "expired":
      return {
        tone: "attention",
        text: `Your offer to ${name} expired on ${dateText(offer.expiresAt)} without a response. You can resend it or send an offer to someone else.`,
      };
    case "accepted": {
      const by = offer.fundBy ? ` by ${dateText(offer.fundBy)}` : "";
      // Hourly has no escrow (nothing upfront), so its words name the contract instead.
      const what =
        offer.terms.payType === "hourly"
          ? `Start the contract${by}`
          : offer.terms.payType === "milestone"
            ? `Fund milestone 1${by} to start the order`
            : `Fund escrow${by} to start the order`;
      return { tone: "good", text: `${name} accepted your offer. ${what} — nothing has been charged yet.` };
    }
    default:
      return null;
  }
}

/** The Direct Offer card's date row: Sent (with its end), Declined, Expired or Accepted (with
 *  the day to fund by). */
export function offerWhen(offer: Offer): [string, string] {
  switch (offer.status) {
    case "declined":
      return ["Declined", dateText(offer.answeredAt ?? offer.sentAt)];
    case "expired":
      return ["Expired", `${dateText(offer.expiresAt)} · no response`];
    case "accepted": {
      const by = offer.fundBy ? ` · ${offer.terms.payType === "hourly" ? "start" : "fund"} by ${dayMonth(offer.fundBy)}` : "";
      return ["Accepted", `${dateText(offer.answeredAt ?? offer.sentAt)}${by}`];
    }
    default:
      return ["Sent", `${dateText(offer.sentAt)} · expires ${dateText(offer.expiresAt)}`];
  }
}

/** E06's Offer row: "$2,500 · Fixed Price". */
export const offerSentLine = (t: OfferTerms): string => `${termsMoney(t)} · ${PAY_LABEL[t.payType]}`;

/** How many milestones an offer carries, for Send Offer's Milestones row. */
export const milestoneCount = (t: OfferTerms): number => (t.payType === "milestone" ? t.milestones.length : 0);
