"use client";

// The payment page's summary (plan B18–B24, E15, E16; Figma S16–S19, O11–O13), in the Figma's
// order: the amount and its time, the freelancer (name and role from their own facts, F8, F24),
// the milestone schedule, an hourly contract's Weekly Limit (20 / 40 / 60 / Custom, then the
// optional monthly cap) and manual time, what is charged, the one primary naming the amount
// (greyed with its reason until it can go), the note, the fee box (E03) and the terms line (F10).
// Below a 1024 px page it sits under the form (X11).

import * as React from "react";
import { Cancel01Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Checkbox, IconButton, Popover, Radio, TextInput, linkVariants } from "@/components/ideeza";
import { WEEKLY_LIMITS } from "@/lib/freelance/catalog";
import { TERMS_LINE, type PaySummary } from "@/lib/freelance/pay";
import type { Freelancer, OfferTerms } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";
import { FeeBox, FreelancerAvatar } from "../kit";

/** A group inside the summary (the Figma's boxes): a hairline, no fill, no shadow. */
const GROUP = "flex flex-col gap-[12px] rounded-xl border border-solid border-border-subtle px-[12px] py-[12px]";

/** The primary: `reason` greys it and says why; `message` says what just happened (a payment
 *  cancelled in the wallet) without greying it. */
export type SummaryCta = { label: string; onClick: () => void; loading: boolean; reason: string | null; message: string | null };

