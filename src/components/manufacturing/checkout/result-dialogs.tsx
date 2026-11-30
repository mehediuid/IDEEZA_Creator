"use client";

// What Pay & Confirm ends in (F19; CO-15, CO-16).
// - PaidDialog: "Payment Successful", "Order #ORD-…", what was paid and when it arrives (UX study
//   U20), View Order — with where the money waits (D5).
// - FailedDialog: "Payment Failed", the reason, Cancel · Retry.
// Request Revise is the Quotes page's own dialog (quotes/dialogs.tsx).

import * as React from "react";
import Link from "next/link";
import { Alert02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ModalFrame, TestnetDemoBadge, buttonVariants } from "@/components/ideeza";
import { HELD_LINE, arrivesByText } from "@/lib/manufacturing/checkout";
import { usd } from "@/lib/manufacturing/money";
import { orderArrivesByOf } from "@/lib/manufacturing/orders-view";
import { orderOf } from "@/lib/manufacturing/rules";
import { useManufacturing } from "@/lib/manufacturing/store";
import { orderHref } from "@/lib/manufacturing/routes";
import { cn } from "@/lib/utils";

export function PaidDialog({ orderId, crypto, onClose }: { orderId: string; crypto: boolean; onClose: () => void }) {
  const titleId = React.useId();
  const go = React.useRef<HTMLAnchorElement>(null);
  const order = orderOf(useManufacturing().data, orderId);
  return (
    <ModalFrame open onClose={onClose} title="Payment Successful" labelledBy={titleId} describedBy={`${titleId}-body`} size="xs" initialFocus={go}>
      <div className="flex flex-col items-center gap-[16px] pb-[8px] text-center">
        <span aria-hidden className="inline-flex size-[60px] items-center justify-center rounded-full bg-bg-success text-text-on-brand">
          <Icon icon={Tick02Icon} size={36} strokeWidth={2.5} />
        </span>
        <h2 id={titleId} className="m-0 text-3xl font-semibold leading-3xl tracking-slight text-text-primary">
          Payment Successful
        </h2>
        <p className="m-0 text-lg font-medium leading-lg text-text-primary">Order #{orderId}</p>
        {order && <p className="m-0 text-md leading-md text-text-primary">{`${usd(order.totalCents)} paid · ${arrivesByText(orderArrivesByOf(order))}`}</p>}
        <p id={`${titleId}-body`} className="m-0 max-w-[44ch] text-md leading-md text-text-secondary">
          {HELD_LINE}
        </p>
        <Link ref={go} href={orderHref(orderId)} className={cn(buttonVariants({ hierarchy: "primary", size: "lg" }), "w-full")}>
          View Order
        </Link>
        <p className="m-0 flex flex-wrap items-center justify-center gap-[8px] text-sm leading-sm text-text-secondary">
          <TestnetDemoBadge /> {crypto ? "Paid from your demo wallet. No real money moved." : "Test mode · nothing is charged"}
        </p>
      </div>
    </ModalFrame>
  );
}

export function FailedDialog({ reason, onCancel, onRetry }: { reason: string; onCancel: () => void; onRetry: () => void }) {
  const titleId = React.useId();
  const retry = React.useRef<HTMLButtonElement>(null);
  return (
    <ModalFrame
      open
      onClose={onCancel}
      title="Payment Failed"
      labelledBy={titleId}
      describedBy={`${titleId}-body`}
      size="xs"
      role="alertdialog"
      initialFocus={retry}
      footer={
        <div className="grid w-full grid-cols-2 gap-[12px]">
          <Button hierarchy="secondary" size="lg" onClick={onCancel}>
            Cancel
          </Button>
          <Button ref={retry} hierarchy="primary" size="lg" onClick={onRetry}>
            Retry
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-[12px] pb-[8px] text-center">
        <span aria-hidden className="inline-flex size-[60px] items-center justify-center rounded-full bg-bg-error-subtle text-[color:var(--color-icon-error)]">
          <Icon icon={Alert02Icon} size={32} />
        </span>
        <h2 id={titleId} className="m-0 text-3xl font-semibold leading-3xl tracking-slight text-text-primary">
          Payment Failed
        </h2>
        <p id={`${titleId}-body`} className="m-0 max-w-[44ch] text-md leading-md text-text-secondary">
          {reason}
        </p>
      </div>
    </ModalFrame>
  );
}
