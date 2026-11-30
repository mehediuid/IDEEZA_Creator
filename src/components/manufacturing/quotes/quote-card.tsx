"use client";

// One quote card on the Quotes page (plan E03–E08, X10; RQ07, RQ08, RQ11, CO23): the manufacturer
// (initials, name, ★ · place, Sample manufacturer), the status chip, ⋯ View Details, then "Quote
// Total" and the buttons its status has:
// Quote Received — Message · Reject · Accept Quote (E04, E10: one action, one word); with its
// suggested parts declined (owner 2026-11-30) — "Parts declined", Reject · Request Revise · Message
// (primary: the way on is talking it over; the manufacturer's update is a revised quote);
// Pending — Message · Withdraw; Declined — Message · View Reason; Expired — Re-Request;
// Accepted — Go to Order; Rejected, Not chosen — Message; Withdrawn — Message · Re-Request.
// UX study round 1: the total says its price per unit (U16); an expired quote keeps what it was
// ("Quote expired on 27 Nov 2026 · was $4,154 for 100 pcs", U18); Re-Request opens Request Quote
// filled in (U41); Accept & Continue left before paying reads Accepted · Continue to checkout (U43).
// UX study round 2: a received quote has the drawer's own volume picker, which switches the
// total, the price per unit and "Lead time n days" (U15), one money format for every volume (U39),
// "Quoted at our minimum of 25 pcs" (U13) and "Your target $x per unit · IDEEZA estimate $y"
// (U16); "Accept Quote" reads View & Accept (U39); Request Revise sits beside Reject (U40); a quote
// with suggested parts not yet reviewed shows "Parts review needed" and its primary is Review
// Parts (U17). The received quotes compare in this list (U15; owner 2026-11-30, no separate table):
// "Lowest cost" / "Shortest lead time" beside the total among the quotes that cover everything
// asked, and "Not included: …" on one that leaves a service out (quotes-view.ts quoteMarksOf).

import * as React from "react";
import { MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton, Menu } from "@/components/ideeza";
import { LinkButton, TAP } from "@/components/freelance/job/parts";
import { MfrAvatar, QuoteChip, SampleTag } from "@/components/manufacturing/kit";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import { pcs } from "@/lib/manufacturing/money";
import {
  checkoutVolumeOf,
  expiredLineOf,
  leadTimeText,
  minimumNoteOf,
  moneyFor,
  needsPartsReview,
  perUnitText,
  quoteTotalOf,
  targetLineOf,
  totalsOf,
  validUntilText,
  type QuoteMarks,
} from "@/lib/manufacturing/quotes-view";
import { checkoutHref, orderHref } from "@/lib/manufacturing/routes";
import { quoteStatusOf } from "@/lib/manufacturing/rules";
import type { Order, Quote, QuoteRequest } from "@/lib/manufacturing/types";
import { manufacturerMessageHref } from "@/lib/messages/rfq-thread";
import { VolumePick } from "./drawers";
import type { QuoteFlows } from "./quote-flows";

