"use client";

// The small pieces Members Manage › Analytics and Time & Activity draw their people and times with:
// - MemberCell: the DS Avatar with initials (the staff have no photos), the Figma's presence dot (a green
//   dot while they are clocked in right now, said in words for a screen reader), the name and the role.
// - ActivityBar: the Figma's activity bar and percent, its fill by how active the time was (shared decision
//   8: 60% and up the success ink, 30–59% the warning ink, under 30% the error ink). The Figma has no
//   legend, so the bar says its band in the DS tooltip on hover and in words for a screen reader.
// - IdleBadge: the Figma's red idle chip, a DS Badge (error) with the time, or a dash when there was none.
// - SortMenu: the Figma's "Sort By ‹" / "Active Time ‹" chips: the DS Menu on the toolbar's filter chip.

import * as React from "react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Menu } from "@/components/ideeza";
import { TRIGGER, TRIGGER_IDLE, TRIGGER_ON } from "@/components/blog/list/popover";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { initialsOf } from "@/components/admin/finance/payroll/payroll-parts";
import { hoursOf } from "@/lib/admin/work-day";
import { adminHref } from "@/components/admin/nav";
import { cn } from "@/lib/utils";

// ── People ───────────────────────────────────────────────────────────────────

/** A member's Profile Details (Members › Profile). */
export const profileHref = (id: string) => adminHref(`members/members/${encodeURIComponent(id)}`);

/** Avatar, presence dot, name and the line under it (the role type). */
export function MemberCell({ name, line, working, size = "sm" }: { name: string; line?: React.ReactNode; working?: boolean; size?: "xs" | "sm" }) {
  return (
    <span className="flex min-w-0 items-center gap-4">
      <span className="relative inline-flex shrink-0">
        <Avatar initials={initialsOf(name)} size={size} />
        {working && <span aria-hidden className="absolute -bottom-px -right-px size-[10px] rounded-full border-2 border-solid border-[color:var(--color-bg-surface)] bg-bg-success" />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-md leading-md text-text-primary">
          {name}
          {working && <span className="sr-only">, working now</span>}
        </span>
        {line && <span className="truncate text-sm leading-sm text-text-secondary">{line}</span>}
      </span>
    </span>
  );
}

// ── Activity ─────────────────────────────────────────────────────────────────

export type ActivityTone = "success" | "warning" | "error";
/** The band an activity share is in (shared decision 8). */
export const activityToneOf = (pct: number): ActivityTone => (pct >= 60 ? "success" : pct >= 30 ? "warning" : "error");
const BAND_WORD: Record<ActivityTone, string> = { success: "60% and up: good", warning: "30–59%: fair", error: "under 30%: low" };
const FILL: Record<ActivityTone, string> = { success: "bg-bg-success", warning: "bg-bg-warning", error: "bg-bg-error" };
/** The bands in a sentence, for a card's caption. */
export const ACTIVITY_BANDS = "Activity bars: 60% and up is good, 30–59% fair, under 30% low.";

/** The bar and the percent. Above a DataTable row's stretched link, so the pointer reaches its tip. */
export function ActivityBar({ value, className }: { value: number; className?: string }) {
  const tone = activityToneOf(value);
  const { setAnchor, show, hide, node } = useHoverTip(`Activity ${value}%, ${BAND_WORD[tone]}`);
  return (
    <span
      ref={setAnchor}
      onPointerEnter={show}
      onPointerLeave={() => hide()}
      className={cn("relative z-sticky flex min-w-[112px] items-center gap-4", className)}
    >
      <span aria-hidden className="h-[6px] min-w-[64px] flex-1 overflow-hidden rounded-full bg-bg-subtle">
        <span
          className={cn("block h-full w-full rounded-full transition-transform duration-normal ease-decelerate motion-reduce:transition-none", FILL[tone])}
          style={{ transform: `translateX(${Math.min(100, Math.max(0, value)) - 100}%)` }}
        />
      </span>
      <span className="w-[40px] shrink-0 text-right text-sm leading-sm tabular-nums text-text-primary">
        {value}%<span className="sr-only">, {BAND_WORD[tone]}</span>
      </span>
      {node}
    </span>
  );
}

/** The idle time as the Figma's red chip, or a dash when there was none. */
export function IdleBadge({ minutes }: { minutes: number }) {
  if (minutes <= 0)
    return (
      <span className="text-md leading-md text-text-tertiary">
        <span aria-hidden>—</span>
        <span className="sr-only">None</span>
      </span>
    );
  return (
    <Badge tone="error" className="tabular-nums">
      {hoursOf(minutes)}
    </Badge>
  );
}

// ── Sort menus ───────────────────────────────────────────────────────────────

/** A toolbar chip with a one-of menu: the chip names the menu, and the pick once it isn't the first. */
export function SortMenu<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  const current = options.find((o) => o.id === value) ?? options[0];
  const changed = current.id !== options[0].id;
  return (
    <Menu
      label={name}
      align="end"
      items={options.map((o) => ({ id: o.id, label: o.label, selected: o.id === value, onSelect: () => onChange(o.id) }))}
      trigger={(props, { open }) => (
        <button {...props} type="button" aria-label={`${name}: ${current.label}`} className={cn(TRIGGER, changed ? TRIGGER_ON : TRIGGER_IDLE, "min-h-[40px] py-4")}>
          <span className="truncate">{changed ? `${name} · ${current.label}` : name}</span>
          <Icon icon={ArrowDown01Icon} size={16} className={cn("shrink-0 transition-transform duration-fast", open && "rotate-180")} />
        </button>
      )}
    />
  );
}
