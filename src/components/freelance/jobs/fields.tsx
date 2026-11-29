"use client";

// Post a Job's form parts, from the design system: a labelled field (the label SelectMenu draws,
// so every field on the form reads the same) and the radio cards the pay type and the experience
// level are picked with (A11, A17: a pick-one choice is a card with the DS Radio, never tabs).

import * as React from "react";
import { Radio } from "@/components/ideeza";
import { cn } from "@/lib/utils";

/** Touch targets reach 44 px on a coarse pointer (X11). */
export const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** A label over its control, an optional help line and an error under it. */
export function Field({
  label,
  htmlFor,
  hint,
  hintId,
  error,
  errorId,
  children,
  className,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  hintId?: string;
  error?: string | null;
  errorId?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-[var(--spacing-2)]", className)}>
      <label htmlFor={htmlFor} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
        {label}
      </label>
      {children}
      {hint && (
        <p id={hintId} className="m-0 text-sm leading-sm text-[color:var(--color-input-helper)]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="m-0 text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {error}
        </p>
      )}
    </div>
  );
}

export type CardOption<V extends string> = { value: V; label: string; line: string; disabled?: boolean };

/**
 * One choice of several, as cards in a row (stacked below a 560 px container). One Tab stop on
 * the chosen card; the arrows move the choice and wrap, as a radio group does.
 */
export function RadioCards<V extends string>({
  label,
  labelId,
  value,
  options,
  onChange,
  describedBy,
}: {
  label: string;
  labelId: string;
  value: V;
  options: readonly CardOption<V>[];
  onChange: (v: V) => void;
  describedBy?: string;
}) {
  const refs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const live = options.filter((o) => !o.disabled);
  const move = (from: V, by: 1 | -1) => {
    const i = live.findIndex((o) => o.value === from);
    const next = live[(i + by + live.length) % live.length];
    if (!next) return;
    onChange(next.value);
    refs.current[next.value]?.focus();
  };
  return (
    <div className="flex flex-col gap-[var(--spacing-2)]">
      <p id={labelId} className="m-0 text-md leading-md text-[color:var(--color-input-label)]">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        className="grid grid-cols-1 gap-[12px] [@container(min-width:560px)]:grid-cols-3"
      >
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => {
                refs.current[o.value] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={o.disabled}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  e.preventDefault();
                  move(value, 1);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  move(value, -1);
                }
              }}
              className={cn(
                "flex min-h-[var(--touch-min)] items-start gap-[12px] rounded-xl border border-solid bg-bg-surface px-[16px] py-[12px] text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
                on ? "border-border-brand" : "border-border",
                o.disabled ? "cursor-not-allowed" : !on && "hover:bg-bg-subtle",
              )}
            >
              <Radio checked={on} decorative disabled={o.disabled} size="sm" className="mt-[2px] shrink-0" />
              <span className="flex min-w-0 flex-col gap-[2px]">
                <span className={cn("text-md font-medium leading-md", o.disabled ? "text-text-disabled" : "text-text-primary")}>{o.label}</span>
                <span className={cn("text-sm leading-sm", o.disabled ? "text-text-disabled" : "text-text-secondary")}>{o.line}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
