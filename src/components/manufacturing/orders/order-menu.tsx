"use client";

// An order's ⋯ menu (G02 as drawn, G03 for Shipped and Refund Requested), on every Active Order
// and Order History row (builder A) and in the order's own header (`onPage`, where View Details
// is the page itself). rules.menuOf gives the items by the order's live status; each opens its
// place or its dialog:
// View Details → the order · Message Manufacturer → the order's chat (G15) · Cancel Order,
// Request Refund, Confirm Delivery, Leave Review / Give Feedback, Track Shipment → dialogs.tsx ·
// Manage Dispute → the Dispute Center · Re-Order → a new Draft with the same parts and spec (G14).
// Leave Review / Give Feedback stay in the menu, greyed with the reason, once used or before
// delivery (F34).

import * as React from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton, Menu, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { manufacturerMessageHref } from "@/lib/messages/rfq-thread";
import { disputeHref, draftHref, orderHref } from "@/lib/manufacturing/routes";
import { deliveredAtOf, menuOf, orderOf, orderStatusOf, reorder, type MenuId } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { Order } from "@/lib/manufacturing/types";
import { CancelOrderDialog, ConfirmDeliveryDialog, RefundDialog, ReviewDialog, TrackShipmentDialog } from "./dialogs";

type DialogId = "cancel" | "refund" | "confirm" | "review" | "track";

export function OrderRowMenu({ order, onPage = false }: { order: Order; onPage?: boolean }) {
  const router = useRouter();
  const toast = usePostToast();
  const { data, now } = useManufacturing();
  const live = orderOf(data, order.id) ?? order;
  const status = orderStatusOf(live, now);
  const [open, setOpen] = React.useState<DialogId | null>(null);

  const act = (id: MenuId) => {
    switch (id) {
      case "view":
        router.push(orderHref(live.id));
        return;
      case "message":
        router.push(manufacturerMessageHref(live.manufacturerId, live.draftId));
        return;
      case "dispute":
        router.push(disputeHref(live.id));
        return;
      case "reorder": {
        const r = changeManufacturing((d) => reorder(d, live.id, Date.now()));
        if (!r.ok || !r.id) {
          toast(r.ok ? "Couldn't make the draft." : r.reason);
          return;
        }
        toast(`New draft of ${live.projectName} made from ${live.id}`);
        router.push(draftHref(r.id));
        return;
      }
      case "feedback":
        setOpen("review");
        return;
      default:
        setOpen(id);
    }
  };

  const items: MenuItem[] = menuOf(status, { reviewed: !!live.review, delivered: deliveredAtOf(live, now) !== null })
    .filter((e) => !(onPage && e.id === "view"))
    .map((e) => ({ id: e.id, label: e.label, danger: e.danger, disabled: !!e.off, hint: e.off, onSelect: () => act(e.id) }));

  const close = () => setOpen(null);
  return (
    <>
      <Menu
        label={`Actions for ${live.id}`}
        align="end"
        items={items}
        trigger={(props) => (
          <IconButton
            {...props}
            type="button"
            hierarchy="ghost"
            size="md"
            aria-label={`More for ${live.projectName} (${live.id})`}
            icon={<Icon icon={MoreHorizontalIcon} size={20} />}
            className="[@media(pointer:coarse)]:size-[var(--touch-min)]"
          />
        )}
      />
      <CancelOrderDialog order={live} open={open === "cancel"} onClose={close} />
      <RefundDialog order={live} open={open === "refund"} onClose={close} />
      <ConfirmDeliveryDialog order={live} open={open === "confirm"} onClose={close} />
      <ReviewDialog order={live} open={open === "review"} onClose={close} />
      <TrackShipmentDialog order={live} open={open === "track"} onClose={close} />
    </>
  );
}
