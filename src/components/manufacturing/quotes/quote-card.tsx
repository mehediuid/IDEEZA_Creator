"use client";

// One quote card on the Quotes page (plan E03–E08, X10; RQ07, RQ08, RQ11, CO23): the manufacturer
// (initials, name, ★ · place, Sample manufacturer), the status chip, ⋯ View Details, then "Quote
// Total" and the buttons its status has:
// Quote Received — Message · Reject · Accept Quote (E04, E10: one action, one word);
// Pending — Message · Withdraw; Declined — Message · View Reason; Expired — Re-Request;
// Accepted — Go to Order; Rejected, Not chosen — Message; Withdrawn — Message · Re-Request.
// UX study round 1: the total says its price per unit (U16); an expired quote keeps what it was
// ("Quote expired on 27 Nov 2026 · was $4,154 for 100 pcs", U18); Re-Request opens Request Quote
// filled in (U41); Accept & Continue left before paying reads Accepted · Continue to checkout (U43).

import * as React from "react";
import { MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, Menu } from "@/components/ideeza";
import { LinkButton, TAP } from "@/components/freelance/job/parts";
import { MfrAvatar, QuoteChip, SampleTag } from "@/components/manufacturing/kit";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import { dateText, pcs, usd } from "@/lib/manufacturing/money";
import { checkoutVolumeOf, expiredLineOf, perUnitText, quoteTotalOf } from "@/lib/manufacturing/quotes-view";
import { checkoutHref, orderHref } from "@/lib/manufacturing/routes";
import { quoteStatusOf } from "@/lib/manufacturing/rules";
import type { Order, Quote } from "@/lib/manufacturing/types";
import { manufacturerMessageHref } from "@/lib/messages/rfq-thread";
import type { QuoteFlows } from "./quote-flows";

export function QuoteCard({ quote: q, draftId, order, now, flows }: { quote: Quote; draftId: string; order: Order | null; now: number; flows: QuoteFlows }) {
  const m = manufacturerOf(q.manufacturerId);
  if (!m) return null;
  const status = quoteStatusOf(q, now);
  const total = quoteTotalOf(q, now, order?.volume);
  const checkoutVolume = checkoutVolumeOf(q, now);
  const expired = status === "expired" ? expiredLineOf(q) : null;
  const message = (
    <LinkButton href={manufacturerMessageHref(m.id, draftId)} hierarchy="secondary" aria-label={`Message ${m.name}`}>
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
        return (
          <>
            {message}
            {button("Reject", () => flows.reject(q.id))}
            {button("Accept Quote", () => flows.details(q.id), true)}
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

  // The line under the total: the volume, and how long a received quote stands (E17).
  const caption =
    "cents" in total
      ? [pcs(total.volume), perUnitText(total.cents, total.volume), status === "received" && q.validUntil !== undefined ? `Valid until ${dateText(q.validUntil)}` : null, status === "received" && q.prices.length > 1 ? `${q.prices.length} volumes quoted` : null]
          .filter(Boolean)
          .join(" · ")
      : (expired?.was ?? null);

  return (
    <li className="flex min-w-0 flex-col rounded-xl border border-solid border-border bg-bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-8 py-6">
        <MfrAvatar m={m} size="md" />
        <div className="flex flex-wrap items-center gap-4">
          <SampleTag />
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
          <span className="text-sm leading-sm text-text-secondary">Quote Total</span>
          <span className="text-lg font-semibold leading-lg tabular-nums text-text-brand">{"cents" in total ? usd(total.cents) : (expired?.title ?? total.text)}</span>
          {caption && <span className="text-sm leading-sm text-text-secondary">{caption}</span>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-4">{actions}</div>
      </div>
    </li>
  );
}
