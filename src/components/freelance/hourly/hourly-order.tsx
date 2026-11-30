"use client";

// An hourly order's Overview (plan C18–C28, S23–S29), inside Orders' FreelanceFrame:
// - Header (C18): Orders › title › Overview; the freelancer's photo, name, "Hired: $55/hr •
//   40:00 hrs/week" with Change Limit, role • location; Message (Messages with them about the
//   job); ⋮.
// - ⋮ (C19): Order Details · Request Cancellation · Dispute hours · Request a refund · Pause
//   Order / Resume Order (X5: Pause asks first, the chip says Paused, the menu then offers Resume)
//   · Manual Time on/off (off asks first, C27). A row that can't be used stays with its reason.
// - What any request left on the order (C43): its chip and one line.
// - Hours pending review (owner 2026-11-26; the plan's "Charged weekly for hours approved
//   Mon–Wed"), by session ("sob recommended"): a banner with the sessions waiting and when they are
//   approved on their own, Approve all hours; the diary picks sessions to Approve or Dispute; ⋮
//   Dispute hours opens Dispute Hours to tick them there. Approving asks first and pays nothing (the
//   week's charge does); a disputed session is held out of the charge until IDEEZA decides.
// - The work diary (C20–C25, work-diary.tsx).

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreVerticalIcon, PauseIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, IconButton, Menu, buttonVariants, linkVariants, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { FreelancerAvatar, OrderStateChip } from "@/components/freelance/kit";
import { CancelDialog, RefundDialog } from "@/components/freelance/orders/request-dialogs";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { pendingReview } from "@/lib/freelance/diary";
import { clockHours, dayMonth, perHour } from "@/lib/freelance/money";
import { firstNameOf, freelancerOf } from "@/lib/freelance/people";
import { ORDERS_HREF, freelancerMessageHref, orderDetailsHref, orderHref } from "@/lib/freelance/routes";
import { ORDER_STATE_LABEL, REQUEST_NOUN, approveSessions, openRequestOf, orderStateOf, paidOn, requestLines, setPaused } from "@/lib/freelance/rules";
import { changeFreelance, useFreelance } from "@/lib/freelance/store";
import type { Order, OrderRequestKind } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";
import { ChangeLimitDialog } from "./change-limit-dialog";
import { DisputeHoursDialog } from "./dispute-hours-dialog";
import { useManualTime } from "./manual-time";
import { WorkDiary } from "./work-diary";

type Dialog = "limit" | "cancel" | "refund" | "dispute" | "pause" | null;

/** The chip a request leaves on the order (C43). */
const REQUEST_TONE: Record<OrderRequestKind, BadgeTone> = { refund: "info", cancel: "warning", dispute: "error", disputeHours: "error" };

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** What any request left on the order (C43): its chip beside the name… */
function RequestChips({ order }: { order: Order }) {
  return (
    <>
      {requestLines(order).map((r) => (
        <Badge key={r.kind} tone={REQUEST_TONE[r.kind]}>
          {r.chip}
        </Badge>
      ))}
    </>
  );
}

/** …and its one line under the header, as a Fixed or Milestone order shows them. */
function RequestLines({ order }: { order: Order }) {
  const lines = requestLines(order);
  if (!lines.length) return null;
  return (
    <ul role="list" aria-label="Requests on this order" className="m-0 mb-12 flex flex-col gap-2 p-0">
      {lines.map((r) => (
        <li key={r.kind} className="text-md leading-md text-text-secondary">
          {r.line}
        </li>
      ))}
    </ul>
  );
}

export function HourlyOrder({ orderId }: { orderId: string }) {
  const { data, now } = useFreelance();
  const order = data.orders.find((o) => o.id === orderId);
  if (!order?.hourly) return null;
  return <HourlyOverview order={order} now={now} paid={paidOn(data, order.id) > 0} />;
}

