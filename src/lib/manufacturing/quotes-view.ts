// What the project's Quotes page and the quote cards in Messages read off the record (plan
// E01–E17, I02): the tabs and their counts (F1: a count is the rows under it; F22: "Quotes
// Request" = the requests still waiting for a quote), a quote's "Quote Total" or the words in its
// place, which details drawer a quote opens, What's Included, the activity lines' kinds and the
// chat card's facts. Pure, relative imports only.

import { SERVICE_IDS, serviceOf } from "./catalog";
import { dateText, pcs, usd, usd2 } from "./money";
import { quoteTotalCents } from "./price";
import { quoteStatusOf } from "./rules";
import type { Quote, QuoteEventKind, QuotePrice, QuoteRequest, QuoteStatus } from "./types";

// ─────────────────────────── tabs (E01) ───────────────────────────

export type QuoteList = "all" | "requests" | "accepted";

/** All · Quotes Request (still waiting for a quote) · Accepted Quotes. */
export function quotesInTab(quotes: readonly Quote[], tab: QuoteList, now: number): Quote[] {
  if (tab === "all") return [...quotes];
  const want: QuoteStatus = tab === "requests" ? "pending" : "accepted";
  return quotes.filter((q) => quoteStatusOf(q, now) === want);
}

export function quoteTabCounts(quotes: readonly Quote[], now: number): Record<QuoteList, number> {
  return {
    all: quotes.length,
    requests: quotesInTab(quotes, "requests", now).length,
    accepted: quotesInTab(quotes, "accepted", now).length,
  };
}

// ─────────────────────────── a quote card (E03–E08, X10) ───────────────────────────

/** The price a quote stands at for one volume (the accepted order's, else the request's first). */
export function priceOf(q: Pick<Quote, "prices">, volume?: number): QuotePrice | null {
  return (volume === undefined ? q.prices[0] : q.prices.find((p) => p.volume === volume)) ?? q.prices[0] ?? null;
}

/**
 * The card's "Quote Total": the amount and its volume while a quote stands (received, accepted,
 * rejected, not chosen after a quote), else the words that say where the request is (E05 "Waiting
 * for a quote", E07 "Request expired", F41).
 */
export function quoteTotalOf(q: Quote, now: number, volume?: number): { cents: number; volume: number } | { text: string } {
  const status = quoteStatusOf(q, now);
  if (status === "pending") return { text: "Waiting for a quote" };
  if (status === "expired") return { text: "Request expired" };
  if (status === "declined") return { text: "No quote" };
  if (status === "withdrawn") return { text: "Request withdrawn" };
  const p = priceOf(q, volume);
  return p ? { cents: quoteTotalCents(p), volume: p.volume } : { text: "No quote" };
}

/** Which drawer ⋯ View Details opens: the quote (it has prices) or what you sent (E11, E12). */
export const detailsKindOf = (q: Pick<Quote, "prices">): "quote" | "request" => (q.prices.length > 0 ? "quote" : "request");

// ─────────────────────────── Quote Details (E12) ───────────────────────────

/** What's Included: every service the request asked for, Included or Not Included by this quote. */
export function includedRowsOf(q: Pick<Quote, "included">, r: Pick<QuoteRequest, "services">): { label: string; included: boolean }[] {
  return SERVICE_IDS.filter((s) => r.services[s]).map((s) => ({ label: serviceOf(s).title, included: q.included.includes(s) }));
}

/** Price Breakdown lines for one volume, Grand Total last (F3: computed, it adds up). */
export function breakdownOf(p: QuotePrice): { label: string; value: string; total?: boolean }[] {
  return [
    { label: "Base Amount", value: usd(p.baseCents) },
    { label: "Missing part Amount", value: p.missingCreditCents ? `−${usd(p.missingCreditCents)}` : usd(0) },
    { label: "Substitute part Amount", value: p.substituteCents ? `+${usd(p.substituteCents)}` : usd(0) },
    { label: "Counter Price", value: p.counterCents < 0 ? `−${usd(-p.counterCents)}` : p.counterCents ? `+${usd(p.counterCents)}` : usd(0) },
    { label: "Grand Total", value: usd(quoteTotalCents(p)), total: true },
  ];
}

/** Why Accept & Continue is off, or null (E13, and the record's own rules). */
export function acceptBlockOf(q: Quote, now: number): string | null {
  const status = quoteStatusOf(q, now);
  if (status === "expired") return "This quote has expired. Re-Request it to get a fresh one.";
  if (status !== "received") return null;
  if (q.revise) return "A revised quote is on its way. Wait for it before accepting.";
  if (!q.partsReviewed) return "Review the suggested parts first.";
  return null;
}

