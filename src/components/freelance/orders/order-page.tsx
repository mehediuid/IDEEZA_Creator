"use client";

// One order (plan C05–C17, C43; S22, S30–S32). An hourly order is builder E's work diary
// (HourlyOrder, drawn inside this frame). A Fixed or Milestone order is:
// - the header: Orders › title, the title, chips (status, type, any request — C43), "<name> · Due
//   <date>", Message, and ⋮ Order Details ·
//   Request Cancellation · Request a refund · Dispute (C06);
// - each request's one line (C43), then the alert for what waits: a milestone delivery's 14 days
//   (C07) or the fixed order's escrow words (F13, C15) — nothing when nothing waits;
// - the step table (Milestone C08, Fixed C14), "Freelancer received the full $x" under a released
//   row (90%, F15), and Delivery Files once a delivery has come (F14, C16), Approve · Revision only
//   while it waits for review.
// Approve asks first with the amount and the freelancer's share (X3, C11); Revision asks one
// question and also sends the note to Messages (X2, C12); Fund Escrow on a later milestone asks
// first, naming the saved way to pay, then pays from the Demo wallet (X4, C13, builder C's hook);
// with no wallet connected yet the wallet's own dialog connects it first.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreVerticalIcon, PackageSearchIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, IconButton, Menu, ModalFrame, PageHeader, StateCard, Textarea, buttonVariants, type BadgeTone } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { HourlyOrder } from "@/components/freelance/hourly/hourly-order";
import { useFundStep } from "@/components/freelance/pay/use-fund";
import { sendJobNote } from "@/lib/messages/job-thread";
import { PAY_WORD } from "@/lib/freelance/catalog";
import { dateText, feeOf, usd2, withFee } from "@/lib/freelance/money";
import { firstNameOf, freelancerOf } from "@/lib/freelance/people";
import { ORDERS_HREF, freelancerMessageHref, orderDetailsHref } from "@/lib/freelance/routes";
import {
  ORDER_STATE_LABEL,
  REQUEST_NOUN,
  approveCopy,
  nextToFund,
  openRequestOf,
  orderStateOf,
  paidOn,
  releaseStep,
  requestLines,
  requestRevision,
  reviewDaysLeft,
} from "@/lib/freelance/rules";
import { changeFreelance, useFreelance } from "@/lib/freelance/store";
import type { FreelanceData, Order, OrderRequestKind, OrderStep } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";
import { FreelanceFrame } from "../freelance-frame";
import { AttachmentGrid, OrderStateChip, Panel, StepChip } from "../kit";
import { CancelDialog, DisputeDialog, FieldLabel, RefundDialog } from "./request-dialogs";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** C43: a request's chip on the order. */
const REQUEST_TONE: Record<OrderRequestKind, BadgeTone> = { refund: "info", cancel: "warning", dispute: "error", disputeHours: "error" };

export function OrderPage({ orderId }: { orderId: string }) {
  return (
    <FreelanceFrame active="orders">
      <OrderBody orderId={orderId} />
    </FreelanceFrame>
  );
}

function OrderBody({ orderId }: { orderId: string }) {
  const { hydrated, data, now } = useFreelance();
  if (!hydrated) return null;
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return <OrderNotFound />;
  if (order.payType === "hourly") return <HourlyOrder orderId={orderId} />;
  return <StepOrder order={order} data={data} now={now} />;
}

/** An order that isn't in this account's record (a stale link, another browser's order). */
export function OrderNotFound() {
  return (
    <div className="flex justify-center pt-12">
      <StateCard
        tone="empty"
        titleAs="h1"
        icon={<Icon icon={PackageSearchIcon} size={32} />}
        title="This order isn't here"
        body="It may have been removed, or it was made in another browser."
        action={
          <Link href={ORDERS_HREF} className={buttonVariants({ hierarchy: "primary", size: "md", className: TAP })}>
            Go to Orders
          </Link>
        }
      />
    </div>
  );
}

// ─────────────────────────── a Fixed or Milestone order ───────────────────────────

