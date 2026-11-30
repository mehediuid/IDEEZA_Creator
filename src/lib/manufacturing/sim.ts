// The sample manufacturers acting on their own (X21, Prototype only). Nobody signs in as a
// manufacturer, so every move is planned as a timestamp when you act (rules.ts) and lands here
// once that time has passed:
// - a request's answer (5, 10, 15, 20 s after sending): a quote for every volume, valid 30 days,
//   or a decline with its reason ("Manufacturing capability mismatch" and what fails). A volume
//   under the manufacturer's minimum is quoted at its minimum (U13: "Quoted at our minimum of 25
//   pcs"); a service it doesn't offer is left out of the quote, a board limit declines (U14);
// - a received quote past its Valid until is written Expired;
// - a Request Revise answered 8 s later: 5 % lower, the next revision, valid 30 more days; when
//   Review Parts kept your own part (U17) the revised quote leaves that substitute out instead;
// - an order reaching Shipped gets its carrier and a sample tracking number (the steps themselves
//   are planned in `stepAt`, so the status follows the clock without a write);
// - a cancel request agreed 6 s later; a refund request answered 10 s later: refunded when it
//   asks at most half of what was paid, else refused and the order becomes Disputed with the
//   manufacturer's statement in the thread (IDEEZA then decides, not simulated, D12).
// Pure, relative imports only.

import { openingOf, respondentTurn } from "./dispute";
import { AUTO_RELEASE_DAYS, QUOTE_VALID_DAYS, shippingMethodOf } from "./catalog";
import { declineReasonsOf, fitOf, quotedVolumeOf } from "./fit";
import { nextCaseId } from "./ids";
import { manufacturerOf } from "./manufacturers";
import { DAY_MS, usd } from "./money";
import { quotePriceFor, quoteTotalCents, wholeUnits } from "./price";
import { currentStepOf, orderStatusOf, paidCentsOf, partsForServices } from "./rules";
import type { ManufacturingData, Order, Quote, QuoteRequest } from "./types";

/** The request as this quote prices it (U14): only the services it includes, the boards set to
 *  match (no assembly lines when it doesn't assemble). */
function asQuoted(r: QuoteRequest, q: Pick<Quote, "included">): QuoteRequest {
  const services = { ...r.services };
  for (const id of Object.keys(services) as (keyof typeof services)[]) services[id] = services[id] && q.included.includes(id);
  return { ...r, services, parts: partsForServices(r.parts, services) };
}

/** A sample tracking number, the same every time for an order. */
export function trackingNumberOf(orderId: string, carrier: string): string {
  let h = 7;
  for (const c of orderId) h = (h * 31 + c.charCodeAt(0)) % 1_000_000_007;
  const digits = String(h).padStart(10, "0").slice(0, 10);
  return carrier === "DHL" ? `JD01${digits}` : carrier === "China Post" ? `LP${digits}CN` : `7${digits}1`;
}

function landQuote(data: ManufacturingData, q: Quote, now: number): Quote {
  let next = q;
  // A planned answer.
  if (next.status === "pending" && next.plan && next.plan.at <= now) {
    const at = next.plan.at;
    const r = data.requests.find((x) => x.id === next.requestId);
    const m = manufacturerOf(next.manufacturerId);
    if (r && m && next.plan.answer === "quote") {
      const volumes = [...new Set(r.volumes.map((v) => quotedVolumeOf(m, v)))];
      const prices = volumes.map((v) => quotePriceFor(m, asQuoted(r, next), v, next.substitutes));
      next = {
        ...next,
        status: "received",
        plan: undefined,
        prices,
        receivedAt: at,
        validUntil: at + QUOTE_VALID_DAYS * DAY_MS,
        partsReviewed: next.substitutes.length === 0,
        events: [...next.events, { at, kind: "received", note: `${usd(quoteTotalCents(prices[0]))} for ${prices[0].volume.toLocaleString("en-US")} pcs` }],
      };
    } else {
      const fails = r && m ? declineReasonsOf(fitOf(m, r.parts, r.include, r.services, r.volumes)) : [];
      const text = fails.length
        ? `We can't take this request as sent. ${fails.join(". ")}.`
        : "We can't take this request as sent: it needs more than our line makes today.";
      next = {
        ...next,
        status: "declined",
        plan: undefined,
        substitutes: [],
        partsReviewed: true,
        declineReason: { title: "Manufacturing capability mismatch", text },
        events: [...next.events, { at, kind: "declined", note: "Manufacturing capability mismatch" }],
      };
    }
  }
  // A revised quote.
  if (next.status === "received" && next.revise && next.revise.answerAt <= now) {
    const at = next.revise.answerAt;
    // Parts declined (owner 2026-11-30): the manufacturer's update drops every suggested part;
    // an older record's "Keep my part" drops the ones kept.
    const kept = next.partsDeclined ? next.substitutes.map((x) => x.id) : (next.keptParts ?? []);
    const r = data.requests.find((x) => x.id === next.requestId);
    const m = manufacturerOf(next.manufacturerId);
    // Keep my part (U17): the same quote with those substitutes left out; else 5 % lower.
    const subs = kept.length ? next.substitutes.filter((x) => !kept.includes(x.id)) : next.substitutes;
    const prices =
      kept.length && r && m
        ? next.prices.map((p) => ({ ...quotePriceFor(m, asQuoted(r, next), p.volume, subs), counterCents: p.counterCents }))
        : next.prices.map((p) => ({ ...p, counterCents: p.counterCents - wholeUnits(quoteTotalCents(p) * 0.05, p.volume) }));
    next = {
      ...next,
      prices,
      substitutes: subs,
      keptParts: undefined,
      partsDeclined: undefined,
      partsReviewed: kept.length ? true : next.partsReviewed,
      revision: next.revision + 1,
      revise: undefined,
      receivedAt: at,
      validUntil: at + QUOTE_VALID_DAYS * DAY_MS,
      events: [...next.events, { at, kind: "revised", note: prices[0] ? usd(quoteTotalCents(prices[0])) : undefined }],
    };
  }
  // Valid until has passed.
  if (next.status === "received" && !next.revise && next.validUntil !== undefined && next.validUntil <= now) {
    next = { ...next, status: "expired", events: [...next.events, { at: next.validUntil, kind: "expired" }] };
  }
  return next;
}

