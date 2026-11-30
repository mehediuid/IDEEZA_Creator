// Secure Checkout's derived facts (plan F01–F22), pure so node:test covers them: the step from the
// address, the locked Production scope and the Order items read from the request and the quote,
// the Estimate Shipping Date, the card form's checks with the Figma's messages (CO-08, CO-09), and
// the Demo wallet request a Crypto payment sends (F17, F18). The Order Summary itself is
// rules.checkoutSummaryOf; paying is rules.payOrder.
// Pure, relative imports only.

import type { WalletRequest } from "../wallet/types";
import { AUTO_RELEASE_DAYS, CARD_ERRORS, SERVICES, finishWord, shippingMethodOf, techWord, type BuildTimeId } from "./catalog";
import { addDays, pcs, usd2 } from "./money";
import { coinAmountOf } from "./price";
import type { DraftPart, Quote, QuoteRequest } from "./types";

// ─────────────────────────────── steps (F01) ───────────────────────────────

export type CheckoutStepId = "review" | "shipping" | "payment";
export const CHECKOUT_STEPS: readonly { id: CheckoutStepId; label: string }[] = [
  { id: "review", label: "Review" },
  { id: "shipping", label: "Shipping" },
  { id: "payment", label: "Make Payment" },
];

/** `?step=` → a step; anything else is Review. */
export const checkoutStepOf = (param: string | null | undefined): CheckoutStepId =>
  param === "shipping" || param === "payment" ? param : "review";

// ─────────────────────────────── Review (F03, F04) ───────────────────────────────

export type ScopeRow = { id: string; label: string; included: boolean };

/** Production scope, locked from the quote (F03): each service the request asked for, in the
 *  request form's order, Included when the quote includes it. Assembly names its process and
 *  sides as asked ("Assembly (SMT, double-side)"). */
export function scopeRowsOf(r: Pick<QuoteRequest, "services" | "assemblyProcess" | "sides">, q: Pick<Quote, "included">): ScopeRow[] {
  return SERVICES.filter((s) => r.services[s.id]).map((s) => {
    const how = s.id === "assembly" ? [r.assemblyProcess, r.sides?.toLowerCase()].filter(Boolean).join(", ") : "";
    return { id: s.id, label: how ? `${s.short} (${how})` : s.short, included: q.included.includes(s.id) };
  });
}

export type OrderItem = { id: string; kind: DraftPart["kind"]; name: string; productName: string; image: string | null; spec: string; qty: string };

/** A part's spec line (F04): "2-layer · 1.6mm · ENIG" for a board, "SLA · 9600 Resin · Black" for
 *  a printed part. Only what the spec holds. */
export function specLineOf(p: DraftPart): string {
  if (p.kind === "pcb" && p.pcb) return [`${p.pcb.layers}-layer`, p.pcb.thickness, finishWord(p.pcb.surfaceFinish)].filter(Boolean).join(" · ");
  if (p.kind === "3d" && p.print) return [techWord(p.print.technology), p.print.material, p.print.color].filter(Boolean).join(" · ");
  return "";
}

/** Order items (F04): every part the request sent (its included groups), each "n pcs · as quoted"
 *  at the one quantity being paid for (D8). */
export function orderItemsOf(r: Pick<QuoteRequest, "parts" | "include">, volume: number): OrderItem[] {
  return r.parts
    .filter((p) => r.include[p.kind])
    .map((p) => ({ id: p.id, kind: p.kind, name: p.name, productName: p.productName, image: p.image, spec: specLineOf(p), qty: `${pcs(volume)} · as quoted` }));
}

/** Several products in one request: the rows then say which product a part belongs to (X22). */
export const severalProducts = (items: readonly OrderItem[]): boolean => new Set(items.map((i) => i.productName)).size > 1;

// ─────────────────────────────── Shipping (F07) ───────────────────────────────

/** Estimate Shipping Date: the build time from today (the quote's lead days, or one day at 24 Hours). */
export const shipDateOf = (now: number, buildTime: BuildTimeId, leadDays: number): number => addDays(now, buildTime === "rush" ? 1 : leadDays);

/** "12 Dec": the one way an arrival date reads (UX study U20). */
export const shortDate = (ms: number): string => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** Arrives by (UX study U20): the Estimate Shipping Date (the build time from the day paid) plus
 *  the shipping method's longest transit ("Delivery in 3-4 days" → 4 days). Null for a method
 *  that isn't in the list. */
export function arrivesByOf(from: number, buildTime: BuildTimeId, leadDays: number, methodId: string | null): number | null {
  const method = methodId ? shippingMethodOf(methodId) : null;
  return method ? addDays(shipDateOf(from, buildTime, leadDays), method.maxDays) : null;
}

/** "Arrives by 12 Dec". */
export const arrivesByText = (ms: number): string => `Arrives by ${shortDate(ms)}`;

// ─────────────────────────────── the card form (F16, CO-07…CO-09) ───────────────────────────────

export type CardFields = { number: string; expiry: string; cvv: string };
export type CardErrors = Partial<Record<keyof CardFields, string>>;

const digits = (s: string): string => s.replace(/\D/g, "");

/** "4242424242424242" → "4242 4242 4242 4242" while typing (19 digits at most). */
export const cardNumberText = (typed: string): string =>
  digits(typed)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");