type Dialog = { kind: "approve" | "revision" | "fund"; stepId: string } | { kind: "request"; request: Exclude<OrderRequestKind, "disputeHours"> } | null;

function StepOrder({ order, data, now }: { order: Order; data: FreelanceData; now: number }) {
  const router = useRouter();
  const toast = usePostToast();
  const { fund, busy, ready, payWith } = useFundStep();
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const [funding, setFunding] = React.useState<string | null>(null);
  const f = freelancerOf(order.freelancerId);
  const first = firstNameOf(f);
  const state = orderStateOf(order);
  const milestone = order.payType === "milestone";
  const lines = requestLines(order);
  const stepLabel = (step: OrderStep) => (milestone ? `Milestone ${order.steps.indexOf(step) + 1}` : "The order");

  const fundNow = async (step: OrderStep) => {
    setDialog(null);
    setFunding(step.id);
    const r = await fund(order, step);
    setFunding(null);
    toast(r.ok ? `${stepLabel(step)} funded` : r.reason);
  };

  const approve = (step: OrderStep) => {
    const r = changeFreelance((d) => releaseStep(d, order.id, step.id, Date.now()));
    setDialog(null);
    toast(r.ok ? `Released ${usd2(step.amount)} to ${first}` : r.reason);
  };

  // C06: a request already sent can't go again; a refund needs something paid; a finished
  // order has nothing to cancel.
  const sentHint = (kind: OrderRequestKind) => (openRequestOf(order, kind) ? `You've already sent a ${REQUEST_NOUN[kind]} on this order.` : undefined);
  const cancelHint = sentHint("cancel") ?? (state === "completed" ? "This order is already complete." : undefined);
  const refundHint = sentHint("refund") ?? (paidOn(data, order.id) ? undefined : "Nothing has been paid on this order yet.");
  const disputeHint = sentHint("dispute");

  const review = order.steps.find((s) => s.status === "review");
  const fixedStep = !milestone ? order.steps[0] : undefined;
  const escrowWaits = !!fixedStep && (fixedStep.status === "escrow" || fixedStep.status === "review" || fixedStep.status === "revision");

  const openStep = dialog && dialog.kind !== "request" ? order.steps.find((s) => s.id === dialog.stepId) : undefined;

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "Orders", href: ORDERS_HREF }, { label: order.title }]} />}
        title={order.title}
        descriptionClassName="flex flex-wrap items-center gap-x-6 gap-y-2 text-md leading-md text-text-secondary"
        description={
          <>
            <OrderStateChip state={state} label={ORDER_STATE_LABEL[state]} />
            <Badge tone="neutral">{PAY_WORD[order.payType]}</Badge>
            {lines.map((l) => (
              <Badge key={l.kind} tone={REQUEST_TONE[l.kind]}>
                {l.chip}
              </Badge>
            ))}
            <span>{`${f.name} · Due ${dateText(order.due)}`}</span>
          </>
        }
        actions={
          <>
            <Link href={freelancerMessageHref(order.freelancerId, order.jobId)} className={buttonVariants({ hierarchy: "tonal", size: "md", className: TAP })}>
              Message
            </Link>
            <Menu
              label="Order actions"
              align="end"
              items={[
                { id: "details", label: "Order Details", onSelect: () => router.push(orderDetailsHref(order.id)) },
                { id: "cancel", label: "Request Cancellation", disabled: !!cancelHint, hint: cancelHint, onSelect: () => setDialog({ kind: "request", request: "cancel" }) },
                { id: "refund", label: "Request a refund", disabled: !!refundHint, hint: refundHint, onSelect: () => setDialog({ kind: "request", request: "refund" }) },
                { id: "dispute", label: "Dispute", disabled: !!disputeHint, hint: disputeHint, onSelect: () => setDialog({ kind: "request", request: "dispute" }) },
              ]}
              trigger={(props) => (
                <IconButton
                  {...props}
                  type="button"
                  hierarchy="ghost"
                  size="md"
                  aria-label="More order actions"
                  icon={<Icon icon={MoreVerticalIcon} size={20} />}
                  className="max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
                />
              )}
            />
          </>
        }
      />

      <div className="flex flex-col gap-12">
        {lines.length > 0 && (
          <ul role="list" aria-label="Requests on this order" className="m-0 flex flex-col gap-2 p-0">
            {lines.map((l) => (
              <li key={l.kind} className="text-md leading-md text-text-secondary">
                {l.line}
              </li>
            ))}
          </ul>
        )}

        {milestone && review && <ReviewBanner days={reviewDaysLeft(review, now)} />}
        {escrowWaits && (
          <Banner tone="attention">
            The full amount is in escrow and goes to the freelancer in full (you paid IDEEZA&apos;s 10% fee on top when you funded it). It releases on its own 14 days after delivery if you don&apos;t answer.
          </Banner>
        )}

        <StepTable
          order={order}
          now={now}
          busy={busy}
          funding={funding}
          onApprove={(s) => setDialog({ kind: "approve", stepId: s.id })}
          onRevision={(s) => setDialog({ kind: "revision", stepId: s.id })}
          onFund={(s) => (ready ? setDialog({ kind: "fund", stepId: s.id }) : void fundNow(s))}
        />

        <DeliveryPanels
          order={order}
          onApprove={(s) => setDialog({ kind: "approve", stepId: s.id })}
          onRevision={(s) => setDialog({ kind: "revision", stepId: s.id })}
        />
      </div>

      {openStep && dialog?.kind === "fund" && payWith && (
        <ConfirmDialog
          open
          tone="primary"
          title={`Fund ${stepLabel(openStep)}?`}
          confirmLabel={`Fund Escrow — ${usd2(withFee(openStep.amount))}`}
          onConfirm={() => void fundNow(openStep)}
          onCancel={() => setDialog(null)}
        >
          {`${usd2(openStep.amount)} goes into escrow for ${first}, plus the 10% platform fee (${usd2(feeOf(openStep.amount))}): ${usd2(withFee(openStep.amount))} from ${payWith}. ${first} can start this milestone once it's funded.`}
        </ConfirmDialog>
      )}
      {openStep && dialog?.kind === "approve" && (
        <ApproveDialog order={order} step={openStep} onConfirm={() => approve(openStep)} onCancel={() => setDialog(null)} />
      )}
      <RevisionDialog
        open={!!openStep && dialog?.kind === "revision"}
        order={order}
        step={openStep}
        what={openStep ? (milestone ? `${stepLabel(openStep)} · ${openStep.title}` : openStep.title) : ""}
        onClose={() => setDialog(null)}
        onSent={() => {
          setDialog(null);
          toast("Revision requested");
        }}
      />
      <CancelDialog order={order} open={dialog?.kind === "request" && dialog.request === "cancel"} onClose={() => setDialog(null)} />
      <RefundDialog order={order} open={dialog?.kind === "request" && dialog.request === "refund"} onClose={() => setDialog(null)} />
      <DisputeDialog order={order} open={dialog?.kind === "request" && dialog.request === "dispute"} onClose={() => setDialog(null)} />
    </>
  );
}

