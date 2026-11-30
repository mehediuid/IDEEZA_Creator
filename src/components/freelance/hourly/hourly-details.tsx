"use client";

// An hourly order's Order Details (plan C29–C32, S33), inside Orders' FreelanceFrame:
// - This Week · Last Week · Since Start, hours and what they cost (C29). The numbers are the work
//   diary's own (lib/freelance/diary.ts hourlyTotals), so Last Week here and the total in Dispute
//   Hours are one number (F16); Last Week carries Dispute (C39).
// - Order Overview (Hourly Rate, Weekly Hour Cap, Est. Duration, Revisions, when it started), the
//   Cover Letter with See More and the Attachments (C30); the Freelancer card in the rail.
// - Spending (C31): this week's hours against the weekly limit, and this week's spend (rate ×
//   hours, F21) against the weekly most, with Change Limit.
// - "Disallow logging of manual time" (C32): the same setting as the order's ⋮ Manual Time switch.

import * as React from "react";
import { Badge, Button, Checkbox, PageHeader, ProgressBar, WITH_RAIL } from "@/components/ideeza";
import { AttachmentGrid, FreelancerCard, Panel, SeeMore } from "@/components/freelance/kit";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { hourlyTotals, pendingReview } from "@/lib/freelance/diary";
import { clockOf } from "@/lib/freelance/hourly";
import { agoText, clockHours, perHour, usd, usd2, weekStart, weeklyCapOf } from "@/lib/freelance/money";
import { freelancerOf } from "@/lib/freelance/people";
import { ORDERS_HREF, freelancerProfileHref, orderHref } from "@/lib/freelance/routes";
import { useFreelance } from "@/lib/freelance/store";
import type { Order } from "@/lib/freelance/types";
import { ChangeLimitDialog } from "./change-limit-dialog";
import { DisputeHoursDialog } from "./dispute-hours-dialog";
import { useManualTime } from "./manual-time";

export function HourlyDetails({ orderId }: { orderId: string }) {
  const { data, now } = useFreelance();
  const order = data.orders.find((o) => o.id === orderId);
  if (!order?.hourly) return null;
  return <Details order={order} now={now} />;
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.min(100, (part / whole) * 100) : 0);

