"use client";

// The pick-one chips of PCB Details and 3D Details (B12–B31, C03–C06): one component, so both
// forms read the same. Built from the design system only:
// - each chip is the DS input's shell at size md (36 px, radius lg, the 1.5 px input edge, the
//   input fill), its words in the input's text, and the DS Radio (A08, sm) at its end, as the
//   Figma draws it: an empty ring on every choice, the filled mark on the picked one;
// - hover steps the edge (input-border-hover), the picked chip takes the brand edge and brand
//   ink, focus is the DS 3 px halo (shadow-focus-brand);
// - a greyed choice (`off`) is the input's disabled fill, edge and ink with the disabled Radio,
//   says why in the DS Tooltip on hover or focus (X6) and to a screen reader (aria-describedby),
//   and can't be picked. It is its own Tab stop, so a keyboard user can reach it and read the
//   reason (the arrows still skip it); on a touch screen, where hover never happens, the reasons
//   are written under the group, one line per reason (UX study U33, owner-approved).
// Real buttons with role="radio" (no hidden inputs: a visually hidden input with no positioned
// parent sat outside the page's scroll box, and picking it scrolled the whole window away). One
// Tab stop for the pick (the picked chip) plus one per greyed chip; the arrows move the pick, skip
// greyed choices and wrap.

import * as React from "react";
import { Radio, Tooltip } from "@/components/ideeza";
import { cn } from "@/lib/utils";

export type ChipOption = { value: string; label?: string; off?: string; swatch?: string };

/** 44 px tall on a touch screen (rule 8). */
export const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

// ─────────────────────────── hint ───────────────────────────

const EDGE = 8;

/** The DS Tooltip above `children` while hovered or focused. The bubble is nudged sideways so it
 *  never leaves the window (a chip at the form's left edge on a phone). */
export function Hint({ text, children, className }: { text?: string; children: React.ReactNode; className?: string }) {
  const [show, setShow] = React.useState(false);
  const [dx, setDx] = React.useState(0);
  const tipRef = React.useRef<HTMLSpanElement>(null);
  React.useLayoutEffect(() => {
    if (!show) return;
    const r = tipRef.current?.getBoundingClientRect();
    if (!r) return;
    const vw = document.documentElement.clientWidth;
    setDx(r.left < EDGE ? EDGE - r.left : r.right > vw - EDGE ? vw - EDGE - r.right : 0);
  }, [show]);
  if (!text) return <>{children}</>;
  const hide = () => {
    setShow(false);
    setDx(0);
  };
  return (
    <span className={cn("relative inline-flex max-w-full", className)} onMouseEnter={() => setShow(true)} onMouseLeave={hide} onFocus={() => setShow(true)} onBlur={hide}>
      {children}
      {show && (
        <span ref={tipRef} aria-hidden className="pointer-events-none absolute bottom-full left-1/2 z-popover mb-[4px]" style={{ transform: `translateX(calc(-50% + ${dx}px))` }}>
          <Tooltip label={text} wrap />
        </span>
      )}
    </span>
  );
}

// ─────────────────────────── chips ───────────────────────────