/** C07: a milestone delivery waits for your answer. */
function ReviewBanner({ days }: { days: number }) {
  return (
    <Banner tone="attention">
      <strong className="font-semibold">Delivery submitted for review.</strong> You have{" "}
      <strong className="font-semibold">{`${days} ${days === 1 ? "day" : "days"}`}</strong> to approve or request a revision — funds auto-release after that.
    </Banner>
  );
}

// ─────────────────────────── the step table (C08, C09, C14) ───────────────────────────

type StepHandlers = {
  onApprove: (s: OrderStep) => void;
  onRevision: (s: OrderStep) => void;
  onFund: (s: OrderStep) => void;
};

/** What a row offers (C08): Paid · Approve + Revision · Waiting for delivery · Fund Escrow. A later
 *  milestone than the next to fund shows Fund Escrow greyed, with the step to fund first. */
function StepAction({ order, step, busy, funding, onApprove, onRevision, onFund }: { order: Order; step: OrderStep; busy: boolean; funding: string | null } & StepHandlers) {
  if (step.status === "released") return <span className="text-md font-medium leading-md text-text-success">Paid</span>;
  if (step.status === "escrow" || step.status === "revision") return <span className="text-md leading-md text-text-tertiary">Waiting for delivery</span>;
  if (step.status === "review") {
    return (
      <span className="flex flex-wrap items-center gap-4">
        <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => onApprove(step)}>
          Approve
        </Button>
        <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => onRevision(step)}>
          Revision
        </Button>
      </span>
    );
  }
  const next = nextToFund(order);
  if (next && next.id !== step.id) {
    return (
      <span className="flex flex-col items-start gap-1">
        <Button type="button" hierarchy="primary" size="md" disabled className={TAP}>
          Fund Escrow
        </Button>
        <span className="text-sm leading-sm text-text-secondary">{`Fund milestone ${order.steps.indexOf(next) + 1} first`}</span>
      </span>
    );
  }
  return (
    <Button type="button" hierarchy="primary" size="md" loading={funding === step.id} disabled={busy && funding !== step.id} className={TAP} onClick={() => onFund(step)}>
      Fund Escrow
    </Button>
  );
}

