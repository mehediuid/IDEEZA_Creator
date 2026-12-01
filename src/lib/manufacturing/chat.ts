// Send to Manufacture in Messages (plan I01–I05, X13): a draft's conversation with each
// manufacturer, and the manufacturing cards it shows.
//
// The cards (request sent, quote received with its five buttons, revised quote, quote accepted,
// order created, and one line for a decline, a withdrawal, a rejection, an expiry or "not chosen")
// are drawn live from the manufacturing record by `rfqCardsOf`, never copied into the message
// store. What the store does keep is the conversation itself, so it is in the list with an unread
// mark: `syncRfqThreads` makes one for every manufacturer a request went to (in your Inbox: you
// asked them), keeps its title ("RFQ-1042 · Smart Plant Watering Hub") on the newest request, and
// moves `lastAt` and `outsideAt` (the manufacturer's newest card) on as the record moves.
// Pure, relative imports.

import { createDirect, directKeyOf } from "../messages/rules";
import { MAKER_NAME } from "../messages/people";
import { ME, type Conversation, type MessagesData, type Subject } from "../messages/types";
import { manufacturerOf, manufacturerPersonId } from "./manufacturers";
import type { ManufacturingData, Quote } from "./types";

/** The subject of a draft's conversation with one manufacturer. */
export function rfqSubjectOf(draftId: string, manufacturerId: string, title: string): Subject {
  return { kind: "rfq", draftId, manufacturerId, title };
}

/** "RFQ-1042 · Smart Plant Watering Hub": the newest request to that manufacturer, or the project alone. */
export function rfqTitleOf(data: ManufacturingData, draftId: string, manufacturerId: string): string {
  const name = data.drafts.find((d) => d.id === draftId)?.projectName.trim() || "Project";
  const request = data.requests
    .filter((r) => r.draftId === draftId && r.manufacturerIds.includes(manufacturerId))
    .sort((a, b) => b.sentAt - a.sentAt)[0];
  return request ? `${request.id} · ${name}` : name;
}

/** What the manufacturer sends (a quote, a revised quote, a decline): the rest of the cards are
 *  your own moves or the quote's clock, so they never make the conversation unread. */
const THEIR_EVENTS = new Set(["received", "revised", "declined"]);

/** A pair's newest card (`at`), the manufacturer's newest (`theirsAt`) and yours (`mineAt`). */
type Pair = { draftId: string; manufacturerId: string; at: number; theirsAt: number; mineAt: number };

/** Every (draft, manufacturer) pair a request went to, with the newest card's time on each side. */
export function rfqPairsOf(data: ManufacturingData, now: number): Pair[] {
  const draftOfRequest = new Map(data.requests.map((r) => [r.id, r.draftId]));
  const pairs = new Map<string, Pair>();
  const seen = (q: Quote, at: number, theirs: boolean) => {
    const draftId = draftOfRequest.get(q.requestId);
    if (!draftId) return;
    const key = `${draftId}|${q.manufacturerId}`;
    const p = pairs.get(key) ?? { draftId, manufacturerId: q.manufacturerId, at: 0, theirsAt: 0, mineAt: 0 };
    p.at = Math.max(p.at, at);
    if (theirs) p.theirsAt = Math.max(p.theirsAt, at);
    else p.mineAt = Math.max(p.mineAt, at);
    pairs.set(key, p);
  };
  for (const q of data.quotes) {
    for (const e of q.events) if (e.at <= now) seen(q, e.at, THEIR_EVENTS.has(e.kind));
    const order = q.orderId ? data.orders.find((o) => o.id === q.orderId) : undefined;
    if (order && order.paid.at <= now) seen(q, order.paid.at, false);
  }
  return [...pairs.values()].filter((p) => manufacturerOf(p.manufacturerId));
}

/**
 * The conversations Messages should hold for the manufacturing record: one per pair, created in
 * your Inbox (you asked the manufacturer, so it is never a request), title kept current, `lastAt`
 * and `outsideAt` moved on to the newest card. Returns null when nothing changes.
 * `newId` names a conversation it creates.
 */
export function syncRfqThreads(messages: MessagesData, data: ManufacturingData, now: number, newId: () => string): MessagesData | null {
  let next = messages;
  let changed = false;
  for (const p of rfqPairsOf(data, now)) {
    const m = manufacturerOf(p.manufacturerId)!;
    const title = rfqTitleOf(data, p.draftId, p.manufacturerId);
    const subject = rfqSubjectOf(p.draftId, p.manufacturerId, title);
    const them = { id: manufacturerPersonId(m.id), name: m.name };
    const key = directKeyOf(subject, ME, them.id);
    let c: Conversation | undefined = next.conversations.find((x) => x.key === key);
    if (!c) {
      const made = createDirect(next, { id: newId(), subject, from: { id: ME, name: MAKER_NAME }, to: them, folder: "inbox", now: p.at });
      // It starts read up to your own newest card: only what the manufacturer sent after it is new.
      const made0 = made.conversation;
      c = { ...made0, state: { ...made0.state, [ME]: { ...made0.state[ME], lastReadAt: p.mineAt } } };
      next = { ...made.data, conversations: made.data.conversations.map((x) => (x.id === made0.id ? c! : x)) };
      changed = true;
    }
    const lastAt = Math.max(c.lastAt, p.at);
    const outsideAt = Math.max(c.outsideAt ?? 0, p.theirsAt);
    const sameTitle = c.subject.kind === "rfq" && c.subject.title === title;
    if (lastAt === c.lastAt && outsideAt === (c.outsideAt ?? 0) && sameTitle) continue;
    const id = c.id;
    next = {
      ...next,
      conversations: next.conversations.map((x) => (x.id === id ? { ...x, subject, lastAt, ...(outsideAt > 0 ? { outsideAt } : null) } : x)),
    };
    changed = true;
  }
  return changed ? next : null;
}

