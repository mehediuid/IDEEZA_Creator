"use client";

// An Active Order / Order History row's status (UX study U28): the chip, one small line under it
// that says what needs you or when it lands ("Confirm by 11 Dec", "Arrives by 5 Dec", "Waiting for
// the manufacturer", "$500 refunded"), and for Needs your answer the one action, Answer, which
// opens the manufacturer's conversation.

import * as React from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ideeza";
import { manufacturerMessageHref } from "@/lib/messages/rfq-thread";
import { rowLineOf } from "@/lib/manufacturing/orders-view";
import { deliveredAtOf, orderOf, orderStatusOf } from "@/lib/manufacturing/rules";
import { useManufacturing } from "@/lib/manufacturing/store";
import { cn } from "@/lib/utils";
import { OrderChip } from "../kit";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function OrderStatusCell({ orderId }: { orderId: string }) {
  const { data, now } = useManufacturing();
  const o = orderOf(data, orderId);
  if (!o) return null;
  const status = orderStatusOf(o, now);
  const line = rowLineOf(o, status, deliveredAtOf(o, now), now);
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2 [@container(min-width:720px)]:flex-col [@container(min-width:720px)]:items-end [@container(min-width:720px)]:gap-y-1">
      <span className="flex flex-col items-start gap-1 [@container(min-width:720px)]:items-end">
        <OrderChip status={status} />
        {line && <span className="text-sm leading-sm text-text-secondary">{line}</span>}
      </span>
      {status === "needs_answer" && (
        <Link
          href={manufacturerMessageHref(o.manufacturerId, o.draftId)}
          aria-label={`Answer the manufacturer's question on ${o.projectName} (${o.id})`}
          className={buttonVariants({ hierarchy: "primary", size: "sm", className: cn("[@container(min-width:720px)]:mt-2", TAP) })}
        >
          Answer
        </Link>
      )}
    </span>
  );
}