export function PaySummaryCard({
  summary,
  freelancer,
  terms,
  limits,
  cta,
}: {
  summary: PaySummary;
  freelancer: Freelancer;
  terms: OfferTerms;
  /** Hourly: the Weekly Limit box and the manual time choice. */
  limits?: React.ReactNode;
  cta: SummaryCta;
}) {
  const hintId = React.useId();
  const noteId = React.useId();
  return (
    <section
      aria-label="Summary"
      className="flex flex-col gap-[16px] rounded-2xl border border-solid border-border bg-bg-surface p-[16px] [container-type:inline-size] [@container(min-width:720px)]:p-[24px]"
    >
      <dl className="m-0 grid grid-cols-2 gap-[12px] rounded-xl bg-bg-subtle px-[16px] py-[12px]">
        <div className="flex min-w-0 flex-col-reverse">
          <dt className="text-sm leading-sm text-text-secondary">{summary.amountLabel}</dt>
          <dd className="m-0 text-xl font-semibold leading-xl tabular-nums text-text-brand">{summary.amount}</dd>
        </div>
        {summary.time && (
          <div className="flex min-w-0 flex-col-reverse">
            <dt className="text-sm leading-sm text-text-secondary">{summary.timeLabel}</dt>
            <dd className="m-0 text-md leading-md text-text-primary">{summary.time}</dd>
          </div>
        )}
      </dl>

      <div className={cn(GROUP, "flex-row items-center")}>
        <FreelancerAvatar f={freelancer} size="sm" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-md font-semibold leading-md text-text-primary">{freelancer.name}</span>
          <span className="truncate text-sm leading-sm text-text-secondary">{freelancer.role}</span>
        </div>
      </div>

      {summary.schedule.length > 0 && (
        <div className={GROUP}>
          <h3 className="m-0 text-sm font-regular leading-sm text-text-secondary">Milestone schedule</h3>
          <ol className="m-0 flex list-none flex-col gap-[8px] p-0">
            {summary.schedule.map((m) => (
              <li key={m.title} className="flex items-baseline justify-between gap-[12px] text-md leading-md">
                <span className="min-w-0 truncate text-text-primary" title={m.title}>
                  {m.title}
                </span>
                <span className="shrink-0 tabular-nums text-text-primary">{m.amount}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {limits}

      <dl className="m-0 flex flex-col gap-[8px]">
        {summary.lines.map((l) => (
          <div key={l.label} className="flex items-baseline justify-between gap-[12px]">
            <dt className="text-md leading-md text-text-primary">{l.label}</dt>
            <dd className="m-0 text-md font-semibold leading-md tabular-nums text-text-primary">{l.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-[8px]">
        <Button
          hierarchy="primary"
          size="xl"
          className="w-full whitespace-normal"
          onClick={cta.onClick}
          disabled={!!cta.reason}
          loading={cta.loading}
          aria-describedby={cta.message || cta.reason ? `${hintId} ${noteId}` : noteId}
        >
          {cta.label}
        </Button>
        {(cta.message || cta.reason) && (
          <p id={hintId} role="status" className="m-0 text-center text-sm leading-sm text-text-secondary">
            {cta.message ?? cta.reason}
          </p>
        )}
      </div>

      <p id={noteId} className="m-0 flex items-start gap-[8px] rounded-lg border border-solid border-border-subtle px-[12px] py-[10px] text-sm leading-sm text-text-secondary">
        <span aria-hidden className="mt-[1px] shrink-0 text-[color:var(--color-icon-default)]">
          <Icon icon={InformationCircleIcon} size={16} />
        </span>
        {summary.note}
      </p>

      <FeeBox terms={terms} fundedNow={false} />

      <p className="m-0 text-sm leading-sm text-text-secondary">{TERMS_LINE}</p>
    </section>
  );
}

// ─────────────────────────── hourly (B21–B23, E16) ───────────────────────────

export type WeeklyPick = number | "custom";

const CARD =
  "flex min-h-[40px] items-center gap-[8px] rounded-lg border border-solid px-[10px] py-[8px] text-left text-md leading-md text-text-primary outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** Weekly Limit as radio cards (20 / 40 / 60 / Custom with its own number), then Monthly cap
 *  (optional): "+ Set limit" opens a $ field with × to take it off. */
export function WeeklyLimit({
  pick,
  onPick,
  custom,
  onCustom,
  customProblem,
  monthlyOpen,
  onMonthlyOpen,
  monthly,
  onMonthly,
  monthlyProblem,
}: {
  pick: WeeklyPick;
  onPick: (p: WeeklyPick) => void;
  custom: string;
  onCustom: (v: string) => void;
  customProblem: string | null;
  monthlyOpen: boolean;
  onMonthlyOpen: (open: boolean) => void;
  monthly: string;
  onMonthly: (v: string) => void;
  monthlyProblem: string | null;
}) {
  const options: WeeklyPick[] = [...WEEKLY_LIMITS, "custom"];
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const customRef = React.useRef<HTMLInputElement>(null);
  const monthlyRef = React.useRef<HTMLInputElement>(null);
  const setRef = React.useRef<HTMLButtonElement>(null);
  const focusAfter = React.useRef<"custom" | "monthly" | "set" | null>(null);
  const [customTouched, setCustomTouched] = React.useState(false);
  const [monthlyTouched, setMonthlyTouched] = React.useState(false);
  const ids = { title: React.useId(), custom: React.useId(), monthly: React.useId(), mLabel: React.useId() };

  // Focus follows what was just opened or closed (the custom field, the $ field, + Set limit).
  React.useEffect(() => {
    const to = focusAfter.current;
    focusAfter.current = null;
    if (to === "custom") customRef.current?.focus();
    else if (to === "monthly") monthlyRef.current?.focus();
    else if (to === "set") setRef.current?.focus();
  }, [pick, monthlyOpen]);

  const choose = (i: number, focus: boolean) => {
    const p = options[i];
    if (p === "custom" && pick !== "custom") focusAfter.current = focus ? null : "custom";
    onPick(p);
    if (focus) refs.current[i]?.focus();
  };

  return (
    <div className={GROUP}>
      <span id={ids.title} className="text-md font-medium leading-md text-text-primary">
        Weekly Limit
      </span>
      <div role="radiogroup" aria-labelledby={ids.title} className="grid grid-cols-2 gap-[8px] [@container(min-width:480px)]:grid-cols-4">
        {options.map((p, i) => {
          const on = pick === p;
          return (
            <button
              key={String(p)}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => choose(i, false)}
              onKeyDown={(e) => {
                const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                if (!dir) return;
                e.preventDefault();
                choose((i + dir + options.length) % options.length, true);
              }}
              className={cn(CARD, on ? "border-border-brand" : "border-border hover:bg-bg-subtle")}
            >
              <Radio checked={on} decorative size="sm" />
              <span className="whitespace-nowrap">{p === "custom" ? "Custom" : `${p} hrs`}</span>
            </button>
          );
        })}
      </div>
      {pick === "custom" && (
        <div className="flex flex-col gap-[4px]">
          <TextInput
            ref={customRef}
            id={ids.custom}
            size="md"
            inputMode="numeric"
            aria-label="Hours a week"
            placeholder="Hours a week"
            suffix="hrs/week"
            value={custom}
            onValueChange={onCustom}
            onBlur={() => setCustomTouched(true)}
            invalid={customTouched && !!customProblem}
            aria-invalid={(customTouched && !!customProblem) || undefined}
            aria-describedby={customTouched && customProblem ? `${ids.custom}-help` : undefined}
          />
          {customTouched && customProblem && (
            <span id={`${ids.custom}-help`} className="text-sm leading-sm text-text-error">
              {customProblem}
            </span>
          )}
        </div>
      )}
      <div className="flex min-h-[36px] flex-wrap items-center justify-between gap-[8px]">
        <span id={ids.mLabel} className="text-sm leading-sm text-text-secondary">
          Monthly cap (optional)
        </span>
        {monthlyOpen ? (
          <span className="flex items-center gap-[4px]">
            <TextInput
              ref={monthlyRef}
              id={ids.monthly}
              size="md"
              inputMode="decimal"
              prefixText="$"
              aria-labelledby={ids.mLabel}
              value={monthly}
              onValueChange={onMonthly}
              onBlur={() => setMonthlyTouched(true)}
              invalid={monthlyTouched && !!monthlyProblem}
              aria-invalid={(monthlyTouched && !!monthlyProblem) || undefined}
              aria-describedby={monthlyTouched && monthlyProblem ? `${ids.monthly}-help` : undefined}
              containerClassName="w-[128px]"
            />
            <IconButton
              size="md"
              icon={<Icon icon={Cancel01Icon} size={18} />}
              aria-label="Remove the monthly limit"
              onClick={() => {
                focusAfter.current = "set";
                setMonthlyTouched(false);
                onMonthlyOpen(false);
              }}
              className="[@media(pointer:coarse)]:size-[var(--touch-min)]"
            />
          </span>
        ) : (
          <button
            ref={setRef}
            type="button"
            onClick={() => {
              focusAfter.current = "monthly";
              onMonthlyOpen(true);
            }}
            className={cn(linkVariants({ size: "sm" }), "[@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
          >
            + Set limit
          </button>
        )}
      </div>
      {monthlyOpen && monthlyTouched && monthlyProblem && (
        <span id={`${ids.monthly}-help`} className="text-sm leading-sm text-text-error">
          {monthlyProblem}
        </span>
      )}
    </div>
  );
}

/** ☑ "Allow freelancer to log time manually if needed" (on by default) and Learn More, which
 *  opens a short explanation beside it. */
export function ManualTime({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const [open, setOpen] = React.useState(false);
  const wrap = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const ids = { pop: React.useId(), title: React.useId() };

  // Outside a click closes it; Escape closes it and hands the keyboard back to Learn More.
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative flex flex-col items-start gap-[2px]">
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className="flex items-start gap-[8px] rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
      >
        <Checkbox checked={on} decorative size="sm" />
        <span className="text-md leading-md text-text-primary">Allow freelancer to log time manually if needed</span>
      </button>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? ids.pop : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(linkVariants({ size: "sm" }), "ml-[28px] [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
      >
        Learn More
      </button>
      {open && (
        <Popover
          id={ids.pop}
          role="dialog"
          aria-labelledby={ids.title}
          titleId={ids.title}
          placement="bottom"
          arrowOffset={40}
          title="Manual time"
          className="absolute left-[16px] top-full z-popover mt-[8px]"
        >
          If the tracker can&apos;t record some work, like a call or bench testing, the freelancer can add that time by hand with a
          memo. It shows in the work diary as manual time, without screenshots, and you approve it with the week&apos;s other hours.
          You can turn it off later on the order.
        </Popover>
      )}
    </div>
  );
}
