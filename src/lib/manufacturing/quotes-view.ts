// What the project's Quotes page and the quote cards in Messages read off the record (plan
// E01–E17, I02): the tabs and their counts (F1: a count is the rows under it; F22: "Quotes
// Request" = the requests still waiting for a quote), a quote's "Quote Total" or the words in its
// place, which details drawer a quote opens, What's Included, the activity lines' kinds and the
// chat card's facts. Pure, relative imports only.

import { SERVICE_IDS, serviceOf } from "./catalog";
import { dateText, pcs, usd, usd2 } from "./money";
import { bomLineCents, quoteTotalCents, requestEstimateCents } from "./price";
import { quoteStatusOf } from "./rules";
import type { BomLine, DraftPart, Quote, QuoteEventKind, QuotePrice, QuoteRequest, QuoteStatus, Substitute } from "./types";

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
export function breakdownOf(p: QuotePrice, money: (cents: number) => string = usd): { label: string; value: string; total?: boolean }[] {
  const usd = money;
  return [
    { label: "Base Amount", value: usd(p.baseCents) },
    { label: "Parts it can't get (credited)", value: p.missingCreditCents ? `−${usd(p.missingCreditCents)}` : usd(0) },
    { label: "Suggested parts (added)", value: p.substituteCents ? `+${usd(p.substituteCents)}` : usd(0) },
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
  parts_declined: "Suggested parts declined",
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

// ─────────────────────────── comparing quotes (UX study U13, U15, U16, U17, U39) ───────────────────────────

/** One money format for every amount shown together (U39): two decimals for all when any has
 *  cents, else whole dollars for all ("$6,442.00 · $14,377.50", never "$6,442 · $14,377.50"). */
export function moneyFor(peers: readonly number[]): (cents: number) => string {
  return peers.some((c) => Math.round(c) % 100 !== 0) ? usd2 : usd;
}

/** A quote's totals and every breakdown amount, for moneyFor: one format across the drawer. */
export const totalsOf = (q: Pick<Quote, "prices">): number[] =>
  q.prices.flatMap((p) => [quoteTotalCents(p), p.baseCents, p.missingCreditCents, p.substituteCents, p.counterCents]);

/** "Quoted at our minimum of 25 pcs" when a volume asked was under the minimum (U13), else null. */
export function minimumNoteOf(q: Pick<Quote, "prices">, r: Pick<QuoteRequest, "volumes">): string | null {
  const raised = q.prices.filter((p) => !r.volumes.includes(p.volume));
  if (!raised.length) return null;
  return `Quoted at our minimum of ${pcs(Math.min(...raised.map((p) => p.volume)))}`;
}

/** IDEEZA's estimate per unit for the request at a volume, from the one price model. */
export const estimateUnitCentsOf = (r: Pick<QuoteRequest, "parts" | "include" | "services">, volume: number): number =>
  unitCentsOf(requestEstimateCents(r.parts, r.include, r.services, volume), volume);

/** "Your target $40.00 per unit · IDEEZA estimate $38.12" on a received quote (U16); the estimate
 *  alone without a target. */
export function targetLineOf(r: Pick<QuoteRequest, "parts" | "include" | "services" | "targetCents">, volume: number): string {
  const estimate = `IDEEZA estimate ${usd2(estimateUnitCentsOf(r, volume))} per unit`;
  return r.targetCents !== null ? `Your target ${usd2(r.targetCents)} per unit · ${estimate}` : estimate;
}

/** The quote card's primary (U17): Review Parts until the suggested parts are approved. */
export const needsPartsReview = (q: Pick<Quote, "substitutes" | "partsReviewed" | "partsDeclined">): boolean => q.substitutes.length > 0 && !q.partsReviewed && !q.partsDeclined;

/** What a quote card says beside its total so the received quotes compare in the list itself
 *  (U15; owner 2026-11-30: no separate table repeating the cards). */
export type QuoteMarks = {
  /** The quantities at which this quote has the lowest price per unit. */
  lowestAt: number[];
  shortestLead: boolean;
  /** The services asked that this quote leaves out ("PCB Assembly (PCBA)"). */
  leftOut: string[];
};

/**
 * Marks for every received quote with a price. Lowest cost is per quantity (the card shows it for
 * the quantity picked on it) and Shortest lead time is one for the request; both only among the
 * quotes that cover everything asked, and only when two or more of them price that quantity — a
 * quote without assembly is cheaper, not a better buy. Ties mark both.
 */
export function quoteMarksOf(quotes: readonly Quote[], requestOf: (id: string) => QuoteRequest | null, now: number): Map<string, QuoteMarks> {
  const live = quotes.filter((q) => quoteStatusOf(q, now) === "received" && q.prices.length > 0);
  const leftOutOf = (q: Quote) => {
    const r = requestOf(q.requestId);
    return r ? includedRowsOf(q, r).filter((i) => !i.included).map((i) => i.label) : [];
  };
  const rows = live.map((q) => ({ q, leftOut: leftOutOf(q) }));
  const full = rows.filter((x) => x.leftOut.length === 0).map((x) => x.q);
  const unitAt = (q: Quote, v: number): number | null => {
    const p = q.prices.find((x) => x.volume === v);
    return p ? unitCentsOf(quoteTotalCents(p), v) : null;
  };
  const lowestBy = new Map<number, number>();
  for (const v of new Set(full.flatMap((q) => q.prices.map((p) => p.volume)))) {
    const units = full.map((q) => unitAt(q, v)).filter((c): c is number => c !== null);
    if (units.length > 1) lowestBy.set(v, Math.min(...units));
  }
  const fastest = full.length > 1 ? Math.min(...full.map((q) => q.leadDays)) : null;
  return new Map(
    rows.map(({ q, leftOut }) => [
      q.id,
      {
        lowestAt: leftOut.length ? [] : q.prices.map((p) => p.volume).filter((v) => lowestBy.has(v) && unitAt(q, v) === lowestBy.get(v)),
        shortestLead: fastest !== null && leftOut.length === 0 && q.leadDays === fastest,
        leftOut,
      },
    ]),
  );
}

/** "Lead time 12 days". */
export const leadTimeText = (days: number): string => `Lead time ${days} ${days === 1 ? "day" : "days"}`;

/** "Valid until 29 Dec" (U31: day month on short lines). */
export const validUntilText = (ms: number): string => `Valid until ${dayMonthText(ms)}`;

/** "29 Nov" (U31). */
export function dayMonthText(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${d.toLocaleDateString("en-GB", { month: "short" })}`;
}

/** Review Parts (U17): your part and the suggested one with the same facts, the price per unit
 *  of each and the difference. Your part's price is the price model's for the request's volume. */
export type PartPair = {
  yours: { name: string; mpn: string | null; pkg: string | null; maker: string | null; priceCents: number | null };
  suggested: { name: string; mpn: string; pkg: string; maker: string; priceCents: number };
  /** Suggested − yours, per unit; null when your part has no price. */
  diffCents: number | null;
};

export function partPairOf(s: Substitute, parts: readonly DraftPart[], volume: number): PartPair {
  let line: BomLine | null = null;
  for (const p of parts) for (const l of p.bom ?? []) if (!line && l.ref === s.ref) line = l;
  const perBoard = Math.max(1, line?.qty ?? 1);
  const yoursCents = line ? bomLineCents(line, perBoard * Math.max(1, volume)) : null;
  return {
    yours: { name: s.original.name, mpn: s.original.mpn ?? null, pkg: line?.pkg ?? null, maker: line?.maker ?? null, priceCents: yoursCents },
    suggested: { name: s.suggested.description, mpn: s.suggested.mfrPart, pkg: s.suggested.pkg, maker: s.suggested.manufacturer, priceCents: s.suggested.priceCents },
    diffCents: yoursCents !== null ? s.suggested.priceCents - yoursCents : null,
  };
}
