"use client";

// Step 2, Shipping (F07–F13; CO-19, CO-18, CO-21, CO-20, CO-01, CO-17, CO-02, CO-03): the Shipping
// Method dropdown (method, days, price — the one price the summary charges, F26), Product Weight and
// Shipping Estimate; the Shipping Address card with its chips and Change Address (one address →
// Edit Address, several → the chooser); with none, "+ Add Shipping Address" and the method off
// (F09); "Use shipping address as default billing address", unticked → the Billing Address form
// (F13); and the Estimate Shipping Date. Each method says when it would arrive ("Arrives by 12 Dec",
// UX study U20), and so does the line under the Estimate Shipping Date. One info row says what the
// total covers and that import duty may be charged on arrival (U19).

import * as React from "react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { SelectMenu, linkVariants, type SelectOption } from "@/components/ideeza";
import { SHIPPING_METHODS, shippingMethodOf } from "@/lib/manufacturing/catalog";
import { arrivesByText } from "@/lib/manufacturing/checkout";
import { dateText, usd } from "@/lib/manufacturing/money";
import type { Address } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { AddressChips, AddressChooser, AddressDialog, AddressFields, AddressRows, CheckRow, type AddressDraft } from "./address-dialogs";
import { CARD, CARD_TITLE, LABEL } from "./styles";

type Dialog = "add" | "edit" | "choose" | null;

export function ShippingStep({
  addresses,
  shipTo,
  methodId,
  onMethod,
  weightKg,
  shipDate,
  arrivesByFor,
  billingSame,
  onBillingSame,
  billing,
  onBilling,
}: {
  addresses: readonly Address[];
  /** The default address: where the order ships. */
  shipTo: Address | null;
  methodId: string;
  onMethod: (id: string) => void;
  weightKg: number;
  shipDate: number;
  /** A method's Arrives by date (the ship date plus its longest transit). */
  arrivesByFor: (methodId: string) => number | null;
  billingSame: boolean;
  onBillingSame: (v: boolean) => void;
  billing: AddressDraft;
  onBilling: (next: AddressDraft) => void;
}) {
  const [dialog, setDialog] = React.useState<Dialog>(null);
  const method = shippingMethodOf(methodId);
  const addressId = React.useId();
  const billingId = React.useId();

  const options: SelectOption[] = SHIPPING_METHODS.map((m) => {
    const at = arrivesByFor(m.id);
    return { value: m.id, label: m.name, sub: [m.days, usd(m.cents), at !== null ? arrivesByText(at) : null].filter(Boolean).join(" · ") };
  });
  const arrivesBy = arrivesByFor(methodId);

  const change = () => setDialog(addresses.length > 1 ? "choose" : "edit");

  return (
    <div className="flex flex-col gap-[24px]">
      <div className="flex flex-col gap-[8px]">
        <span className={CARD_TITLE}>
          Shipping Method
        </span>
        <SelectMenu ariaLabel="Shipping Method" placeholder="Choose a shipping method" value={methodId} onChange={onMethod} options={options} disabled={!shipTo} />
        {shipTo && method && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-[16px] gap-y-[4px] text-md leading-md">
            <span className="text-text-secondary">Product Weight: {weightKg.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg</span>
            <span className="font-medium text-text-primary">Shipping Estimate: {usd(method.cents)}</span>
          </div>
        )}
      </div>

      <section aria-labelledby={addressId} className="flex flex-col gap-[12px]">
        <h2 id={addressId} className={CARD_TITLE}>
          Shipping Address
        </h2>
        {shipTo ? (
          <div className={cn(CARD, "flex flex-col gap-[12px]")}>
            <div className="flex flex-wrap items-center justify-between gap-[8px]">
              <AddressChips billing={billingSame} />
              <button type="button" aria-haspopup="dialog" onClick={change} className={cn(linkVariants({ size: "md" }), "[@media(pointer:coarse)]:min-h-[var(--touch-min)]")}>
                Change Address
              </button>
            </div>
            <AddressRows a={shipTo} />
          </div>
        ) : (
          <button type="button" aria-haspopup="dialog" onClick={() => setDialog("add")} className={cn(linkVariants({ size: "md" }), "self-start underline [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}>
            <Icon icon={PlusSignIcon} size={16} />
            Add Shipping Address
          </button>
        )}
        {shipTo && (
          <CheckRow checked={billingSame} onChange={onBillingSame}>
            Use shipping address as default billing address
          </CheckRow>
        )}
      </section>

      {shipTo && !billingSame && (
        <section aria-labelledby={billingId} className={cn(CARD, "flex flex-col gap-[16px]")}>
          <h2 id={billingId} className={CARD_TITLE}>
            Billing Address
          </h2>
          <AddressFields value={billing} onChange={onBilling} />
        </section>
      )}

      {shipTo && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-[16px] gap-y-[4px]">
          <span className={LABEL}>Estimate Shipping Date</span>
          <span className="flex flex-col items-end">
            <span className="text-md leading-md text-text-primary">{dateText(shipDate)}</span>
            {arrivesBy !== null && <span className="text-md font-medium leading-md text-text-primary">{arrivesByText(arrivesBy)}</span>}
          </span>
        </div>
      )}

      {/* The import-duty line (U19) lives in the Order Summary, which shows on every step: one place. */}

      {dialog === "add" && <AddressDialog open address={null} firstAddress={addresses.length === 0} onClose={() => setDialog(null)} onSaved={() => setDialog(null)} />}
      {dialog === "edit" && shipTo && <AddressDialog open address={shipTo} onClose={() => setDialog(null)} onSaved={() => setDialog(null)} />}
      {dialog === "choose" && <AddressChooser open addresses={addresses} billing={billingSame} onClose={() => setDialog(null)} />}
    </div>
  );
}