/** "0929" → "09 / 29" while typing. */
export function expiryText(typed: string): string {
  const d = digits(typed).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
}

/** The Luhn check every card number passes. */
export function luhnOk(number: string): boolean {
  const d = digits(number);
  if (d.length < 12 || d.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** MM / YY, a real month, this month or later. */
export function expiryOk(expiry: string, now: number): boolean {
  const d = digits(expiry);
  if (d.length !== 4) return false;
  const month = Number(d.slice(0, 2));
  const year = 2000 + Number(d.slice(2));
  if (month < 1 || month > 12) return false;
  const today = new Date(now);
  return year > today.getFullYear() || (year === today.getFullYear() && month >= today.getMonth() + 1);
}

export const cvvOk = (cvv: string): boolean => /^\d{3,4}$/.test(cvv.trim());

/** The card form's errors as drawn: empty fields (CO-08), then values that aren't valid (CO-09). */
export function cardErrorsOf(f: CardFields, now: number): CardErrors {
  const e: CardErrors = {};
  if (!digits(f.number)) e.number = CARD_ERRORS.numberEmpty;
  else if (!luhnOk(f.number)) e.number = CARD_ERRORS.numberBad;
  if (!digits(f.expiry)) e.expiry = CARD_ERRORS.expiryEmpty;
  else if (!expiryOk(f.expiry, now)) e.expiry = CARD_ERRORS.expiryBad;
  if (!f.cvv.trim()) e.cvv = CARD_ERRORS.cvvEmpty;
  else if (!cvvOk(f.cvv)) e.cvv = CARD_ERRORS.cvvBad;
  return e;
}

/** VISA, Mastercard, Amex or "Card", by the number's first digits (the saved card's mark). */
export function cardBrandOf(number: string): string {
  const d = digits(number);
  if (/^4/.test(d)) return "VISA";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  return "Card";
}

// ─────────────────────────────── Crypto (F17, F18) ───────────────────────────────

/** The Demo wallet request for a Crypto payment: the whole Total in the token picked (USDT one for
 *  one, IDZ at the one IDZ price). Its "Project" row names the wallet's activity line ("Paid for
 *  manufacturing · Smart Plant Watering Hub"). No IDEEZA fee (D6); IDEEZA holds it until delivery (D5). */
export function manufacturingPayRequest(o: { projectName: string; manufacturerName: string; quoteId: string; volume: number; totalCents: number; coin: "USDT" | "IDZ" }): WalletRequest {
  return {
    kind: "transaction",
    purpose: "payManufacturing",
    identity: "maker",
    network: "baseSepolia",
    title: `Pay ${o.manufacturerName} for ${o.projectName}`,
    summary: [
      { label: "Project", value: o.projectName },
      { label: "Manufacturer", value: o.manufacturerName },
      { label: "Quote", value: `#${o.quoteId} · ${pcs(o.volume)}` },
      { label: "You pay", value: usd2(o.totalCents) },
    ],
    note: "Testnet demo, no real money moves. IDEEZA holds the payment until you confirm delivery.",
    doneLine: `${usd2(o.totalCents)} is held by IDEEZA until you confirm delivery.`,
    charge: { network: "baseSepolia", lines: [{ coin: o.coin, amount: String(coinAmountOf(o.totalCents, o.coin)) }] },
  };
}

/** Where the money waits (D5, F21): said under the payment and in the success dialog. */
export const HELD_LINE = `IDEEZA holds your payment until you confirm delivery. If you don't, it goes to the manufacturer ${AUTO_RELEASE_DAYS} days after delivery.`;

/** UX study U19: what the total covers and what may be charged on arrival, in plain words. */
export const DUTY_LINE =
  "Import duty: the total covers the goods, shipping and the estimated tax. Your country may charge import duty or carrier fees when the parcel arrives; you pay those to the carrier.";

export type CoinPick = { coin: "USDT" | "IDZ"; covers: boolean; short: number };

/**
 * UX study U44: the token Crypto opens on. The preferred token when it covers the total, else the
 * other one that does; when neither does, the one that comes closest (the larger share of its own
 * need) with how much of it is missing.
 */
export function coinPickOf(need: Record<"USDT" | "IDZ", number>, held: Record<"USDT" | "IDZ", number>, preferred: "USDT" | "IDZ"): CoinPick {
  const order: ("USDT" | "IDZ")[] = preferred === "IDZ" ? ["IDZ", "USDT"] : ["USDT", "IDZ"];
  const covering = order.find((c) => held[c] >= need[c]);
  if (covering) return { coin: covering, covers: true, short: 0 };
  const share = (c: "USDT" | "IDZ") => (need[c] > 0 ? held[c] / need[c] : 1);
  const closest = order.reduce((a, b) => (share(b) > share(a) ? b : a));
  return { coin: closest, covers: false, short: Math.max(0, need[closest] - held[closest]) };
}

/** U44: "Neither token covers the total. USDT comes closest: 312.40 USDT more is needed." */
export function coinShortLine(p: CoinPick): string | null {
  if (p.covers) return null;
  const amount = p.short.toLocaleString("en-US", { maximumFractionDigits: p.coin === "IDZ" ? 0 : 2 });
  return `Neither token covers the total. ${p.coin} comes closest: ${amount} ${p.coin} more is needed.`;
}