// ─────────────────────────── the chat's quote card (I02) ───────────────────────────

/** Item · Qty · Unit price · Total · Lead time · Substitute · Valid until, for one volume. */
export function quoteFactsOf(q: Quote, item: string, volume?: number): { label: string; value: string; warn?: boolean }[] {
  const p = priceOf(q, volume);
  const total = p ? quoteTotalCents(p) : null;
  return [
    { label: "Item", value: item },
    { label: "Qty", value: p ? pcs(p.volume) : "—" },
    { label: "Unit price", value: p && total !== null ? usd2(Math.round(total / p.volume)) : "—" },
    { label: "Total", value: total !== null ? usd(total) : "—" },
    { label: "Lead time", value: `${q.leadDays} ${q.leadDays === 1 ? "day" : "days"}` },
    { label: "Substitute", value: q.substitutes.length ? `${q.substitutes.length} ${q.substitutes.length === 1 ? "Part" : "Parts"}` : "None", warn: q.substitutes.length > 0 && !q.partsReviewed },
    { label: "Valid until", value: q.validUntil !== undefined ? dateText(q.validUntil) : "—" },
  ];
}

/** "Also quoted: 250 pcs for $2,640" when the request asked for more than one volume (D8). */
export function otherVolumesLine(q: Quote, shown: number): string | null {
  const rest = q.prices.filter((p) => p.volume !== shown);
  if (!rest.length) return null;
  return `Also quoted: ${rest.map((p) => `${pcs(p.volume)} for ${usd(quoteTotalCents(p))}`).join(" · ")}`;
}

// ─────────────────────────── Quotes Activity (E16, F23) ───────────────────────────

/** Each line's kind, in the Quote's words (never "Proposals"). */
export const ACTIVITY_KIND: Record<QuoteEventKind, string> = {
  sent: "Quote request sent",
  received: "Quote received",
  revise_asked: "Revised quote asked for",
  revised: "Revised quote received",
  declined: "Request declined",
  expired: "Quote expired",
  withdrawn: "Request withdrawn",
  rejected: "Quote rejected",
  accepted: "Quote accepted",
  not_chosen: "Not chosen",
};

// ─────────────────────────── per unit, ended, news (UX study U8, U16, U18, U27, U43) ───────────────────────────

/** A total's price per unit, whole cents (quote prices are whole cents per unit, so this is exact). */
export const unitCentsOf = (totalCents: number, volume: number): number => Math.round(totalCents / Math.max(1, volume));

/** "$41.54 per unit". */
export const perUnitText = (totalCents: number, volume: number): string => `${usd2(unitCentsOf(totalCents, volume))} per unit`;

/** An expired quote's card (U18): "Quote expired on Nov 27" and "was $4,154 for 100 pcs" from its
 *  last prices; null when it never had a price. */
export function expiredLineOf(q: Pick<Quote, "prices" | "validUntil">): { title: string; was: string } | null {
  const p = q.prices[0];
  if (!p || q.validUntil === undefined) return null;
  return { title: `Quote expired on ${dateText(q.validUntil)}`, was: `was ${usd(quoteTotalCents(p))} for ${pcs(p.volume)}` };
}

/** A quote that can't go on any more: nothing left to wait for or accept. */
export const ENDED: readonly QuoteStatus[] = ["declined", "expired", "rejected", "withdrawn", "not_chosen"];

/** Every quote of the draft has ended (U18): the page then offers one way on. */
export function allEnded(quotes: readonly Quote[], now: number): boolean {
  return quotes.length > 0 && quotes.every((q) => ENDED.includes(quoteStatusOf(q, now)));
}

/** Accept & Continue pressed, checkout not paid yet (U43): the volume to go back to, else null. */
export function checkoutVolumeOf(q: Quote, now: number): number | null {
  if (q.orderId || q.acceptedVolume === undefined || quoteStatusOf(q, now) !== "received") return null;
  return q.prices.some((p) => p.volume === q.acceptedVolume) ? q.acceptedVolume : null;
}

/** What a manufacturer did that the page says out loud (U27): a quote, a decline, a revised quote. */
export type QuoteNews = { key: string; text: string };

export function newsOf(quotes: readonly Quote[], nameOf: (manufacturerId: string) => string): QuoteNews[] {
  const out: QuoteNews[] = [];
  for (const q of quotes) {
    for (const e of q.events) {
      const name = nameOf(q.manufacturerId);
      const text =
        e.kind === "received" ? `${name} sent a quote` : e.kind === "declined" ? `${name} declined your request` : e.kind === "revised" ? `${name} sent a revised quote` : null;
      if (text) out.push({ key: `${q.id}:${e.kind}:${e.at}`, text });
    }
  }
  return out;
}
