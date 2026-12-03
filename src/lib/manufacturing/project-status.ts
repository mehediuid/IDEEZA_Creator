// Where a project, or one product of it, stands in Manufacturing — for one line on its own page
// (owner, 2026-11-30: "the product or project that is in manufacturing — some info about it should
// be visible on the first page"). The entry stays in the ⋯ menu; this only says what is going on.
//
// One status, the one that needs the person most:
//   1. an open order (needs your answer › delivered, to confirm › disputed › refund / cancel asked ›
//      shipped › in production › accepted) — its id, status chip and the row's own next line;
//   2. else a quote accepted but not paid — "Continue to checkout";
//   3. else quotes on a sent request — "n quotes received · n waiting";
//   4. else a draft not sent yet;
//   5. else the last finished order ("Made before").
// `others` names the other open things by kind, each with its own address (owner, 2026-11-30, on
// "+1 more": "what is this?"): "1 more order", "1 quote request", "2 drafts". `more` is their sum.
//
// A project's drafts are the ones made from it (whole project or one of its products); a product
// counts a draft made from it alone or a project draft that holds its parts. Sample work (no
// project) never matches.

import { checkoutVolumeOf } from "./quotes-view";
import { rowLineOf } from "./orders-view";
import { ORDER_STATUS_LABEL, deliveredAtOf, orderStatusOf, quoteStatusOf } from "./rules";
import { checkoutHref, draftHref, hubHref, orderHref, quotesHref } from "./routes";
import type { Draft, ManufacturingData, Order, OrderStatus } from "./types";

/** A project (or one product of it), or a bought copy's project by its marketplace id (`copyOf`,
 *  "p7": the drafts made from that purchase's copies, My projects › Purchased). */
export type ManufacturingTarget = { projectId?: string; productId?: string | null; copyOf?: string };

/** Another open thing in Manufacturing besides the one shown: its words and where it opens. */
export type ManufacturingOther = { label: string; href: string };

type Others = { others: ManufacturingOther[]; more: number };

