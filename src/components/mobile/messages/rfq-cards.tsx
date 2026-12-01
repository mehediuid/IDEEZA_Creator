"use client";

// A conversation with a manufacturer on the phone (owner 2026-12-01: every demo conversation shows
// in Messages, and a manufacturer's isn't blank): the web's manufacturing cards
// (lib/manufacturing/chat.ts rfqCardsOf, the same cards components/messages/rfq-conversation.tsx
// draws), read-only in the phone's own form, placed between the messages by time. Manufacturing is
// on the website only, so a quote's Accept · Reject · Request Revise and an order's page open
// there, in a new tab; the conversation itself (asking a question) works here.

import * as React from "react";
import { Globe02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button } from "@/components/ideeza/button";
import { OrderChip, QuoteChip } from "@/components/manufacturing/kit";
import { arrivesByText, shortDate } from "@/lib/manufacturing/checkout";
import { rfqCardsOf, type RfqCard } from "@/lib/manufacturing/chat";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import { dateText, pcs, usd } from "@/lib/manufacturing/money";
import { orderArrivesByOf, paymentLineOf } from "@/lib/manufacturing/orders-view";
import { servicesWords } from "@/lib/manufacturing/price";
import { otherVolumesLine, quoteFactsOf } from "@/lib/manufacturing/quotes-view";
import { orderHref, quotesHref } from "@/lib/manufacturing/routes";
import { deliveredAtOf, orderStatusOf, quoteOf, quoteStatusOf, requestOf } from "@/lib/manufacturing/rules";
import { useManufacturing } from "@/lib/manufacturing/store";
import type { ManufacturingData } from "@/lib/manufacturing/types";
import type { Subject } from "@/lib/messages/types";
import { cn } from "@/lib/utils";
import { T } from "../type";
import type { ThreadCard } from "./timeline";

const NONE: ThreadCard[] = [];

/** The cards of a manufacturer conversation, for the phone's timeline; none for any other conversation. */
export function usePhoneRfqCards(subject: Subject): ThreadCard[] {
  const { hydrated, data, now } = useManufacturing();
  return React.useMemo(() => {
    if (subject.kind !== "rfq" || !hydrated) return NONE;
    const { draftId, manufacturerId } = subject;
    const item = data.drafts.find((d) => d.id === draftId)?.projectName ?? subject.title;
    return rfqCardsOf(data, draftId, manufacturerId, now).map((card) => ({
      key: card.key,
      at: card.at,
      mine: card.kind === "line" ? null : card.mine,
      node: <PhoneRfqCard card={card} data={data} now={now} item={item} draftId={draftId} />,
    }));
  }, [subject, hydrated, data, now]);
}

/** Manufacturing pages are on the website: open one there, in a new tab. */
function openOnWeb(href: string) {
  window.open(new URL(href, window.location.origin).toString(), "_blank", "noopener,noreferrer");
}

const CARD = "flex w-[280px] max-w-full flex-col gap-4 rounded-xl border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface px-6 py-5";

function Head({ caption, title, chip }: { caption: string; title: string; chip?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col">
        <span className={cn(T.meta, "text-text-tertiary")}>{caption}</span>
        <span className={cn(T.rowTitle, "[overflow-wrap:anywhere]")}>{title}</span>
      </div>
      {chip}
    </div>
  );
}

