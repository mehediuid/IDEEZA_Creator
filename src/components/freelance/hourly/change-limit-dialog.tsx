"use client";

// Change Limit (plan C26, S27–S28), from the order's header and from Order Details › Spending:
// the Weekly Limit as radio cards 20 · 40 · 60 hrs or your own whole number, with what it can cost
// at most a week ("$2,200/week max" = rate × hours), and an optional Monthly Limit behind
// "+ Set limit" ($ field, × removes it). Save stays shut, with the reason, until the numbers are
// ones rules.changeLimit takes.

import * as React from "react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, ModalFrame, Radio, TextInput, linkVariants } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { WEEKLY_LIMITS } from "@/lib/freelance/catalog";
import { wholeOf } from "@/lib/freelance/hourly";
import { centsOf, typedOf, usd, weeklyCapOf } from "@/lib/freelance/money";
import { changeLimit } from "@/lib/freelance/rules";
import { changeFreelance, useFreelance } from "@/lib/freelance/store";
import type { Order } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";

type Choice = `${number}` | "own";

export function ChangeLimitDialog({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  if (!open || !order.hourly) return null;
  return <LimitForm order={order} onClose={onClose} />;
}

const CARD =
  "flex min-h-[40px] cursor-pointer items-center gap-4 rounded-lg border border-solid px-5 py-3 transition-colors duration-fast has-[:focus-visible]:shadow-focus-brand [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

function LimitForm({ order, onClose }: { order: Order; onClose: () => void }) {
  const terms = order.hourly!;
  const { data } = useFreelance();
  const toast = usePostToast();
  const name = React.useId();
  const labelId = React.useId();
  const preset = WEEKLY_LIMITS.includes(terms.weeklyLimit);
  const [choice, setChoice] = React.useState<Choice>(preset ? `${terms.weeklyLimit}` : "own");
  const [own, setOwn] = React.useState(preset ? "" : String(terms.weeklyLimit));
  const [monthlyOn, setMonthlyOn] = React.useState(terms.monthlyLimit !== null);
  const [monthly, setMonthly] = React.useState(terms.monthlyLimit !== null ? typedOf(terms.monthlyLimit) : "");
  const ownRef = React.useRef<HTMLInputElement>(null);
  const monthlyRef = React.useRef<HTMLInputElement>(null);

  const weekly = choice === "own" ? wholeOf(own) : Number(choice);
  const monthlyCents = monthlyOn ? centsOf(monthly) : null;
  const problem =
    weekly === null
      ? "Enter whole hours a week, from 1 to 168."
      : monthlyOn && monthlyCents === null
        ? "Enter a monthly limit, or remove it."
        : (() => {
            const r = changeLimit(data, order.id, weekly, monthlyCents);
            return r.ok ? null : r.reason;
          })();

  const save = () => {
    if (problem || weekly === null) return;
    const r = changeFreelance((d) => changeLimit(d, order.id, weekly, monthlyCents));
    if (!r.ok) {
      toast(r.reason);
      return;
    }
    toast("Limit saved");
    onClose();
  };

  return (
    <ModalFrame
      open
      size="sm"
      title="Change Limit"
      onClose={onClose}
      footer={
        <div className="flex w-full flex-col gap-6">
          {problem && (
            <p aria-live="polite" className="m-0 text-sm leading-sm text-text-secondary">
              {problem}
            </p>
          )}
          <div className="grid grid-cols-2 gap-6">
            <Button hierarchy="secondary" size="lg" onClick={onClose}>
              Cancel
            </Button>
            <Button hierarchy="primary" size="lg" disabled={!!problem} onClick={save}>
              Save
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-8 rounded-lg border border-solid border-border px-8 py-8 [container-type:inline-size]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <span id={labelId} className="text-md font-medium leading-md text-text-primary">
              Weekly Limit
            </span>
            {weekly !== null && weekly >= 1 && weekly <= 168 && (
              <span className="text-md leading-md tabular-nums text-text-secondary">{usd(weeklyCapOf(terms.rate, weekly))}/week max</span>
            )}
          </div>
          <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-2 gap-4 [@container(min-width:400px)]:grid-cols-4">
            {WEEKLY_LIMITS.map((h) => {
              const on = choice === `${h}`;
              return (
                <label key={h} className={cn(CARD, on ? "border-border-brand" : "border-border hover:bg-bg-subtle")}>
                  <input type="radio" name={name} checked={on} onChange={() => setChoice(`${h}`)} className="sr-only" />
                  <Radio checked={on} decorative size="sm" />
                  <span className="text-md font-medium leading-md text-text-primary">{h} hrs</span>
                </label>
              );
            })}
            <div className={cn(CARD, "cursor-default px-4", choice === "own" ? "border-border-brand" : "border-border")}>
              <label className="flex cursor-pointer items-center">
                <input
                  type="radio"
                  name={name}
                  checked={choice === "own"}
                  onChange={() => {
                    setChoice("own");
                    ownRef.current?.focus();
                  }}
                  className="sr-only"
                  aria-label="Your own hours a week"
                />
                <Radio checked={choice === "own"} decorative size="sm" />
              </label>
              <TextInput
                ref={ownRef}
                size="sm"
                inputMode="numeric"
                placeholder="00"
                aria-label="Hours a week"
                value={own}
                onValueChange={(v) => {
                  setOwn(v);
                  setChoice("own");
                }}
                onFocus={() => setChoice("own")}
                invalid={choice === "own" && own.trim() !== "" && weekly === null}
                containerClassName="min-w-0 flex-1"
              />
            </div>
          </div>
        </div>
        <div className="flex min-h-[36px] flex-wrap items-center justify-between gap-4">
          <span className="text-md leading-md text-text-secondary">Monthly Limit (optional)</span>
          {monthlyOn ? (
            <div className="flex items-center gap-2">
              <TextInput
                ref={monthlyRef}
                size="sm"
                inputMode="decimal"
                prefixText="$"
                placeholder="0"
                aria-label="Monthly limit in dollars"
                value={monthly}
                onValueChange={setMonthly}
                invalid={monthly.trim() !== "" && monthlyCents === null}
                containerClassName="w-[120px]"
              />
              <IconButton
                size="sm"
                aria-label="Remove the monthly limit"
                icon={<Icon icon={Cancel01Icon} />}
                className="[@media(pointer:coarse)]:size-[var(--touch-min)]"
                onClick={() => {
                  setMonthlyOn(false);
                  setMonthly("");
                }}
              />
            </div>
          ) : (
            <button
              type="button"
              className={cn(linkVariants({ color: "brand", size: "md" }), "[@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
              onClick={() => {
                setMonthlyOn(true);
                window.requestAnimationFrame(() => monthlyRef.current?.focus());
              }}
            >
              + Set limit
            </button>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}
