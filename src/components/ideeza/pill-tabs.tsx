"use client";

// IDEEZA Design System — A02 Tabs as the panel draws them (My projects,
// Manufacturing): round pills in a row, the current one on the brand tint with
// brand ink, each with its count in a small round badge. A real ARIA tablist:
// one Tab stop, ← → Home End move and select. 36 tall, 44 where the container
// is under 560 px (a finger). The row draws no line of its own: a page adds
// its hairline under it with `className`.

import * as React from "react";
import { cn } from "@/lib/utils";

export type PillTab<V extends string> = {
  value: V;
  label: string;
  /** The badge; null leaves it out. */
  count?: number | null;
  /** What the count means, for a screen reader ("3 unread"); "3" without it. */
  countLabel?: string;
};

export interface PillTabsProps<V extends string> {
  /** Names the tablist ("Projects by outcome"). */
  label: string;
  items: readonly PillTab<V>[];
  value: V;
  onChange: (v: V) => void;
  /** The panel every tab controls. */
  panelId?: string;
  /** Each tab's id, so the panel can be labelled by the current one. */
  idOf?: (v: V) => string;
  className?: string;
}

export function PillTabs<V extends string>({ label, items, value, onChange, panelId, idOf, className }: PillTabsProps<V>) {
  const refs = React.useRef(new Map<V, HTMLButtonElement>());
  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, from: V) => {
    const i = items.findIndex((t) => t.value === from);
    const n = items.length;
    const to =
      e.key === "ArrowRight"
        ? items[(i + 1) % n]
        : e.key === "ArrowLeft"
          ? items[(i - 1 + n) % n]
          : e.key === "Home"
            ? items[0]
            : e.key === "End"
              ? items[n - 1]
              : null;
    if (!to) return;
    e.preventDefault();
    onChange(to.value);
    refs.current.get(to.value)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={cn("flex flex-wrap items-center gap-[8px]", className)}>
      {items.map((t) => {
        const active = t.value === value;
        const hasCount = t.count !== null && t.count !== undefined;
        return (
          <button
            key={t.value}
            ref={(el) => {
              if (el) refs.current.set(t.value, el);
              else refs.current.delete(t.value);
            }}
            id={idOf?.(t.value)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId}
            aria-label={hasCount ? `${t.label}, ${t.countLabel ?? t.count}` : undefined}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => onKeyDown(e, t.value)}
            className={cn(
              "inline-flex h-[36px] cursor-pointer items-center gap-[8px] rounded-full border border-solid px-[14px] text-md font-semibold outline-none transition-colors duration-normal ease-decelerate focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-page motion-reduce:transition-none [@container(max-width:559px)]:h-[44px]",
              active
                ? "border-transparent bg-bg-brand-subtle text-text-brand"
                : "border-border bg-bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary",
            )}
          >
            {t.label}
            {hasCount && (
              <span
                aria-hidden
                className={cn(
                  "inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-[6px] text-sm font-semibold tabular-nums",
                  active ? "bg-bg-brand text-text-on-brand" : "bg-bg-subtle text-text-secondary",
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