function HourlyOverview({ order, now, paid }: { order: Order; now: number; paid: boolean }) {
  const router = useRouter();
  const toast = usePostToast();
  const manual = useManualTime(order);
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const f = freelancerOf(order.freelancerId);
  const first = firstNameOf(f);
  const terms = order.hourly!;
  const state = orderStateOf(order);
  const ended = !!order.endedAt;
  const close = () => setDialog(null);

  // Sessions pending review; `asking` keeps the sessions the confirm names, so Approve approves
  // exactly those; `disputing` the ones Dispute Hours opens with ticked.
  const review = React.useMemo(() => pendingReview(order, now), [order, now]);
  const [asking, setAsking] = React.useState<number[] | null>(null);
  const [disputing, setDisputing] = React.useState<number[]>([]);
  const minutesOf = (starts: readonly number[]) => review.blocks.filter((b) => starts.includes(b.start)).reduce((s, b) => s + b.cells.length * 10, 0);
  const weekday = (ms: number) => `${new Date(ms).toLocaleDateString("en-GB", { weekday: "short" })}, ${dayMonth(ms)}`;
  const sessionsText = (n: number) => `${n} ${n === 1 ? "session" : "sessions"}`;
  const approveNow = () => {
    const starts = asking;
    setAsking(null);
    if (!starts) return;
    const r = changeFreelance((d) => approveSessions(d, order.id, starts, Date.now()));
    toast(r.ok ? `Approved ${sessionsText(starts.length)} · ${clockHours(minutesOf(starts))}` : r.reason);
  };
  const disputeSessions = (starts: number[]) => {
    setDisputing(starts);
    setDialog("dispute");
  };

  const pause = (paused: boolean) => {
    const r = changeFreelance((d) => setPaused(d, order.id, paused));
    toast(r.ok ? (paused ? "Order paused" : "Order resumed") : r.reason);
  };

  const cancelSent = !!openRequestOf(order, "cancel");
  const refundSent = !!openRequestOf(order, "refund");
  const items: MenuItem[] = [
    { id: "details", label: "Order Details", onSelect: () => router.push(orderDetailsHref(order.id)) },
    {
      id: "cancel",
      label: "Request Cancellation",
      disabled: cancelSent || ended,
      hint: cancelSent ? `You've already sent a ${REQUEST_NOUN.cancel} on this order.` : ended ? "This contract has ended." : undefined,
      onSelect: () => setDialog("cancel"),
    },
    {
      id: "dispute",
      label: "Dispute hours",
      disabled: !review.sessions.length,
      hint: !review.sessions.length ? "No hours are waiting for your review." : undefined,
      onSelect: () => disputeSessions([]),
    },
    {
      id: "refund",
      label: "Request a refund",
      disabled: refundSent || !paid,
      hint: refundSent ? `You've already sent a ${REQUEST_NOUN.refund} on this order.` : !paid ? "Nothing has been paid on this order yet." : undefined,
      onSelect: () => setDialog("refund"),
    },
    {
      id: "pause",
      label: order.paused ? "Resume Order" : "Pause Order",
      disabled: ended,
      hint: ended ? "This contract has ended." : undefined,
      onSelect: () => (order.paused ? pause(false) : setDialog("pause")),
    },
    { id: "manual", label: "Manual Time", checked: manual.allowed, onSelect: () => manual.set(!manual.allowed) },
  ];

  return (
    <>
      <header className="mb-12 flex flex-col gap-6">
        <Breadcrumb trail={[{ label: "Orders", href: ORDERS_HREF }, { label: order.title, href: orderHref(order.id) }, { label: "Overview" }]} />
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-6">
          <div className="flex min-w-0 flex-1 basis-[20rem] items-center gap-8">
            <FreelancerAvatar f={f} size="lg" online={f.online} />
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
                <h1 className="m-0 min-w-0 text-3xl font-semibold leading-3xl tracking-slight text-text-primary [overflow-wrap:anywhere]">{f.name}</h1>
                <p className="m-0 text-md leading-md text-text-secondary">
                  Hired: <span className="font-medium text-text-primary">{perHour(terms.rate)}</span>
                  <span aria-hidden> • </span>
                  <span className="sr-only">, </span>
                  <span className="font-medium text-text-primary">{clockHours(terms.weeklyLimit * 60)}/week</span>
                </p>
                {!ended && (
                  <button type="button" className={cn(linkVariants({ color: "brand", size: "md" }), TAP)} onClick={() => setDialog("limit")}>
                    Change Limit
                  </button>
                )}
                {state !== "progress" && <OrderStateChip state={state} label={ORDER_STATE_LABEL[state]} />}
                <RequestChips order={order} />
              </div>
              <p className="m-0 text-md leading-md text-text-secondary">
                {f.role}
                <span aria-hidden> • </span>
                <span className="sr-only">, </span>
                {f.location}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-4">
            <Link href={freelancerMessageHref(f.id, order.jobId)} className={buttonVariants({ hierarchy: "tonal", size: "md", className: TAP })}>
              Message
            </Link>
            <Menu
              label="Order actions"
              align="end"
              items={items}
              trigger={(props) => (
                <IconButton
                  {...props}
                  hierarchy="ghost"
                  size="md"
                  aria-label="More order actions"
                  icon={<Icon icon={MoreVerticalIcon} size={20} />}
                  className="max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
                />
              )}
            />
          </div>
        </div>
      </header>

      <RequestLines order={order} />
      {review.minutes > 0 && (
        <Banner
          tone="info"
          className="mb-12"
          title={`${clockHours(review.minutes)} pending review · ${sessionsText(review.sessions.length)}`}
          action={
            <Button hierarchy="primary" size="md" className={TAP} onClick={() => setAsking(review.sessions)}>
              Approve all hours
            </Button>
          }
        >
          {`Check ${first}'s sessions in the work diary below: approve them, or dispute any you don't accept. Sessions you leave are approved on their own on ${weekday(review.autoAt)}.`}
        </Banner>
      )}
      <WorkDiary order={order} now={now} firstName={first} onApprove={setAsking} onDispute={disputeSessions} />

      <ChangeLimitDialog order={order} open={dialog === "limit"} onClose={close} />
      <DisputeHoursDialog order={order} open={dialog === "dispute"} onClose={close} preselected={disputing} />
      <CancelDialog order={order} open={dialog === "cancel"} onClose={close} />
      <RefundDialog order={order} open={dialog === "refund"} onClose={close} />
      <ConfirmDialog
        open={dialog === "pause"}
        tone="primary"
        icon={PauseIcon}
        title="Pause this order?"
        confirmLabel="Pause Order"
        onCancel={close}
        onConfirm={() => {
          close();
          pause(true);
        }}
      >
        {first} can&apos;t log time while the order is paused, so nothing is charged for it. Resume Order in the same menu lets them track time again.
      </ConfirmDialog>
      <ConfirmDialog
        open={!!asking}
        tone="primary"
        title={asking ? `Approve ${sessionsText(asking.length)} · ${clockHours(minutesOf(asking))}?` : ""}
        confirmLabel="Approve"
        onCancel={() => setAsking(null)}
        onConfirm={approveNow}
      >
        {`They're charged with the week's hours, as every week is. An approved session can't be disputed later.`}
      </ConfirmDialog>
      {manual.dialog}
    </>
  );
}
