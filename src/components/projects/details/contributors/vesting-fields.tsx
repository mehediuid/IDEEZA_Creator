"use client";

// Enable vesting, under an Owner's Share (owner, 2026-12-13; the old Figma's "Enable Vesting", a
// date per part and "Add Another Vesting"). Off: the whole share is theirs from the day they're
// added. On: the share is given in parts, each a share and how many months after they're added it
// becomes theirs, its date shown beside it; "Add another vesting" adds a part three months after
// the last holding what is still unplaced. The parts must add up to the share (vesting.ts
// checkVesting); the line under the parts says how they add up, or what is wrong.
//
// Used by both places an Owner is given a share: the Contributors tab's Add New Contributor and
// Earn › Money › Splits' Add / Edit contributor. In an edit, a part whose date has come is held
// (its share is already theirs).

import * as React from "react";
import { Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, NumberInput, Toggle } from "@/components/ideeza";
import { formatDate } from "@/lib/manual/project-summary";
import { VESTING_MAX_MONTHS, VESTING_MAX_PARTS, checkVesting, nextRowOf, vestDateOf, type VestingRow } from "@/lib/manual/vesting";
import { cn } from "@/lib/utils";
import { PHONE_TAP } from "./parts";
import { TOUCH_AREA } from "@/components/settings/audience-controls";

/** A part's row: its share, its months, then the remove button's slot. */
const ROW = "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-4";

export function VestingFields({
  on,
  onToggle,
  rows,
  onRows,
  share,
  from,
  now,
  showError,
  id,
}: {
  /** The block's id, so a form can move focus into it. */
  id?: string;
  on: boolean;
  onToggle: () => void;
  rows: VestingRow[];
  onRows: (rows: VestingRow[]) => void;
  /** The Owner's share as typed, a whole number or 0 while it isn't one yet. */
  share: number;
  /** When the parts count from: the day they're added (today in an add). */
  from: number;
  now: number;
  /** Say what is wrong once the person has worked on the parts, or tried to send. */
  showError: boolean;
}) {
  const labelId = React.useId();
  const hintId = React.useId();
  const msgId = React.useId();
  const check = checkVesting(rows, share);
  const placed = rows.reduce((sum, r) => sum + (Number(r.share) || 0), 0);
  const message = !check.ok && showError ? check.error : null;
  const sum =
    rows.length > 1 && rows.every((r) => Number(r.share) > 0)
      ? `${rows.map((r) => `${Number(r.share)}%`).join(" + ")} = ${placed}%${share > 0 ? ` of the ${share}% share` : ""}`
      : null;

  const setRow = (i: number, patch: Partial<VestingRow>) => onRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const held = (r: VestingRow) => {
    const m = Number(r.months);
    return Number.isInteger(m) && m >= 1 && vestDateOf(from, m) <= now;
  };

  return (
    <div id={id} className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          <span id={labelId} className="text-md font-medium leading-md text-text-primary">
            Enable vesting
          </span>
          <span id={hintId} className="text-sm leading-sm text-text-secondary">
            Give the share in parts over time. Each part becomes theirs on its date; until then it stays with you.
          </span>
        </div>
        <Toggle checked={on} onChange={onToggle} aria-label="Enable vesting" className={TOUCH_AREA} />
      </div>

      {on && (
        <div role="group" aria-labelledby={labelId} aria-describedby={message ? msgId : hintId} className="flex flex-col gap-4">
          {/* The two columns named once, over every part (the fields keep their own names for screen readers). */}
          <div aria-hidden className={cn(ROW, "text-md leading-md text-[color:var(--color-input-label)]")}>
            <span>Share (%)</span>
            <span>After (months)</span>
            <span className="size-[36px]" />
          </div>
          <ol className="-mt-2 flex flex-col gap-4">
            {rows.map((r, i) => {
              const months = Number(r.months);
              const dated = Number.isInteger(months) && months >= 1 && months <= VESTING_MAX_MONTHS;
              const locked = held(r);
              return (
                <li key={i} className="flex flex-col gap-2">
                  <div className={ROW}>
                    <NumberInput
                      value={r.share}
                      onChange={(v) => setRow(i, { share: v })}
                      min={1}
                      max={share || 100}
                      size="lg"
                      stepsWhat={`part ${i + 1}'s share`}
                      ariaLabel={`Part ${i + 1}: share (%)`}
                      disabled={locked}
                    />
                    <NumberInput
                      value={r.months}
                      onChange={(v) => setRow(i, { months: v })}
                      min={1}
                      max={VESTING_MAX_MONTHS}
                      size="lg"
                      stepsWhat={`part ${i + 1}'s months`}
                      ariaLabel={`Part ${i + 1}: months after they're added`}
                      disabled={locked}
                    />
                    {rows.length > 1 && !locked ? (
                      <IconButton
                        type="button"
                        hierarchy="ghost"
                        size="md"
                        icon={<Icon icon={Delete02Icon} size={16} />}
                        aria-label={`Remove part ${i + 1}`}
                        onClick={() => onRows(rows.filter((_, j) => j !== i))}
                        className={PHONE_TAP}
                      />
                    ) : (
                      <span aria-hidden className="size-[36px]" />
                    )}
                  </div>
                  <span className="text-sm leading-sm text-text-tertiary">
                    {dated
                      ? `Part ${i + 1} · ${locked ? "theirs since" : "becomes theirs on"} ${formatDate(vestDateOf(from, months))}`
                      : `Part ${i + 1} · 1 to ${VESTING_MAX_MONTHS} months after they're added`}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button
              type="button"
              hierarchy="secondary"
              size="sm"
              iconLeading={<Icon icon={PlusSignIcon} size={16} />}
              disabled={rows.length >= VESTING_MAX_PARTS}
              onClick={() => onRows([...rows, nextRowOf(rows, share)])}
              className={PHONE_TAP}
            >
              Add another vesting
            </Button>
            {rows.length >= VESTING_MAX_PARTS && (
              <span className="text-sm leading-sm text-text-secondary">Up to {VESTING_MAX_PARTS} parts.</span>
            )}
          </div>

          {message ? (
            <span id={msgId} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {message}
            </span>
          ) : sum ? (
            <span className={cn("text-sm leading-sm", check.ok ? "text-text-secondary" : "text-text-tertiary")}>{sum}</span>
          ) : null}
        </div>
      )}
    </div>
  );
}
