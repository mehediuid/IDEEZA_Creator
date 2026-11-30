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
// `more` counts the other open things (orders, quote requests, drafts), so the line can say "+2 more".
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

export type ManufacturingStatus =
  | { kind: "order"; order: Order; status: OrderStatus; line: string | null; href: string; more: number }
  | { kind: "checkout"; quoteId: string; href: string; more: number }
  | { kind: "quotes"; received: number; waiting: number; href: string; more: number }
  | { kind: "draft"; href: string; more: number }
  | { kind: "made"; order: Order; status: OrderStatus; href: string; more: 0 };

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
  const things = open.length + quoting.size + unsent.length;

  if (open.length) {
    const { o, s } = open[0];
    return { kind: "order", order: o, status: s, line: rowLineOf(o, s, deliveredAtOf(o, now), now), href: orderHref(o.id), more: things - 1 };
  }
  const toPay = quotes.find((x) => checkoutVolumeOf(x.q, now) !== null);
  if (toPay) return { kind: "checkout", quoteId: toPay.q.id, href: checkoutHref(toPay.q.id, checkoutVolumeOf(toPay.q, now)!), more: things - 1 };
  if (quoting.size) {
    const received = quotes.filter((x) => x.s === "received").length;
    const waiting = quotes.filter((x) => x.s === "pending").length;
    const draftId = [...quoting][0];
    return { kind: "quotes", received, waiting, href: quoting.size > 1 ? hubHref("quotes") : quotesHref(draftId), more: things - 1 };
  }
  if (unsent.length) return { kind: "draft", href: unsent.length > 1 ? hubHref("draft") : draftHref(unsent[0].id), more: unsent.length - 1 };
  const last = orders.filter((x) => x.s === "completed").sort((a, b) => b.o.paid.at - a.o.paid.at)[0];
  if (last) return { kind: "made", order: last.o, status: last.s, href: orderHref(last.o.id), more: 0 };
  return null;
}

/** The status in a few words, for a My projects card (owner 2026-11-30: from My projects you can
 *  tell which project is in manufacturing): "In Progress", "Quote accepted, not paid",
 *  "2 quotes in", "Draft", "Made before", and "+n more" when there is more. */
export function manufacturingWordsOf(s: ManufacturingStatus): string {
  const word =
    s.kind === "order"
      ? ORDER_STATUS_LABEL[s.status]
      : s.kind === "checkout"
        ? "Quote accepted, not paid"
        : s.kind === "quotes"
          ? s.received
            ? `${s.received} ${s.received === 1 ? "quote" : "quotes"} in`
            : "Waiting for quotes"
          : s.kind === "draft"
            ? "Draft"
            : "Made before";
  return s.more > 0 ? `${word} · +${s.more} more` : word;
}