function landOrder(data: ManufacturingData, o: Order, now: number): Order {
  let next = o;
  if (!next.tracking && currentStepOf(next, now) >= 5) {
    const carrier = shippingMethodOf(next.shipping.methodId)?.carrier ?? next.shipping.name;
    next = { ...next, tracking: { carrier, number: trackingNumberOf(next.id, carrier) } };
  }
  if (next.cancel && !next.cancel.agreed && next.cancel.answerAt <= now) {
    next = { ...next, cancel: { ...next.cancel, agreed: true } };
  }
  if (next.refund && !next.refund.outcome && next.refund.answerAt <= now) {
    const at = next.refund.answerAt;
    // UX study U26: a request with photos or files attached is agreed too.
    const fair = !!next.refund.files?.length || next.refund.cents * 2 <= paidCentsOf(next);
    if (fair) next = { ...next, refund: { ...next.refund, outcome: "refunded" } };
    else {
      const m = manufacturerOf(next.manufacturerId);
      next = {
        ...next,
        refund: { ...next.refund, outcome: "refused" },
        dispute: {
          caseId: nextCaseId(data),
          openedAt: at,
          reason: next.refund.reason,
          cents: next.refund.cents,
          // Owner 2026-11-30: the claim and IDEEZA's note to both; the manufacturer's turn comes next.
          ...openingOf({
            idPrefix: next.id,
            claimAt: next.refund.at,
            openedAt: at,
            reason: next.refund.reason,
            cents: next.refund.cents,
            claim: next.refund.text,
            claimFiles: next.refund.files ?? [],
            m: m ?? null,
          }),
        },
      };
    }
  }
  // The manufacturer's turn in a dispute (owner 2026-11-30, dispute.ts): agree or disagree, or
  // its answer to the lawyer's fee.
  if (next.dispute?.dueAt !== undefined && next.dispute.dueAt <= now) {
    next = { ...next, dispute: respondentTurn(next, next.dispute, manufacturerOf(next.manufacturerId) ?? null, next.dispute.dueAt) };
  }
  return next;
}

/** Lands every planned move whose time has come. `changed` is false when nothing did. */
export function settle(data: ManufacturingData, now: number): { data: ManufacturingData; changed: boolean } {
  let changed = false;
  const quotes = data.quotes.map((q) => {
    const n = landQuote(data, q, now);
    if (n !== q) changed = true;
    return n;
  });
  let next: ManufacturingData = changed ? { ...data, quotes } : data;
  // Orders one by one on the running record, so each new dispute numbers itself after the last.
  next.orders.forEach((_, i) => {
    const o = next.orders[i];
    const n = landOrder(next, o, now);
    if (n === o) return;
    next = { ...next, orders: next.orders.map((x, j) => (j === i ? n : x)) };
    changed = true;
  });
  return { data: next, changed };
}

/** When the next planned move lands, or null. */
export function nextEventAt(data: ManufacturingData, now: number): number | null {
  let at = Infinity;
  const soon = (t: number | undefined) => {
    if (t !== undefined && t > now) at = Math.min(at, t);
  };
  for (const q of data.quotes) {
    if (q.status === "pending" && q.plan) soon(q.plan.at);
    if (q.status === "received") {
      soon(q.revise?.answerAt);
      soon(q.validUntil);
    }
  }
  for (const o of data.orders) {
    const status = orderStatusOf(o, now);
    if (o.cancel && !o.cancel.agreed) soon(o.cancel.answerAt);
    if (o.refund && !o.refund.outcome) soon(o.refund.answerAt);
    soon(o.dispute?.dueAt);
    soon(o.addressChange?.answerAt);
    if (status === "accepted" || status === "in_progress" || status === "shipped") for (const t of o.stepAt) soon(t);
    if (status === "delivered" && o.confirmedAt === undefined) soon(o.stepAt[6] + AUTO_RELEASE_DAYS * DAY_MS);
  }
  return at === Infinity ? null : at;
}
