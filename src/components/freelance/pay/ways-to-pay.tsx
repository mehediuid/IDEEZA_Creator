"use client";

// How the creator pays for a hire (plan B16, E15, E17, D2, F35). The newer Figma layout: the saved
// ways to pay as radio rows (the one in use wears Default), then + Add payment method, which opens
// "Add a payment method" (Card · PayPal · Crypto, Billing Address, Save) beside the same summary.
// Inside it, the app's checkout rule (credits/payment-picker.tsx): payments aren't on, so the Demo
// wallet (Crypto on testnet: USDT one for one, IDZ at the one IDZ price) is the one way that
// works, and Card and PayPal are listed as not available yet. Connecting is the wallet's own dialog.

import * as React from "react";
import { CreditCardIcon, EthereumIcon, PaypalIcon, PlusSignIcon, Wallet02Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { CHOICE, CHOICE_OFF, CoinGlyph, useWalletStatus, type PayCoin } from "@/components/credits/payment-picker";
import { Badge, Button, Radio, TestnetDemoBadge, linkVariants } from "@/components/ideeza";
import { useWalletRequest } from "@/components/wallet/wallet-provider";
import { coinAmount } from "@/lib/create/credit-pricing";
import { IDZ_USD_PRICE } from "@/lib/wallet/idz-price";
import { cn } from "@/lib/utils";
import { BillingAddressFields, useBillingAddress } from "./billing-address";

const ROW = "flex min-h-[64px] flex-wrap items-center gap-x-[12px] gap-y-[8px] rounded-xl border border-solid px-[16px] py-[12px]";
const NOT_YET = "Not available yet";

/** A way to pay that can't be used yet: listed, greyed, never chosen. */
function OffRow({ icon, label }: { icon: IconValue; label: string }) {
  return (
    <div role="radio" aria-checked={false} aria-disabled title={`${label} isn't available yet`} className={cn(ROW, "cursor-not-allowed border-border-subtle bg-bg-subtle")}>
      <Radio checked={false} disabled decorative size="sm" />
      <span aria-hidden className="text-text-disabled">
        <Icon icon={icon} size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-md leading-md text-text-disabled">{label}</span>
        <span className="text-sm leading-sm text-text-tertiary">{NOT_YET}</span>
      </span>
    </div>
  );
}

/** The saved ways to pay (O11–O13 under D2) and + Add payment method. `focusAdd`: coming back from
 *  "Add a payment method", the keyboard lands on the button that opened it. */
export function WaysToPay({ onAdd, focusAdd = false }: { onAdd: () => void; focusAdd?: boolean }) {
  const wallet = useWalletStatus();
  const { openManage } = useWalletRequest();
  const labelId = React.useId();
  const addRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (focusAdd) addRef.current?.focus();
  }, [focusAdd]);
  return (
    <div className="flex flex-col gap-[16px]">
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-col gap-[12px]">
        <span id={labelId} className="sr-only">
          Ways to pay
        </span>
        {/* The Demo wallet: chosen once it is connected (it is the one way that works). The
            radio and the Change / Connect button sit side by side, never one inside the other. */}
        <div className={cn(ROW, wallet.connected ? "border-border-brand" : "border-border")}>
          <div
            role="radio"
            aria-checked={wallet.connected}
            tabIndex={0}
            onClick={wallet.connected ? undefined : openManage}
            onKeyDown={(e) => {
              if (!wallet.connected && (e.key === " " || e.key === "Enter")) {
                e.preventDefault();
                openManage();
              }
            }}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-[12px] rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <Radio checked={wallet.connected} decorative size="sm" />
            <span aria-hidden className="text-text-brand">
              <Icon icon={Wallet02Icon} size={20} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-md leading-md text-text-primary">
                Demo wallet{wallet.connected && <span className="font-mono"> {wallet.short}</span>}
              </span>
              <span className="flex flex-wrap items-center gap-x-[8px] text-sm leading-sm text-text-secondary">
                {wallet.connected ? `Crypto · USDT or IDZ · ${wallet.detail}` : "Crypto · Not connected"}
                <TestnetDemoBadge />
              </span>
            </span>
          </div>
          {wallet.connected ? (
            <>
              <Badge tone="success">Default</Badge>
              <button type="button" aria-haspopup="dialog" onClick={openManage} className={cn(linkVariants({ size: "md" }), "[@media(pointer:coarse)]:min-h-[var(--touch-min)]")}>
                Change
              </button>
            </>
          ) : (
            <Button hierarchy="secondary" size="md" aria-haspopup="dialog" onClick={openManage} className="[@media(pointer:coarse)]:min-h-[var(--touch-min)]">
              Connect wallet
            </Button>
          )}
        </div>
        <OffRow icon={CreditCardIcon} label="Card" />
        <OffRow icon={PaypalIcon} label="PayPal" />
      </div>
      <Button
        ref={addRef}
        hierarchy="secondary"
        size="lg"
        iconLeading={<Icon icon={PlusSignIcon} size={16} />}
        onClick={onAdd}
        className="self-start [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
      >
        Add payment method
      </Button>
    </div>
  );
}

const COINS: PayCoin[] = ["USDT", "IDZ"];