export type ManufacturingStatus =
  | ({ kind: "order"; order: Order; status: OrderStatus; line: string | null; href: string } & Others)
  | ({ kind: "checkout"; quoteId: string; href: string } & Others)
  | ({ kind: "quotes"; received: number; waiting: number; href: string } & Others)
  | ({ kind: "draft"; href: string } & Others)
  | ({ kind: "made"; order: Order; status: OrderStatus; href: string } & Others);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The other open orders, quote requests and drafts, each opening its own place (one: itself; more:
 *  the Manufacturing page's tab), so "+1 more" never has to be guessed at. */
function othersOf(orders: readonly Order[], quoting: readonly string[], drafts: readonly Draft[], moreDrafts: boolean): Others {
  const others: ManufacturingOther[] = [];
  if (orders.length) others.push({ label: plural(orders.length, "more order", "more orders"), href: orders.length === 1 ? orderHref(orders[0].id) : hubHref("active") });
  if (quoting.length) others.push({ label: plural(quoting.length, "quote request", "quote requests"), href: quoting.length === 1 ? quotesHref(quoting[0]) : hubHref("quotes") });
  if (drafts.length) {
    const label = moreDrafts ? plural(drafts.length, "more draft", "more drafts") : plural(drafts.length, "draft", "drafts");
    others.push({ label, href: drafts.length === 1 ? draftHref(drafts[0].id) : hubHref("draft") });
  }
  return { others, more: orders.length + quoting.length + drafts.length };
}

/** Open orders first by how much they need the person. */
const ORDER_RANK: Partial<Record<OrderStatus, number>> = {
  needs_answer: 0,
  delivered: 1,
  disputed: 2,
  refund_requested: 3,
  cancel_requested: 4,
  shipped: 5,
  in_progress: 6,
  accepted: 7,
};
const FINISHED: readonly OrderStatus[] = ["completed", "cancelled", "refunded"];

function draftsOf(data: ManufacturingData, t: ManufacturingTarget): Draft[] {
  return data.drafts.filter((d) => {
    if (t.copyOf) return !!d.copy && d.copy.copyKey.startsWith(`${t.copyOf}:`);
    if (!t.projectId || d.projectId === null || d.projectId !== t.projectId) return false;
    if (!t.productId) return true;
    if (d.productId) return d.productId === t.productId;
    return d.parts.some((p) => p.productId === t.productId);
  });
}

function ordersOf(data: ManufacturingData, drafts: readonly Draft[], t: ManufacturingTarget): Order[] {
  const ids = new Set(drafts.map((d) => d.id));
  return data.orders.filter((o) => ids.has(o.draftId) && (!t.productId || o.parts.some((p) => p.productId === t.productId)));
}

export function manufacturingStatusOf(data: ManufacturingData, t: ManufacturingTarget, now: number): ManufacturingStatus | null {
  const drafts = draftsOf(data, t);
  if (!drafts.length) return null;
  const orders = ordersOf(data, drafts, t).map((o) => ({ o, s: orderStatusOf(o, now) }));
  const open = orders.filter((x) => !FINISHED.includes(x.s)).sort((a, b) => (ORDER_RANK[a.s] ?? 9) - (ORDER_RANK[b.s] ?? 9) || b.o.paid.at - a.o.paid.at);

  const draftIds = new Set(drafts.map((d) => d.id));
  const requests = data.requests.filter((r) => draftIds.has(r.draftId));
  const requestIds = new Set(requests.map((r) => r.id));
  const quotes = data.quotes.filter((q) => requestIds.has(q.requestId) && !q.orderId).map((q) => ({ q, s: quoteStatusOf(q, now) }));
  const sentDrafts = new Set(requests.map((r) => r.draftId));
  const orderedDrafts = new Set(orders.map((x) => x.o.draftId));
  const unsent = drafts.filter((d) => !sentDrafts.has(d.id) && !orderedDrafts.has(d.id));
  // Drafts whose requests still have a quote to act on or wait for.
  const quoting = new Set(
    quotes.filter((x) => x.s === "received" || x.s === "pending").map((x) => requests.find((r) => r.id === x.q.requestId)!.draftId),
  );

  if (open.length) {
    const { o, s } = open[0];
    const rest = othersOf(open.slice(1).map((x) => x.o), [...quoting], unsent, false);
    return { kind: "order", order: o, status: s, line: rowLineOf(o, s, deliveredAtOf(o, now), now), href: orderHref(o.id), ...rest };
  }
  const toPay = quotes.find((x) => checkoutVolumeOf(x.q, now) !== null);
  if (toPay) {
    // The checkout's own request may still have quotes waiting: that one is the checkout, not more.
    const payDraft = requests.find((r) => r.id === toPay.q.requestId)?.draftId;
    const rest = othersOf([], [...quoting].filter((id) => id !== payDraft), unsent, false);
    return { kind: "checkout", quoteId: toPay.q.id, href: checkoutHref(toPay.q.id, checkoutVolumeOf(toPay.q, now)!), ...rest };
  }
  if (quoting.size) {
    // The line counts every request's quotes, so they are all here; only drafts are more.
    const received = quotes.filter((x) => x.s === "received").length;
    const waiting = quotes.filter((x) => x.s === "pending").length;
    const draftId = [...quoting][0];
    return { kind: "quotes", received, waiting, href: quoting.size > 1 ? hubHref("quotes") : quotesHref(draftId), ...othersOf([], [], unsent, false) };
  }
  if (unsent.length) return { kind: "draft", href: draftHref(unsent[0].id), ...othersOf([], [], unsent.slice(1), true) };
  const last = orders.filter((x) => x.s === "completed").sort((a, b) => b.o.paid.at - a.o.paid.at)[0];
  if (last) return { kind: "made", order: last.o, status: last.s, href: orderHref(last.o.id), others: [], more: 0 };
  return null;
}

/** Where it stands, in plain words that say "manufacturing" (owner 2026-11-30: "it's in
 *  manufacturing, and there's no way to tell"): the head of the project page's block and of a
 *  My projects card's line. */
export function manufacturingHeadOf(s: ManufacturingStatus): string {
  switch (s.kind) {
    case "order":
      return "In manufacturing";
    case "checkout":
      return "Manufacturing quote accepted";
    case "quotes":
      return "Getting manufacturing quotes";
    case "draft":
      return "Manufacturing draft";
    case "made":
      return "Manufactured before";
  }
}

/** The status in a few words, for a My projects card (owner 2026-11-30: from My projects you can
 *  tell which project is in manufacturing): "In manufacturing · In Progress",
 *  "Manufacturing quote accepted · not paid", "Getting manufacturing quotes · 2 in",
 *  "Manufacturing draft", "Manufactured before", then what else is open ("+1 quote request"). */
export function manufacturingWordsOf(s: ManufacturingStatus): string {
  const detail =
    s.kind === "order"
      ? ORDER_STATUS_LABEL[s.status]
      : s.kind === "checkout"
        ? "not paid"
        : s.kind === "quotes" && s.received
          ? `${s.received} in`
          : null;
  return [manufacturingHeadOf(s), detail, ...s.others.map((o) => `+${o.label}`)].filter(Boolean).join(" · ");
}
