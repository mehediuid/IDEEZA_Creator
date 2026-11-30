"use client";

// The order's Report a Problem (UX study U25): an order-scoped choice instead of the app-wide
// feedback form. Message the manufacturer (the order's conversation) · Request a refund (greyed
// with the reason when this order can't ask now) · Report a bug (the app's own feedback form, for
// a problem with IDEEZA itself).

import * as React from "react";
import { Bug01Icon, Message01Icon, MoneyReceiveCircleIcon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/dashboard/icon";
import { ModalFrame } from "@/components/ideeza";
import { openReportProblem } from "@/lib/support/open-report";
import { manufacturerMessageHref } from "@/lib/messages/rfq-thread";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import { orderStatusOf, refundReasonsOf, refundProblem } from "@/lib/manufacturing/rules";
import { useManufacturing } from "@/lib/manufacturing/store";
import type { Order } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";

type Choice = { id: string; icon: typeof Bug01Icon; title: string; line: string; off?: string; onSelect: () => void };

export function ReportProblemDialog({ order, open, onClose, onRefund }: { order: Order; open: boolean; onClose: () => void; onRefund: () => void }) {
  const router = useRouter();
  const { now } = useManufacturing();
  const m = manufacturerOf(order.manufacturerId);
  const name = m?.name ?? "the manufacturer";
  // Whether a refund can be asked now: the order's own rule with a reason it may give.
  const reason = refundReasonsOf(order, now)[0] ?? "";
  const refundOff = refundProblem(order, { reason, cents: 1, text: "-" }, now);
  const cancelled = orderStatusOf(order, now) === "cancelled";

  const choices: Choice[] = [
    {
      id: "message",
      icon: Message01Icon,
      title: `Message ${name}`,
      line: "A question or a problem with the units: ask them in the order's conversation.",
      onSelect: () => router.push(manufacturerMessageHref(order.manufacturerId, order.draftId)),
    },
    {
      id: "refund",
      icon: MoneyReceiveCircleIcon,
      title: "Request a refund",
      line: "For units that are faulty, wrong, damaged, late or not delivered.",
      off: refundOff ? (cancelled ? "This order was cancelled; what you paid came back." : refundOff) : undefined,
      onSelect: () => {
        onClose();
        onRefund();
      },
    },
    {
      id: "bug",
      icon: Bug01Icon,
      title: "Report a bug",
      line: "Something on IDEEZA doesn't work as it should. This goes to IDEEZA's team, not to the manufacturer.",
      onSelect: () => {
        onClose();
        openReportProblem({ details: `Manufacturing order ${order.id} (${order.projectName}${m ? `, ${m.name}` : ""}): ` });
      },
    },
  ];

  return (
    <ModalFrame open={open} onClose={onClose} size="sm" sheet title="Report a Problem" description={`What's wrong with ${order.id}?`}>
      <ul role="list" className="m-0 flex flex-col gap-4 p-0">
        {choices.map((c) => {
          const hintId = `${c.id}-${order.id}-off`;
          return (
            <li key={c.id} className="flex flex-col gap-2">
              <button
                type="button"
                aria-disabled={c.off ? true : undefined}
                aria-describedby={c.off ? hintId : undefined}
                onClick={() => !c.off && c.onSelect()}
                className={cn(
                  "flex w-full items-start gap-6 rounded-xl border border-solid border-border bg-bg-surface px-6 py-5 text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
                  c.off ? "cursor-not-allowed" : "hover:border-border-brand hover:bg-bg-brand-subtle",
                )}
              >
                <span aria-hidden className={cn("mt-[2px] inline-flex shrink-0", c.off ? "text-text-tertiary" : "text-text-brand")}>
                  <Icon icon={c.icon} size={20} />
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className={cn("text-md font-semibold leading-md", c.off ? "text-text-secondary" : "text-text-primary")}>{c.title}</span>
                  <span className="text-sm leading-sm text-text-secondary">{c.line}</span>
                </span>
              </button>
              {c.off && (
                <span id={hintId} className="px-2 text-sm leading-sm text-text-secondary">
                  {c.off}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </ModalFrame>
  );
}
