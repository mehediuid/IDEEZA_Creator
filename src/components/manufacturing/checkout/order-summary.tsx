"use client";

// The Order Summary on every checkout step (F06, F14; CO-22, CO-03…CO-05): the kit's SummaryRail
// (one design everywhere, F27) with the coupon between Tax and the Total as drawn — "Have a
// Coupon?" opens the field and Apply; a code that isn't valid says "Sorry, this voucher is not
// valid."; an applied one is a pill with ✓ and ✕ and its "Coupon Applied" line, which lowers the
// Total (F25). Under the Total, "Your Target was $x" only with a Targeted Price (F29), the one
// "Arrives by" date (UX study U20), where the money waits (U21, on every step), the step's main
// button (greyed with its reason, rule 5) and the terms line. Expedite names its Build Time as the
// radio does ("Expedite (24 Hours)", U22). Under it, what the total covers and that import duty may
// be charged on arrival (U19).

import * as React from "react";
import { Cancel01Icon, InformationCircleIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, TextInput, linkVariants } from "@/components/ideeza";
import { COUPON_INVALID, buildTimeLabel, couponOf } from "@/lib/manufacturing/catalog";
import { DUTY_LINE, HELD_LINE, arrivesByText } from "@/lib/manufacturing/checkout";
import { usd2 } from "@/lib/manufacturing/money";
import type { Summary } from "@/lib/manufacturing/price";
import { cn } from "@/lib/utils";
import { SummaryRail } from "../kit";

const COUPON_LINE = "Coupon Applied";
/** The summary's Expedite line says which Build Time it is (U22). */
const EXPEDITE = "Expedite";
const expediteWords = `${EXPEDITE} (${buildTimeLabel("rush", 1)})`;

/** The step's main button. `reason` greys it, unless `pressable`: then it stays on and pressing it
 *  shows what's missing (the card form marks its empty fields, U22). */
export type SummaryAction = { label: string; onClick: () => void; reason: string | null; pressable?: boolean; loading?: boolean };

export function CheckoutSummary({
  summary,
  targetCents,
  coupon,
  onCoupon,
  action,
  arrivesBy,
}: {
  summary: Summary;
  targetCents: number | null;
  /** The code applied, or null. */
  coupon: string | null;
  onCoupon: (code: string | null) => void;
  action: SummaryAction;
  /** The Arrives by date for the method picked, or null before one is. */
  arrivesBy: number | null;
}) {
  const couponLine = summary.lines.find((l) => l.label === COUPON_LINE) ?? null;
  const hintId = React.useId();
  return (
    <SummaryRail
      lines={summary.lines.filter((l) => l !== couponLine).map((l) => (l.label === EXPEDITE ? { ...l, label: expediteWords } : l))}
      totalCents={summary.totalCents}
      targetCents={targetCents}
      action={
        <div className="flex flex-col gap-[8px]">
          {arrivesBy !== null && <p className="m-0 text-md font-medium leading-md text-text-primary">{arrivesByText(arrivesBy)}</p>}
          <p className="m-0 mb-[4px] flex items-start gap-[8px] text-sm leading-sm text-text-secondary">
            <span aria-hidden className="mt-[1px] shrink-0 text-[color:var(--color-icon-default)]">
              <Icon icon={InformationCircleIcon} size={16} />
            </span>
            {HELD_LINE}
          </p>
          <p className="m-0 mb-[4px] flex items-start gap-[8px] text-sm leading-sm text-text-secondary">
            <span aria-hidden className="mt-[1px] shrink-0 text-[color:var(--color-icon-default)]">
              <Icon icon={InformationCircleIcon} size={16} />
            </span>
            {DUTY_LINE}
          </p>
          <Button
            hierarchy="primary"
            size="lg"
            className="w-full whitespace-normal [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
            onClick={action.onClick}
            disabled={!!action.reason && !action.pressable}
            loading={action.loading}
            aria-describedby={action.reason ? hintId : undefined}
          >
            {action.label}
          </Button>
          {action.reason && (
            <p id={hintId} role="status" className="m-0 text-center text-sm leading-sm text-text-secondary">
              {action.reason}
            </p>
          )}
        </div>
      }
    >
      <Coupon applied={coupon} cents={couponLine?.cents ?? null} onCoupon={onCoupon} />
    </SummaryRail>
  );
}

function Coupon({ applied, cents, onCoupon }: { applied: string | null; cents: number | null; onCoupon: (code: string | null) => void }) {
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const fieldId = React.useId();
  const fieldRef = React.useRef<HTMLInputElement>(null);
  const toggleRef = React.useRef<HTMLButtonElement>(null);

  const apply = () => {
    const c = couponOf(typed);
    if (!c) {
      setError(COUPON_INVALID);
      fieldRef.current?.focus();
      return;
    }
    setError(null);
    setTyped("");
    onCoupon(c.code);
  };

  const remove = () => {
    onCoupon(null);
    setOpen(true);
    // The pill's ✕ is gone: the keyboard goes to the field it opens again.
    window.setTimeout(() => fieldRef.current?.focus(), 0);
  };

  return (
    <div className="flex flex-col gap-[10px]">
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open || !!applied}
        aria-controls={fieldId}
        onClick={() => {
          if (applied) return;
          setOpen(!open);
          if (!open) window.setTimeout(() => fieldRef.current?.focus(), 0);
        }}
        className={cn(linkVariants({ size: "md" }), "self-start [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
      >
        Have a Coupon?
      </button>
      {applied ? (
        <>
          <div id={fieldId} className="flex min-h-[40px] items-center gap-[8px] rounded-xl border border-solid border-border bg-bg-surface pl-[12px] pr-[4px]">
            <span aria-hidden className="inline-flex text-[color:var(--color-icon-success)]">
              <Icon icon={Tick02Icon} size={16} strokeWidth={2.5} />
            </span>
            <span className="min-w-0 flex-1 truncate text-md font-medium leading-md text-text-primary">{applied}</span>
            <IconButton hierarchy="ghost" size="sm" aria-label={`Remove coupon ${applied}`} icon={<Icon icon={Cancel01Icon} size={16} />} onClick={remove} />
          </div>
          {cents !== null && (
            <div className="flex items-baseline justify-between gap-[12px]">
              <span className="text-md leading-md text-text-secondary">{COUPON_LINE}</span>
              <span className="text-md leading-md tabular-nums text-text-primary">{usd2(cents)}</span>
            </div>
          )}
        </>
      ) : (
        open && (
          <div id={fieldId} className="flex flex-col gap-[6px]">
            <div className="flex items-start gap-[8px]">
              <TextInput
                ref={fieldRef}
                size="lg"
                aria-label="Coupon code"
                placeholder="Enter promo code"
                autoComplete="off"
                value={typed}
                onValueChange={(v) => {
                  setTyped(v);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && typed.trim()) {
                    e.preventDefault();
                    apply();
                  }
                }}
                invalid={!!error}
                aria-invalid={!!error || undefined}
                aria-describedby={error ? `${fieldId}-error` : undefined}
                containerClassName="min-w-0 flex-1"
              />
              <Button hierarchy="outline-brand" size="lg" onClick={apply} disabled={!typed.trim()}>
                Apply
              </Button>
            </div>
            {error && (
              <p id={`${fieldId}-error`} role="alert" className="m-0 text-sm leading-sm text-text-error">
                {error}
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
}
