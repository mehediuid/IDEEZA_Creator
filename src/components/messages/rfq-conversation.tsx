"use client";

// A conversation with a manufacturer about a manufacturing draft (Send to Manufacture, plan I01–I05,
// X13; AFT01–AFT05): the conversation as any other, plus
// - the manufacturing cards, drawn live from the manufacturing record (lib/manufacturing/chat.ts):
//   Quote Request Sent (with View Request), Quote Received / Revised Quote (I02: Item, Qty, Unit
//   price, Total, Lead time, Substitute, Valid until; Accept · Reject · Request Revise · Ask
//   question · View substitute while the quote stands), your Request Revise, Quote Accepted,
//   Order Created (View Order, the Arrives by date and where the money is, in the order page's
//   words: held by IDEEZA, then released, UX study U20/U21; U28: the manufacturer's question on
//   the order, answered right there while it says Needs your answer), and a line for a decline, a
//   withdrawal, an expiry, "not chosen";
// - View Quote in the header (F39: never Send Quote);
// - the same steps the Quotes page opens (I03): Accept → Quote Details, Reject → the confirm,
//   View substitute → Review Parts, Request Revise → its dialog, Ask question → the message box.
//   With the suggested parts declined (owner 2026-11-30) the card says so and Ask question leads.
// What a step did is said in this pane's own toast.

import * as React from "react";
import { Button, Textarea } from "@/components/ideeza";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { LinkButton, TAP } from "@/components/freelance/job/parts";
import { OrderChip, QuoteChip } from "@/components/manufacturing/kit";
import { useQuoteFlows, type QuoteFlows } from "@/components/manufacturing/quotes/quote-flows";
import { rfqCardsOf, type RfqCard } from "@/lib/manufacturing/chat";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import { dateText, pcs, usd } from "@/lib/manufacturing/money";
import { servicesWords } from "@/lib/manufacturing/price";
import { otherVolumesLine, quoteFactsOf } from "@/lib/manufacturing/quotes-view";
import { orderHref } from "@/lib/manufacturing/routes";
import { arrivesByText, shortDate } from "@/lib/manufacturing/checkout";
import { orderArrivesByOf, paymentLineOf } from "@/lib/manufacturing/orders-view";
import { answerOrderQuestion, deliveredAtOf, orderStatusOf, quoteOf, quoteStatusOf, requestOf, updateAfterTalk } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { ManufacturingData, Order } from "@/lib/manufacturing/types";
import type { Subject } from "@/lib/messages/types";
import { cn } from "@/lib/utils";
import { ConversationView } from "./conversation-view";
import type { TimelineCard } from "./timeline";

type Props = React.ComponentProps<typeof ConversationView>;
type RfqSubject = Extract<Subject, { kind: "rfq" }>;

export function RfqConversationView(props: Props & { subject: RfqSubject }) {
  return (
    <PostToastProvider>
      <RfqConversation {...props} />
    </PostToastProvider>
  );
}

/** The composer's box, for Ask question. */
function focusComposer() {
  document.querySelector<HTMLTextAreaElement>('section[aria-label="Conversation"] textarea')?.focus();
}

function RfqConversation(props: Props & { subject: RfqSubject }) {
  const { data, now } = useManufacturing();
  const toast = usePostToast();
  const flows = useQuoteFlows(toast);
  const { draftId, manufacturerId } = props.subject;
  const projectName = data.drafts.find((d) => d.id === draftId)?.projectName ?? props.subject.title;
  const cards: TimelineCard[] = rfqCardsOf(data, draftId, manufacturerId, now).map((card) => ({
    key: card.key,
    at: card.at,
    mine: card.mine,
    node: <RfqCardView card={card} data={data} now={now} item={projectName} flows={flows} />,
  }));
  // View Quote: the newest quote this manufacturer has for the draft.
  const requestIds = new Set(data.requests.filter((r) => r.draftId === draftId).map((r) => r.id));
  const latest = data.quotes
    .filter((q) => q.manufacturerId === manufacturerId && requestIds.has(q.requestId))
    .sort((a, b) => (requestOf(data, b.requestId)?.sentAt ?? 0) - (requestOf(data, a.requestId)?.sentAt ?? 0))[0];
  const order = latest?.orderId ? data.orders.find((o) => o.id === latest.orderId) : undefined;
  const actions = latest ? (
    <Button type="button" hierarchy="secondary" size="md" className={cn(TAP, "shrink-0")} onClick={() => flows.details(latest.id, order?.volume)}>
      View Quote
    </Button>
  ) : null;
  // After a Decline your message here is the talk the owner's rule asks for: the (sample)
  // manufacturer then updates its quote (rules.updateAfterTalk).
  const onSent = (conversationId: string) => {
    props.onSent(conversationId);
    const live = data.quotes.find(
      (q) => q.manufacturerId === manufacturerId && requestIds.has(q.requestId) && q.partsDeclined && !q.partsReviewed && !q.revise && quoteStatusOf(q, Date.now()) === "received",
    );
    if (live) changeManufacturing((d) => updateAfterTalk(d, live.id, Date.now()));
  };
  return <ConversationView {...props} onSent={onSent} extra={{ cards, actions, layers: flows.node }} />;
}