export function ChoiceChips({
  labelledBy,
  label,
  value,
  options,
  onChange,
  layout = "wrap",
}: {
  /** The id of the field's label: the group's name… */
  labelledBy?: string;
  /** …or the name itself, when no label is drawn. */
  label?: string;
  value: string;
  options: readonly ChipOption[];
  onChange: (value: string) => void;
  /** wrap: each chip as wide as its words (PCB); grid: equal cells (3D); pair: two halves. */
  layout?: "wrap" | "grid" | "pair";
}) {
  const reasonId = React.useId();
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const pickedAt = options.findIndex((o) => o.value === value && !o.off);
  const tabAt = pickedAt >= 0 ? pickedAt : options.findIndex((o) => !o.off);
  const move = (from: number, dir: 1 | -1) => {
    for (let step = 1; step <= options.length; step++) {
      const i = (from + dir * step + options.length) % options.length;
      if (!options[i].off) {
        onChange(options[i].value);
        refs.current[i]?.focus();
        return;
      }
    }
  };
  // Touch screens: "2.5 oz, 3.5 oz, 4.5 oz: Heavy copper isn't offered yet", one line per reason.
  const reasons = new Map<string, string[]>();
  for (const o of options) if (o.off) reasons.set(o.off, [...(reasons.get(o.off) ?? []), o.label ?? o.value]);
  const group = (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : label}
      className={cn(
        layout === "wrap" && "flex flex-wrap gap-[8px]",
        layout === "grid" && "grid grid-cols-[repeat(auto-fill,minmax(min(100%,136px),1fr))] gap-[8px]",
        layout === "pair" && "grid grid-cols-2 gap-[8px]",
      )}
    >
      {options.map((o, i) => {
        const off = !!o.off;
        const on = o.value === value && !off;
        const chip = (
          <button
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={off || undefined}
            aria-describedby={off ? `${reasonId}-${i}` : undefined}
            tabIndex={off || i === tabAt ? 0 : -1}
            onClick={() => {
              if (!off && !on) onChange(o.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                move(i, 1);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                move(i, -1);
              }
            }}
            style={{ borderWidth: "var(--border-width-1-5)", paddingLeft: "var(--spacing-5)", paddingRight: "var(--spacing-5)" }}
            className={cn(
              "flex min-h-[36px] min-w-0 max-w-full items-center gap-[8px] rounded-lg border-solid py-[6px] text-left text-md leading-md outline-none transition-[border-color,box-shadow] duration-fast focus-visible:shadow-focus-brand motion-reduce:transition-none",
              TAP,
              layout !== "wrap" && "w-full",
              off
                ? "cursor-not-allowed border-[var(--color-input-border-disabled)] bg-[var(--color-input-bg-disabled)] text-text-disabled"
                : on
                  ? "cursor-pointer border-[var(--color-border-brand)] bg-[var(--color-input-bg)] font-medium text-text-brand"
                  : "cursor-pointer border-[var(--color-input-border)] bg-[var(--color-input-bg)] text-[color:var(--color-input-text)] hover:border-[var(--color-input-border-hover)]",
            )}
          >
            {o.swatch && <span aria-hidden className="size-[16px] shrink-0 rounded-sm border border-solid border-border-strong" style={{ background: o.swatch }} />}
            <span className={cn("min-w-0 [overflow-wrap:anywhere]", layout !== "wrap" && "flex-1")}>{o.label ?? o.value}</span>
            <Radio checked={on} disabled={off} decorative size="sm" className="shrink-0" />
            {off && (
              <span id={`${reasonId}-${i}`} className="sr-only">
                {o.off}
              </span>
            )}
          </button>
        );
        return off ? (
          <Hint key={o.value} text={o.off} className={layout !== "wrap" ? "w-full" : undefined}>
            {chip}
          </Hint>
        ) : (
          <React.Fragment key={o.value}>{chip}</React.Fragment>
        );
      })}
    </div>
  );
  if (!reasons.size) return group;
  return (
    <div className="flex min-w-0 flex-col gap-[8px]">
      {group}
      {/* Screen readers already hear each reason on its chip; this is for eyes on a touch screen. */}
      <div aria-hidden className="hidden flex-col gap-[2px] [@media(pointer:coarse)]:flex">
        {[...reasons].map(([why, names]) => (
          <p key={why} className="m-0 text-sm leading-sm text-[color:var(--color-input-helper)]">
            {names.join(", ")}: {why}
          </p>
        ))}
      </div>
    </div>
  );
}

/** No · Yes as chips over a boolean. */
export const NO_YES: readonly ChipOption[] = [{ value: "No" }, { value: "Yes" }];
export const yes = (b: boolean) => (b ? "Yes" : "No");