/** C09 / F15: under a released row, what the freelancer got: all of it (the fee was paid on top). */
function ReleasedLine({ step }: { step: OrderStep }) {
  if (step.status !== "released") return null;
  return <span className="text-sm leading-sm text-text-success">{`Freelancer received the full ${usd2(step.amount)}`}</span>;
}

function StepTable({ order, now, busy, funding, ...handlers }: { order: Order; now: number; busy: boolean; funding: string | null } & StepHandlers) {
  const milestone = order.payType === "milestone";
  const caption = milestone ? "Milestones" : "Delivery";
  const th = "px-8 py-6 text-sm font-semibold leading-sm text-text-secondary";
  const td = "px-8 py-6 align-middle text-md leading-md text-text-primary";
  return (
    <div className="[container-type:inline-size]">
      <div className="hidden overflow-x-auto rounded-xl border border-solid border-border [@container(min-width:720px)]:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-bg-subtle">
            <tr>
              {milestone && (
                <th scope="col" className={cn(th, "whitespace-nowrap")}>
                  Number
                </th>
              )}
              <th scope="col" className={th}>
                Deliverable
              </th>
              <th scope="col" className={th}>
                Escrow
              </th>
              <th scope="col" className={th}>
                Status
              </th>
              <th scope="col" className={th}>
                {milestone ? "Action" : <span className="sr-only">Action</span>}
              </th>
            </tr>
          </thead>
          <tbody>
            {order.steps.map((s, i) => (
              <tr key={s.id} className="border-t border-solid border-border-subtle">
                {milestone && <td className={cn(td, "tabular-nums")}>{i + 1}</td>}
                <th scope="row" className={cn(td, "font-regular")}>
                  <span className="flex flex-col gap-1">
                    <span>{s.title}</span>
                    <ReleasedLine step={s} />
                  </span>
                </th>
                <td className={cn(td, "whitespace-nowrap tabular-nums")}>{usd2(s.amount)}</td>
                <td className={td}>
                  <StepChip status={s.status} daysLeft={reviewDaysLeft(s, now)} />
                </td>
                <td className={td}>
                  <StepAction order={order} step={s} busy={busy} funding={funding} {...handlers} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul role="list" aria-label={caption} className="m-0 flex flex-col gap-6 p-0 [@container(min-width:720px)]:hidden">
        {order.steps.map((s, i) => (
          <li key={s.id} className="flex flex-col gap-4 rounded-xl border border-solid border-border bg-bg-surface px-8 py-6">
            <span className="flex flex-col gap-1">
              <span className="text-md font-medium leading-md text-text-primary">{milestone ? `${i + 1}. ${s.title}` : s.title}</span>
              <ReleasedLine step={s} />
            </span>
            <dl className="m-0 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-6">
                <dt className="text-sm leading-sm text-text-secondary">Escrow</dt>
                <dd className="m-0 text-md leading-md tabular-nums text-text-primary">{usd2(s.amount)}</dd>
              </div>
              <div className="flex items-center justify-between gap-6">
                <dt className="text-sm leading-sm text-text-secondary">Status</dt>
                <dd className="m-0">
                  <StepChip status={s.status} daysLeft={reviewDaysLeft(s, now)} />
                </dd>
              </div>
            </dl>
            <StepAction order={order} step={s} busy={busy} funding={funding} {...handlers} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─────────────────────────── Delivery Files (C10, C16) ───────────────────────────

/** A panel per delivery that came, the one waiting for review first; Approve · Revision only on it. */
function DeliveryPanels({ order, onApprove, onRevision }: { order: Order } & Omit<StepHandlers, "onFund">) {
  const milestone = order.payType === "milestone";
  const delivered = order.steps
    .filter((s) => s.files.length > 0)
    .sort((a, b) => (a.status === "review" ? -1 : b.status === "review" ? 1 : (b.deliveredAt ?? 0) - (a.deliveredAt ?? 0)));
  if (!delivered.length) return null;
  return (
    <>
      {delivered.map((s) => {
        const title = milestone ? `Delivery Files — Milestone ${order.steps.indexOf(s) + 1}` : "Delivery Files";
        return (
          <Panel key={s.id} title={title}>
            <AttachmentGrid files={s.files} label={title} />
            {s.status === "review" && (
              <div className="flex flex-wrap items-center gap-4">
                <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => onApprove(s)}>
                  Approve
                </Button>
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => onRevision(s)}>
                  Revision
                </Button>
              </div>
            )}
          </Panel>
        );
      })}
    </>
  );
}

// ─────────────────────────── Approve (X3, C11) and Revision (X2, C12) ───────────────────────────

function ApproveDialog({ order, step, onConfirm, onCancel }: { order: Order; step: OrderStep; onConfirm: () => void; onCancel: () => void }) {
  const copy = approveCopy(order, step);
  return (
    <ConfirmDialog open tone="primary" title={copy.title} confirmLabel={copy.confirm} onConfirm={onConfirm} onCancel={onCancel}>
      {copy.body}
    </ConfirmDialog>
  );
}

function RevisionDialog({
  open,
  order,
  step,
  what,
  onClose,
  onSent,
}: {
  open: boolean;
  order: Order;
  step: OrderStep | undefined;
  /** "Milestone 2 · Routing and DRC clean", or the fixed order's deliverable. */
  what: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [note, setNote] = React.useState("");
  const [shown, setShown] = React.useState<string | null>(null);
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setNote("");
      setShown(null);
    }
  }
  const noteId = React.useId();
  const errorId = React.useId();
  const blocked = !note.trim();
  const send = () => {
    if (!step) return;
    if (blocked) {
      setShown("Say what should change.");
      return;
    }
    const r = changeFreelance((d) => requestRevision(d, order.id, step.id, note, Date.now()));
    if (!r.ok) {
      setShown(r.reason);
      return;
    }
    void sendJobNote(order.freelancerId, order.jobId, note.trim());
    onSent();
  };
  return (
    <ModalFrame
      open={open && !!step}
      onClose={onClose}
      size="sm"
      title="Request a revision"
      description={what || undefined}
      footer={
        <div className="flex w-full flex-col gap-6">
          {shown && (
            <p id={errorId} role="alert" className="m-0 text-md leading-md text-text-error">
              {shown}
            </p>
          )}
          <div className="grid w-full grid-cols-2 gap-6">
            <Button type="button" hierarchy="secondary" size="lg" className={cn("w-full", TAP)} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              hierarchy="primary"
              size="lg"
              aria-disabled={blocked || undefined}
              aria-describedby={shown ? errorId : undefined}
              className={cn("w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]", TAP)}
              onClick={send}
            >
              Request Revision
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-2">
        <FieldLabel htmlFor={noteId}>What should change?</FieldLabel>
        <Textarea
          id={noteId}
          rows={4}
          maxLength={2000}
          value={note}
          onValueChange={(v) => {
            setNote(v);
            if (shown && v.trim()) setShown(null);
          }}
        />
      </div>
    </ModalFrame>
  );
}