// ─────────────────────────── the cards ───────────────────────────

const CARD = "flex w-[min(360px,100%)] flex-col gap-5 rounded-xl border border-solid border-border bg-bg-surface px-6 py-6";
const SMALL = cn(TAP, "w-full");

function Head({ caption, title }: { caption: string; title: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm leading-sm text-text-secondary">{caption}</span>
      <span className="text-md font-semibold leading-md text-text-primary [overflow-wrap:anywhere]">{title}</span>
    </div>
  );
}

function Facts({ rows }: { rows: readonly { label: string; value: React.ReactNode; warn?: boolean }[] }) {
  return (
    <dl className="m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-3 rounded-lg bg-bg-subtle px-5 py-5">
      {rows.map((r) => (
        <React.Fragment key={r.label}>
          <dt className="text-md leading-md text-text-primary">{r.label}</dt>
          <dd className={cn("m-0 min-w-0 text-md leading-md [overflow-wrap:anywhere]", r.warn ? "font-medium text-text-warning" : "text-text-secondary")}>{r.value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

function RfqCardView({ card, data, now, item, flows }: { card: RfqCard; data: ManufacturingData; now: number; item: string; flows: QuoteFlows }) {
  const q = quoteOf(data, card.quoteId);
  const m = q ? manufacturerOf(q.manufacturerId) : null;
  if (!q || !m) return null;
  const qTitle = `${q.id} · ${m.name}`;

  if (card.kind === "line") {
    return <p className="m-0 max-w-[62ch] self-center text-center text-md leading-md text-text-secondary">{card.text}</p>;
  }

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
        <Button type="button" hierarchy="secondary" size="md" className={SMALL} onClick={() => flows.request(q.id)}>
          View Request
        </Button>
      </div>
    );
  }

  if (card.kind === "revise") {
    return (
      <div className={CARD}>
        <Head caption="Revised Quote Requested" title={qTitle} />
        <p className="m-0 whitespace-pre-line text-md leading-md text-text-primary">{card.message}</p>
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
    const orderStatus = orderStatusOf(order, now);
    const delivered = deliveredAtOf(order, now);
    return (
      <div className={CARD}>
        <Head caption="Order Created" title={`${order.id} · ${item}`} />
        <Facts
          rows={[
            { label: "Status", value: <OrderChip status={orderStatus} /> },
            { label: "Qty", value: pcs(order.volume) },
            { label: "Paid", value: usd(order.totalCents) },
            { label: "Delivery", value: delivered !== null ? `Delivered ${shortDate(delivered)}` : arrivesByText(orderArrivesByOf(order)) },
          ]}
        />
        <p className="m-0 text-sm leading-sm text-text-secondary">{paymentLineOf(order, orderStatus, manufacturerOf(order.manufacturerId)?.name ?? "the manufacturer", delivered)}</p>
        {order.question && order.question.at <= now && <OrderQuestion order={order} waiting={orderStatus === "needs_answer"} />}
        <LinkButton href={orderHref(order.id)} hierarchy="secondary" className="w-full">
          View Order
        </LinkButton>
      </div>
    );
  }

  // A quote: an older one reads its own price from then and points at the revision.
  if (!card.live) {
    return (
      <div className={CARD}>
        <Head caption={card.revised ? "Revised Quote" : "Quote Received"} title={qTitle} />
        <p className="m-0 text-md leading-md text-text-secondary">
          {card.note ? `${card.note}. ` : ""}Replaced by the revised quote below.
        </p>
      </div>
    );
  }
  const status = quoteStatusOf(q, now);
  const order = q.orderId ? data.orders.find((o) => o.id === q.orderId) : undefined;
  const facts = quoteFactsOf(q, item, order?.volume);
  const shown = order?.volume ?? q.prices[0]?.volume ?? 0;
  const also = otherVolumesLine(q, shown);
  const open = status === "received";
  const noSubs = q.substitutes.length === 0;
  // Review Parts' Decline (owner 2026-11-30): talking it over is the way on, so Ask question leads.
  const declined = open && !!q.partsDeclined && !q.partsReviewed;
  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-4">
        <Head caption={card.revised ? "Revised Quote" : "Quote Received"} title={qTitle} />
        {!open && <QuoteChip status={status} />}
      </div>
      <Facts rows={facts} />
      {also && <p className="m-0 text-sm leading-sm text-text-secondary">{also}</p>}
      {open && q.revise && (
        <p className="m-0 text-sm leading-sm text-text-secondary">
          {declined ? `${manufacturerOf(q.manufacturerId)?.name ?? "The manufacturer"} is updating this quote.` : "You asked for a revised quote; it's on its way."}
        </p>
      )}
      {declined && !q.revise && (
        <p className="m-0 text-sm leading-sm text-text-secondary">You declined the suggested parts. Write to them here: they can update this quote with your own parts.</p>
      )}
      {open && (
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" hierarchy={declined ? "secondary" : "primary"} size="md" className={SMALL} onClick={() => flows.details(q.id)}>
            Accept
          </Button>
          <Button type="button" hierarchy="secondary" size="md" className={SMALL} onClick={() => flows.reject(q.id)}>
            Reject
          </Button>
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={SMALL}
            disabled={!!q.revise}
            title={q.revise ? "A revised quote is already on its way." : undefined}
            onClick={() => flows.revise(q.id)}
          >
            Request Revise
          </Button>
          <Button type="button" hierarchy={declined ? "primary" : "secondary"} size="md" className={SMALL} onClick={focusComposer}>
            Ask question
          </Button>
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={cn(SMALL, "col-span-2")}
            disabled={noSubs}
            title={noSubs ? "This quote suggests no other parts." : undefined}
            onClick={() => flows.parts(q.id)}
          >
            View substitute
          </Button>
        </div>
      )}
    </div>
  );
}

/** U28: the manufacturer's one question on an order, and your answer. While the order says Needs
 *  your answer, the answer is written here; production goes on once it's sent. */
function OrderQuestion({ order, waiting }: { order: Order; waiting: boolean }) {
  const toast = usePostToast();
  const [text, setText] = React.useState("");
  const [shown, setShown] = React.useState<string | null>(null);
  const q = order.question;
  const fieldId = React.useId();
  const errorId = React.useId();
  if (!q) return null;
  const send = () => {
    const r = changeManufacturing((d) => answerOrderQuestion(d, order.id, text, Date.now()));
    if (!r.ok) return setShown(r.reason);
    setShown(null);
    setText("");
    toast("Answer sent. Production goes on.");
  };
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-solid border-border px-5 py-5">
      <span className="text-sm font-medium leading-sm text-text-secondary">{`Question · ${shortDate(q.at)}`}</span>
      <p className="m-0 text-md leading-md text-text-primary">{q.text}</p>
      {q.answer ? (
        <p className="m-0 text-md leading-md text-text-secondary">{`Your answer: ${q.answer.text}`}</p>
      ) : waiting ? (
        <>
          <label htmlFor={fieldId} className="text-md leading-md text-[color:var(--color-input-label)]">
            Your answer
          </label>
          <Textarea id={fieldId} rows={3} maxLength={2000} value={text} onValueChange={setText} aria-invalid={!!shown || undefined} aria-describedby={shown ? errorId : undefined} />
          {shown && (
            <p id={errorId} role="alert" className="m-0 text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {shown}
            </p>
          )}
          <Button type="button" hierarchy="primary" size="md" className={SMALL} onClick={send}>
            Send answer
          </Button>
        </>
      ) : null}
    </div>
  );
}