export function QuoteCard({
  quote: q,
  request: r,
  draftId,
  order,
  marks = null,
  money: listMoney,
  now,
  flows,
}: {
  quote: Quote;
  /** The request it answers: the target and the volumes asked. */
  request: QuoteRequest | null;
  draftId: string;
  order: Order | null;
  /** How it compares with the other received quotes (U15); null when it isn't one. */
  marks?: QuoteMarks | null;
  /** The list's one money format, so every card's amounts read alike (U15, U39); else the card's own. */
  money?: (cents: number) => string;
  now: number;
  flows: QuoteFlows;
}) {
  const [picked, setPicked] = React.useState<number | null>(null);
  const m = manufacturerOf(q.manufacturerId);
  if (!m) return null;
  const status = quoteStatusOf(q, now);
  const total = quoteTotalOf(q, now, order?.volume ?? picked ?? undefined);
  const money = listMoney ?? moneyFor(totalsOf(q));
  const partsReview = status === "received" && needsPartsReview(q);
  // Review Parts' Decline (owner 2026-11-30): the quote waits for the manufacturer's update; the way on is Messages.
  const partsDeclined = status === "received" && !!q.partsDeclined && !q.partsReviewed;
  const checkoutVolume = checkoutVolumeOf(q, now);
  const expired = status === "expired" ? expiredLineOf(q) : null;
  const message = (
    <LinkButton href={manufacturerMessageHref(m.id, draftId)} hierarchy={partsDeclined ? "primary" : "secondary"} aria-label={`Message ${m.name}`}>
      Message
    </LinkButton>
  );
  const button = (label: string, onClick: () => void, primary = false) => (
    <Button type="button" hierarchy={primary ? "primary" : "secondary"} size="md" className={TAP} onClick={onClick}>
      {label}
    </Button>
  );
  const reRequest = button("Re-Request", () => flows.reRequest(q.id));
  const actions = (() => {
    if (checkoutVolume !== null) {
      return (
        <>
          {message}
          <LinkButton href={checkoutHref(q.id, checkoutVolume)} hierarchy="primary">
            Continue to checkout
          </LinkButton>
        </>
      );
    }
    switch (status) {
      case "received":
        if (partsDeclined) {
          return (
            <>
              {button("Reject", () => flows.reject(q.id))}
              <Button type="button" hierarchy="secondary" size="md" className={TAP} disabled={!!q.revise} onClick={() => flows.revise(q.id)}>
                Request Revise
              </Button>
              {message}
            </>
          );
        }
        return (
          <>
            {message}
            {button("Reject", () => flows.reject(q.id))}
            <Button type="button" hierarchy="secondary" size="md" className={TAP} disabled={!!q.revise} onClick={() => flows.revise(q.id)}>
              Request Revise
            </Button>
            {partsReview
              ? button("Review Parts", () => flows.parts(q.id, "cents" in total ? total.volume : undefined), true)
              : button("View & Accept", () => flows.details(q.id, "cents" in total ? total.volume : undefined), true)}
          </>
        );
      case "pending":
        return (
          <>
            {message}
            {button("Withdraw", () => flows.withdraw(q.id))}
          </>
        );
      case "declined":
        return (
          <>
            {message}
            {button("View Reason", () => flows.reason(q.id))}
          </>
        );
      case "expired":
        return reRequest;
      case "withdrawn":
        return (
          <>
            {message}
            {reRequest}
          </>
        );
      case "accepted":
        return q.orderId ? (
          <LinkButton href={orderHref(q.orderId)} hierarchy="secondary">
            Go to Order
          </LinkButton>
        ) : null;
      default:
        return message;
    }
  })();

  // The line under the total: the volume, its price per unit, the lead time and how long a
  // received quote stands (E17, U15).
  const caption =
    "cents" in total
      ? [pcs(total.volume), perUnitText(total.cents, total.volume), leadTimeText(q.leadDays), status === "received" && q.validUntil !== undefined ? validUntilText(q.validUntil) : null]
          .filter(Boolean)
          .join(" · ")
      : (expired?.was ?? null);
  const minimum = "cents" in total && r ? minimumNoteOf(q, r) : null;
  const target = "cents" in total && r && status === "received" ? targetLineOf(r, total.volume) : null;
  const pickable = "cents" in total && status === "received" && q.prices.length > 1 && checkoutVolume === null;
  // The comparison only while the quote can still be chosen.
  const shown = status === "received" && checkoutVolume === null;

  return (
    <li className="flex min-w-0 flex-col rounded-xl border border-solid border-border bg-bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-8 py-6">
        <MfrAvatar m={m} size="md" />
        <div className="flex flex-wrap items-center gap-4">
          <SampleTag />
          {partsReview && <Badge tone="warning">Parts review needed</Badge>}
          {partsDeclined && <Badge tone="warning">Parts declined</Badge>}
          {status === "received" && q.revise && <Badge tone="info">Revised quote on its way</Badge>}
          <QuoteChip status={checkoutVolume !== null ? "accepted" : status} />
          <Menu
            label={`${m.name} quote actions`}
            align="end"
            items={[{ id: "view", label: "View Details", onSelect: () => flows.details(q.id, order?.volume) }]}
            trigger={(props) => (
              <IconButton
                {...props}
                type="button"
                hierarchy="ghost"
                size="md"
                aria-label={`${m.name} quote actions`}
                icon={<Icon icon={MoreHorizontalIcon} size={20} />}
                className="[@media(pointer:coarse)]:size-[var(--touch-min)]"
              />
            )}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-t border-solid border-border px-8 py-6">
        <div className="flex min-w-0 flex-col gap-1">
          {pickable && (
            <div className="mb-4">
              <VolumePick q={q} volume={total.volume} onPick={setPicked} money={money} />
            </div>
          )}
          <span className="text-sm leading-sm text-text-secondary">Quote Total</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-lg font-semibold leading-lg tabular-nums text-text-brand">{"cents" in total ? money(total.cents) : (expired?.title ?? total.text)}</span>
            {shown && "cents" in total && marks?.lowestAt.includes(total.volume) && <Badge tone="success">Lowest cost</Badge>}
            {shown && marks?.shortestLead && <Badge tone="info">Shortest lead time</Badge>}
          </span>
          {caption && <span className="text-sm leading-sm tabular-nums text-text-secondary">{caption}</span>}
          {shown && marks && marks.leftOut.length > 0 && (
            <span className="text-sm leading-sm text-text-secondary">
              <span className="font-medium text-text-primary">Not included:</span> {marks.leftOut.join(", ")}
            </span>
          )}
          {minimum && <span className="text-sm font-medium leading-sm text-text-warning">{minimum}</span>}
          {target && <span className="text-sm leading-sm tabular-nums text-text-secondary">{target}</span>}
          {partsDeclined && (
            <span className="text-sm leading-sm text-text-secondary">
              {q.revise ? `${m.name} is updating this quote.` : `You declined the suggested parts. Talk to ${m.name} in Messages: they can update this quote.`}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-4">{actions}</div>
      </div>
    </li>
  );
}
