"use client";

// The Contributors tab's small parts, all from the design system: a person's
// avatar, the status chip (F31's tones), the sub-tabs with their counts (G03),
// a labelled field, and a locked field (G12: "All modules · read-only").

import * as React from "react";
import { Avatar, Badge, SelectMenu, type BadgeTone } from "@/components/ideeza";
import { initialsOf } from "@/lib/manual/contributors";
import { CONTRIBUTOR_TAB_LABEL, CONTRIBUTOR_TABS, STATUS_LABEL, type ContributorTab, type DisplayStatus } from "@/lib/manual/contributor-access";
import type { Contributor } from "@/lib/manual/p2-types";
import { moveTab } from "@/lib/ui/tab-keys";
import { cn } from "@/lib/utils";

/** 44 px at phone width and on a coarse pointer (the project page's other phone targets). */
export const PHONE_TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function PersonAvatar({ c, size = "xs" }: { c: Pick<Contributor, "name" | "tone">; size?: "xs" | "sm" | "md" }) {
  return <Avatar initials={initialsOf(c.name) || "?"} color={c.tone} size={size} />;
}

const STATUS_TONE: Record<DisplayStatus, BadgeTone> = {
  active: "success",
  invited: "brand-outline",
  requested: "warning",
  declined: "error",
  revoked: "error",
  ended: "neutral",
};

export function StatusChip({ status }: { status: DisplayStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

/** G03: All · Requests · Active · Ended, each with its count. A tablist with one Tab stop; the
 *  arrows move the selection (tab-keys). The selected tab is the app's neutral one, never violet. */
export function SubTabs({
  active,
  counts,
  onSelect,
  controls,
}: {
  active: ContributorTab;
  counts: Record<ContributorTab, number>;
  onSelect: (tab: ContributorTab) => void;
  /** The id of the list the tabs filter. */
  controls: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="Contributors by status"
      onKeyDown={(e) => moveTab(e, CONTRIBUTOR_TABS, active, onSelect)}
      className="flex flex-nowrap gap-2 overflow-x-auto"
    >
      {CONTRIBUTOR_TABS.map((t) => {
        const on = t === active;
        return (
          <button
            key={t}
            type="button"
            role="tab"
            data-tab={t}
            aria-selected={on}
            aria-controls={controls}
            tabIndex={on ? 0 : -1}
            onClick={() => onSelect(t)}
            className={cn(
              "inline-flex h-[36px] shrink-0 items-center gap-3 rounded-lg px-6 text-md font-medium leading-md outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
              PHONE_TAP,
              on ? "bg-bg-subtle text-text-primary" : "text-text-secondary hover:bg-bg-subtle hover:text-text-primary",
            )}
          >
            {CONTRIBUTOR_TAB_LABEL[t]}
            <Badge tone="neutral" className="tabular-nums">
              {counts[t]}
            </Badge>
          </button>
        );
      })}
    </div>
  );
}

/** A label over its control, with an error or a hint under it. */
export function Field({
  label,
  htmlFor,
  labelId,
  error,
  errorId,
  hint,
  hintId,
  children,
}: {
  label: string;
  htmlFor?: string;
  labelId?: string;
  error?: string | null;
  errorId?: string;
  hint?: React.ReactNode;
  hintId?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {htmlFor ? (
        <label id={labelId} htmlFor={htmlFor} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
          {label}
        </label>
      ) : (
        <span id={labelId} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
          {label}
        </span>
      )}
      {children}
      {error ? (
        <span id={errorId} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {error}
        </span>
      ) : hint ? (
        <span id={hintId} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** A choice that can't be made here, shown as a greyed field with what it holds and why (G12). */
export function LockedField({ label, value, hint }: { label: string; value: string; hint: string }) {
  return <SelectMenu value={null} onChange={() => {}} options={[]} placeholder={value} label={label} hint={hint} disabled />;
}