function Details({ order, now }: { order: Order; now: number }) {
  const [dialog, setDialog] = React.useState<"limit" | "dispute" | null>(null);
  const manual = useManualTime(order);
  const terms = order.hourly!;
  const f = freelancerOf(order.freelancerId);
  const t = React.useMemo(() => hourlyTotals(order, now), [order, now]);
  const ended = !!order.endedAt;
  // Last Week's Dispute: its sessions still waiting for review, ticked in Dispute Hours; once none
  // wait, a chip when any of them was disputed.
  const review = React.useMemo(() => pendingReview(order, now), [order, now]);
  const lastWeekWaiting = review.blocks.filter((b) => weekStart(b.start) === t.lastWeekStart).map((b) => b.start);
  const disputed = Object.entries(terms.reviews ?? {}).some(([start, r]) => r.state === "disputed" && weekStart(Number(start)) === t.lastWeekStart);
  const cap = weeklyCapOf(terms.rate, terms.weeklyLimit);
  const close = () => setDialog(null);

  const lastWeekAction =
    lastWeekWaiting.length > 0 && !ended ? (
      <Button hierarchy="tonal" size="sm" className="[@media(pointer:coarse)]:min-h-[var(--touch-min)]" aria-label="Dispute last week's hours" onClick={() => setDialog("dispute")}>
        Dispute
      </Button>
    ) : disputed ? (
      <Badge tone="error">Hours disputed</Badge>
    ) : null;

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "Orders", href: ORDERS_HREF }, { label: order.title, href: orderHref(order.id) }, { label: "Order Details" }]} />}
        title="Order Details"
      />

      <div className={WITH_RAIL}>
        <div className="flex min-w-0 flex-col gap-12 [container-type:inline-size]">
          <dl className="m-0 grid grid-cols-1 gap-8 [@container(min-width:560px)]:grid-cols-3">
            <HourCard label="This Week" minutes={t.thisWeek} cost={t.thisWeekCost} />
            <HourCard label="Last Week" minutes={t.lastWeek} cost={t.lastWeekCost} action={lastWeekAction} />
            <HourCard label="Since Start" minutes={t.sinceStart} cost={t.sinceStartCost} />
          </dl>

          <Panel
            title="Order Overview"
            actions={
              <time dateTime={new Date(order.createdAt).toISOString()} className="text-sm leading-sm text-text-secondary">
                {agoText(order.createdAt, now)}
              </time>
            }
          >
            <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-6 [@container(min-width:600px)]:grid-cols-4">
              <Fact label="Hourly Rate" value={<span className="text-text-brand">{perHour(terms.rate)}</span>} />
              <Fact label="Weekly Hour Cap" value={`${terms.weeklyLimit} hrs/week`} />
              {order.delivery && <Fact label="Est. Duration" value={order.delivery} />}
              <Fact label="Revisions" value={`${order.revisions} ${order.revisions === 1 ? "revision" : "revisions"} included`} />
            </dl>
          </Panel>

          {order.coverLetter && (
            <Panel title="Cover Letter">
              <SeeMore text={order.coverLetter} />
            </Panel>
          )}

          {order.attachments.length > 0 && (
            <Panel title="Attachments">
              <AttachmentGrid files={order.attachments} />
            </Panel>
          )}
        </div>

        <aside aria-label="Freelancer and spending" className="flex min-w-0 flex-col gap-12">
          <FreelancerCard f={f} profileHref={freelancerProfileHref(order.jobId, f.id)} />
          <Panel title="Spending">
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-md leading-md text-text-secondary">Weekly hrs</span>
                <span className="text-md font-medium leading-md tabular-nums text-text-primary">
                  {clockOf(t.thisWeek)} / {terms.weeklyLimit} hrs
                </span>
              </div>
              <ProgressBar value={pct(t.thisWeek, terms.weeklyLimit * 60)} label="Hours this week against the weekly limit" />
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-md leading-md text-text-secondary">Weekly spend</span>
                <span className="text-md font-medium leading-md tabular-nums text-text-primary">
                  {usd2(t.thisWeekCost)} / {usd(cap)}
                </span>
              </div>
              <ProgressBar value={pct(t.thisWeekCost, cap)} label="Spend this week against the weekly most" />
            </div>
            {!ended && (
              <Button hierarchy="tonal" size="md" className="w-full" onClick={() => setDialog("limit")}>
                Change Limit
              </Button>
            )}
          </Panel>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-5 rounded-lg px-2 has-[:focus-visible]:shadow-focus-brand">
            <input type="checkbox" checked={!manual.allowed} onChange={() => manual.set(!manual.allowed)} className="sr-only" />
            <Checkbox checked={!manual.allowed} decorative size="sm" />
            <span className="text-md font-medium leading-md text-text-primary">Disallow logging of manual time</span>
          </label>
        </aside>
      </div>

      <ChangeLimitDialog order={order} open={dialog === "limit"} onClose={close} />
      <DisputeHoursDialog order={order} open={dialog === "dispute"} onClose={close} preselected={lastWeekWaiting} />
      {manual.dialog}
    </>
  );
}

function HourCard({ label, minutes, cost, action }: { label: string; minutes: number; cost: number; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-solid border-border bg-bg-surface px-8 py-8">
      <dt className="text-md leading-md text-text-secondary">{label}</dt>
      <dd className="m-0 flex flex-col gap-1">
        <span className="text-xl font-semibold leading-xl tabular-nums text-text-primary">{clockHours(minutes)}</span>
        <span className="flex min-h-[32px] flex-wrap items-center justify-between gap-4 [@media(pointer:coarse)]:min-h-[var(--touch-min)]">
          <span className="text-md leading-md tabular-nums text-text-secondary">{usd2(cost)}</span>
          {action}
        </span>
      </dd>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm leading-sm text-text-secondary">{label}</dt>
      <dd className="m-0 text-md font-medium leading-md text-text-primary">{value}</dd>
    </div>
  );
}
