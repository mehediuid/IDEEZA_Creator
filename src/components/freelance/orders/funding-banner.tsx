"use client";

// The amber alert over Orders and Payments (C02, D03): a milestone whose work waits for you to
// fund it. One order names it with a link to the order; several say how many in one line.

import Link from "next/link";
import { Banner } from "@/components/ideeza";
import { orderHref } from "@/lib/freelance/routes";
import { awaitingFunding } from "@/lib/freelance/rules";
import type { Order } from "@/lib/freelance/types";

export function FundingBanner({ orders }: { orders: readonly Order[] }) {
  const waiting = awaitingFunding(orders);
  if (!waiting.length) return null;
  if (waiting.length > 1) {
    return <Banner tone="attention">{`Milestones awaiting funding on ${waiting.length} orders — work cannot start until escrow is funded.`}</Banner>;
  }
  const order = waiting[0];
  return (
    <Banner tone="attention">
      Milestone awaiting funding on{" "}
      <Link
        href={orderHref(order.id)}
        className="rounded-sm font-semibold text-text-primary underline underline-offset-2 outline-none hover:text-text-link-hover focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        {order.title}
      </Link>{" "}
      — work cannot start until escrow is funded.
    </Banner>
  );
}