// ─────────────────────────── the cards (I02–I05, X13) ───────────────────────────

/**
 * One card of a draft's conversation with a manufacturer, oldest first. `mine` = drawn on your side.
 * - sent: a quote request went out (again, `again`), with what it asked (I05, AFT05).
 * - quote: a quote (or a revised one, `revised`) arrived. Only the newest is `live` (the quote as it
 *   stands, with its buttons while Quote Received); an older one reads its own price from then
 *   (`note`, "$1,120 for 100 pcs") and says a revision replaced it (I02, I04).
 * - revise: you asked for a revised quote, with your words (I04).
 * - accepted / order: you accepted and paid, and the order was made (I05, AFT03, AFT04).
 * - line: a decline (with its reason), a withdrawal, a rejection, an expiry, "not chosen".
 */
/** The list row's last line for a manufacturer's conversation: what its newest card says
 *  ("Quote received", "Order created", "PrecisionCircuit Co. declined the request."). */
export function rfqCardLineOf(card: RfqCard): string {
  switch (card.kind) {
    case "sent":
      return card.again ? "You sent the request again" : "You sent a quote request";
    case "quote":
      return card.revised ? "Revised quote received" : "Quote received";
    case "revise":
      return "You asked for a revised quote";
    case "accepted":
      return "You accepted the quote";
    case "order":
      return "Order created";
    case "line":
      return card.text.replace(/\.$/, "");
  }
}

/** A manufacturer's newest card waits for you while it is a quote still open to accept. */
export function rfqWaitsOnYou(card: RfqCard): boolean {
  return card.kind === "quote" && card.live;
}

export type RfqCard =
  | { kind: "sent"; key: string; at: number; mine: true; quoteId: string; requestId: string; again: boolean }
  | { kind: "quote"; key: string; at: number; mine: false; quoteId: string; revised: boolean; live: boolean; note: string | null }
  | { kind: "revise"; key: string; at: number; mine: true; quoteId: string; message: string }
  | { kind: "accepted"; key: string; at: number; mine: true; quoteId: string; orderId: string | null }
  | { kind: "order"; key: string; at: number; mine: false; quoteId: string; orderId: string }
  | { kind: "line"; key: string; at: number; mine: boolean; quoteId: string; text: string };

/** The cards of the draft's conversation with `manufacturerId`, as of `now`. */
export function rfqCardsOf(data: ManufacturingData, draftId: string, manufacturerId: string, now: number): RfqCard[] {
  const requestIds = new Set(data.requests.filter((r) => r.draftId === draftId).map((r) => r.id));
  const name = manufacturerOf(manufacturerId)?.name ?? "The manufacturer";
  const out: RfqCard[] = [];
  for (const q of data.quotes) {
    if (q.manufacturerId !== manufacturerId || !requestIds.has(q.requestId)) continue;
    const events = q.events.filter((e) => e.at <= now);
    const lastQuote = events.reduce((n, e, i) => (e.kind === "received" || e.kind === "revised" ? i : n), -1);
    events.forEach((e, i) => {
      const key = `${q.id}-${i}`;
      const base = { key, at: e.at, quoteId: q.id };
      switch (e.kind) {
        case "sent":
          out.push({ ...base, kind: "sent", mine: true, requestId: q.requestId, again: e.note === "Sent again" });
          break;
        case "received":
        case "revised":
          out.push({ ...base, kind: "quote", mine: false, revised: e.kind === "revised", live: i === lastQuote, note: e.note ?? null });
          break;
        case "revise_asked":
          out.push({ ...base, kind: "revise", mine: true, message: e.note ?? "" });
          break;
        case "accepted": {
          const orderId = q.orderId ?? e.note ?? null;
          out.push({ ...base, kind: "accepted", mine: true, orderId });
          const order = orderId ? data.orders.find((o) => o.id === orderId) : undefined;
          if (order) out.push({ ...base, key: `${key}-order`, at: Math.max(e.at, order.paid.at), kind: "order", mine: false, orderId: order.id });
          break;
        }
        case "declined":
          out.push({ ...base, kind: "line", mine: false, text: `${name} declined the request${q.declineReason ? `: ${q.declineReason.title}` : ""}.` });
          break;
        case "withdrawn":
          out.push({ ...base, kind: "line", mine: true, text: `You withdrew the request to ${name}.` });
          break;
        case "rejected":
          out.push({ ...base, kind: "line", mine: true, text: `You rejected ${name}'s quote.` });
          break;
        case "expired":
          out.push({ ...base, kind: "line", mine: false, text: `${name}'s quote expired.` });
          break;
        case "parts_declined":
          out.push({ ...base, kind: "line", mine: true, text: `You declined ${name}'s suggested parts${e.note ? ` for ${e.note}` : ""}.` });
          break;
        case "not_chosen":
          out.push({ ...base, kind: "line", mine: true, text: `You chose another manufacturer's quote, so ${name} was told this one wasn't chosen.` });
          break;
      }
    });
  }
  // Oldest first; at the same moment a request before its quote, an acceptance before its order.
  return out.sort((a, b) => a.at - b.at || a.key.localeCompare(b.key, "en", { numeric: true }));
}