function Facts({ rows }: { rows: readonly { label: string; value: React.ReactNode; warn?: boolean }[] }) {
  return (
    <dl className="m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1">
      {rows.map((r) => (
        <React.Fragment key={r.label}>
          <dt className={cn(T.meta, "text-text-tertiary")}>{r.label}</dt>
          <dd className={cn(T.meta, "m-0 min-w-0 [overflow-wrap:anywhere]", r.warn ? "font-medium text-text-warning" : "text-text-primary")}>{r.value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

function WebButton({ label, href }: { label: string; href: string }) {
  return (
    <Button
      type="button"
      hierarchy="secondary"
      size="md"
      className="w-full"
      iconLeading={<Icon icon={Globe02Icon} size={16} />}
      onClick={() => openOnWeb(href)}
    >
      {label}
    </Button>
  );
}

function PhoneRfqCard({ card, data, now, item, draftId }: { card: RfqCard; data: ManufacturingData; now: number; item: string; draftId: string }) {
  const q = quoteOf(data, card.quoteId);
  const m = q ? manufacturerOf(q.manufacturerId) : null;
  if (!q || !m) return null;
  const qTitle = `${q.id} · ${m.name}`;

  if (card.kind === "line") return <p className={cn(T.meta, "max-w-[280px] text-center text-text-tertiary")}>{card.text}</p>;

  if (card.kind === "sent") {
    const r = requestOf(data, card.requestId);
    if (!r) return null;
    return (
      <div className={CARD}>
        <Head caption={card.again ? "Quote Request Sent Again" : "Quote Request Sent"} title={`Quote request ${r.id} · ${item}`} />
        <Facts
          rows={[
            { label: "Services", value: servicesWords(r.services) },
            { label: "Volume", value: r.volumes.map((v) => pcs(v)).join(" · ") },
            { label: "Need by", value: dateText(r.timeline.to) },
            { label: "Files", value: `${r.files.length} ${r.files.length === 1 ? "file" : "files"}` },
          ]}
        />
      </div>
    );
  }

  if (card.kind === "revise") {
    return (
      <div className={CARD}>
        <Head caption="Revised Quote Requested" title={qTitle} />
        <p className={cn(T.body, "m-0 whitespace-pre-line text-text-primary")}>{card.message}</p>
      </div>
    );
  }

  if (card.kind === "accepted") {
    const order = card.orderId ? data.orders.find((o) => o.id === card.orderId) : undefined;
    const facts = quoteFactsOf(q, item, order?.volume).filter((f) => f.label === "Qty" || f.label === "Total" || f.label === "Lead time");
    return (
      <div className={CARD}>
        <Head caption="Quote Accepted" title={qTitle} />
        <Facts rows={facts} />
      </div>
    );
  }

  if (card.kind === "order") {
    const order = data.orders.find((o) => o.id === card.orderId);
    if (!order) return null;
    const status = orderStatusOf(order, now);
    const delivered = deliveredAtOf(order, now);
    const question = order.question && order.question.at <= now ? order.question : null;
    return (
      <div className={CARD}>
        <Head caption="Order Created" title={`${order.id} · ${item}`} chip={<OrderChip status={status} />} />
        <Facts
          rows={[
            { label: "Qty", value: pcs(order.volume) },
            { label: "Paid", value: usd(order.totalCents) },
            { label: "Delivery", value: delivered !== null ? `Delivered ${shortDate(delivered)}` : arrivesByText(orderArrivesByOf(order)) },
          ]}
        />
        <p className={cn(T.meta, "m-0")}>{paymentLineOf(order, status, manufacturerOf(order.manufacturerId)?.name ?? "the manufacturer", delivered)}</p>
        {question && (
          <div className="flex flex-col gap-1 rounded-lg bg-bg-subtle px-5 py-4">
            <span className={cn(T.meta, "text-text-tertiary")}>{`Question · ${shortDate(question.at)}`}</span>
            <p className={cn(T.body, "m-0 text-text-primary")}>{question.text}</p>
            <p className={cn(T.meta, "m-0")}>{question.answer ? `Your answer: ${question.answer.text}` : status === "needs_answer" ? "Answer it on the website." : null}</p>
          </div>
        )}
        <WebButton label="View order on the web" href={orderHref(order.id)} />
      </div>
    );
  }

  // A quote: an older one points at the revision below.
  if (!card.live) {
    return (
      <div className={CARD}>
        <Head caption={card.revised ? "Revised Quote" : "Quote Received"} title={qTitle} />
        <p className={cn(T.meta, "m-0")}>{card.note ? `${card.note}. ` : ""}Replaced by the revised quote below.</p>
      </div>
    );
  }
  const status = quoteStatusOf(q, now);
  const order = q.orderId ? data.orders.find((o) => o.id === q.orderId) : undefined;
  const shown = order?.volume ?? q.prices[0]?.volume ?? 0;
  const also = otherVolumesLine(q, shown);
  const open = status === "received";
  return (
    <div className={CARD}>
      <Head caption={card.revised ? "Revised Quote" : "Quote Received"} title={qTitle} chip={open ? undefined : <QuoteChip status={status} />} />
      <Facts rows={quoteFactsOf(q, item, order?.volume)} />
      {also && <p className={cn(T.meta, "m-0")}>{also}</p>}
      {open && q.revise && <p className={cn(T.meta, "m-0")}>You asked for a revised quote; it’s on its way.</p>}
      {open && <p className={cn(T.meta, "m-0")}>Accept it, reject it or ask for a revised quote on the website.</p>}
      {open && <WebButton label="Open on the web" href={quotesHref(draftId)} />}
    </div>
  );
}