/** Select token: what today's charge is paid in (the checkout's choice), opening on the default. */
export function TokenChoice({ cents, coin, onCoin }: { cents: number; coin: PayCoin; onCoin: (c: PayCoin) => void }) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const labelId = React.useId();
  const move = (from: number, dir: 1 | -1) => {
    const next = (from + dir + COINS.length) % COINS.length;
    onCoin(COINS[next]);
    refs.current[next]?.focus();
  };
  return (
    <div className="flex flex-col gap-[12px]">
      <span id={labelId} className="text-md font-medium leading-md text-text-primary">
        Select token
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-2 gap-[12px]">
        {COINS.map((c, i) => {
          const on = coin === c;
          return (
            <button
              key={c}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onCoin(c)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  e.preventDefault();
                  move(i, 1);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  move(i, -1);
                }
              }}
              className={cn(CHOICE, "flex-wrap justify-start border-border", on ? "border-border-brand" : "bg-bg-surface hover:bg-bg-subtle")}
            >
              <Radio checked={on} decorative size="sm" />
              <CoinGlyph coin={c} />
              <span className="text-md font-semibold leading-md text-text-primary">{c}</span>
              <span className="text-md leading-md tabular-nums text-text-secondary">{coinAmount(cents / 100, c).toLocaleString("en-US")}</span>
            </button>
          );
        })}
      </div>
      {coin === "IDZ" && <p className="m-0 text-sm leading-sm text-text-tertiary">Demo rate: 1 IDZ = ${IDZ_USD_PRICE}</p>}
    </div>
  );
}

const METHODS: readonly { id: "card" | "paypal" | "crypto"; label: string; icon: IconValue; line: string }[] = [
  { id: "card", label: "Card", icon: CreditCardIcon, line: NOT_YET },
  { id: "paypal", label: "PayPal", icon: PaypalIcon, line: NOT_YET },
  { id: "crypto", label: "Crypto", icon: EthereumIcon, line: "Demo wallet" },
];

/**
 * "Add a payment method" (E17, O17): Card · PayPal · Crypto, where only Crypto works and adds the
 * Demo wallet through the wallet's own dialog; then the Billing Address and Save, which keeps the
 * address and goes back to the ways to pay (also when no wallet was connected, so it is never a
 * dead end: the list then offers Connect wallet).
 */
export function AddPaymentMethod({ onDone }: { onDone: () => void }) {
  const wallet = useWalletStatus();
  const { openManage } = useWalletRequest();
  const form = useBillingAddress();
  const labelId = React.useId();
  const chosenRef = React.useRef<HTMLDivElement>(null);
  // The view replaced the button that opened it: the keyboard starts on the way that is chosen.
  React.useEffect(() => chosenRef.current?.focus(), []);
  return (
    <div className="flex flex-col gap-[32px]">
      <div className="flex flex-col gap-[16px]">
        <span id={labelId} className="sr-only">
          Payment method
        </span>
        <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-3 gap-[12px] max-sm:grid-cols-1">
          {METHODS.map((m) => {
            const on = m.id === "crypto";
            return (
              <div
                key={m.id}
                ref={on ? chosenRef : undefined}
                role="radio"
                aria-checked={on}
                aria-disabled={on ? undefined : true}
                tabIndex={on ? 0 : undefined}
                title={on ? undefined : `${m.label} isn't available yet`}
                className={cn(
                  CHOICE,
                  "min-h-[80px] flex-col items-start justify-center gap-[6px]",
                  on ? "border-border-brand bg-bg-surface" : cn(CHOICE_OFF, "cursor-not-allowed hover:bg-bg-subtle"),
                )}
              >
                <span className="flex w-full items-center justify-between gap-[8px]">
                  <span aria-hidden className={on ? "text-text-brand" : "text-text-disabled"}>
                    <Icon icon={m.icon} size={24} />
                  </span>
                  <Radio checked={on} disabled={!on} decorative size="sm" />
                </span>
                <span className="flex flex-col">
                  <span className={cn("text-md leading-md", on ? "text-text-primary" : "text-text-disabled")}>{m.label}</span>
                  <span className={cn("text-sm leading-sm", on ? "text-text-secondary" : "text-text-tertiary")}>{m.line}</span>
                </span>
              </div>
            );
          })}
        </div>
        {wallet.connected ? (
          <div className="flex items-start gap-[12px] rounded-xl bg-bg-brand-subtle p-[16px]">
            <span aria-hidden className="mt-[2px] text-text-brand">
              <Icon icon={Wallet02Icon} size={24} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <p className="m-0 text-md font-semibold leading-md text-text-brand">Wallet connected</p>
              <p className="m-0 font-mono text-md leading-md text-text-brand">{wallet.short}</p>
              <p className="m-0 flex flex-wrap items-center gap-[8px] text-sm leading-sm text-text-secondary">
                {wallet.detail} <TestnetDemoBadge />
              </p>
            </div>
            <button type="button" aria-haspopup="dialog" onClick={openManage} className={cn(linkVariants({ size: "md" }), "shrink-0 [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}>
              Change
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-[8px]">
            <Button hierarchy="primary" size="lg" aria-haspopup="dialog" onClick={openManage}>
              Connect wallet
            </Button>
            <p className="m-0 flex flex-wrap items-center gap-[8px] text-sm leading-sm text-text-secondary">
              <TestnetDemoBadge /> The demo wallet pays with test tokens. No real money moves.
            </p>
          </div>
        )}
      </div>
      <BillingAddressFields
        form={form}
        action={
          <Button
            hierarchy="secondary"
            size="lg"
            onClick={() => {
              if (form.save()) onDone();
            }}
          >
            Save
          </Button>
        }
      />
    </div>
  );
}
