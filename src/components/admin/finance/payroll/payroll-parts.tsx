"use client";

// Finance › Payroll: the parts its pages share, so Payroll, Incr & Promotion, Employee Salaries and Salary
// Groups Settings read as one set (lib/admin/payroll.ts, payroll-actions.ts).
// - StaffCell: a person as every admin table draws one (DS AvatarLabelGroup, initials), the designation
//   under the name (the Figma's line under a name).
// - CentsText: money in one form everywhere, "$1,234.50" (the Figma mixed "$5,000", "$40,000.00", "$3333.33").
// - SlipStatusBadge (Paid green, Generated amber, the Figma's colours) and ChangeBadge (an increment or a
//   promotion green, a decrement or a demotion amber; the list's short words, the Figma's).
// - RowMenu: a row's ⋮ (DS Menu), an action that can't be taken greyed with why in its hint.
// - usePayrollPage: the record, today and the toasts every page uses, in one call.
// - The downloads and the facts in a dialog are Income Sources' own (ExportMenu, saveFile, FactColumns).

import * as React from "react";
import { MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Menu, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { centsWords } from "@/lib/admin/journal";
import { CHANGE_CHIP, CHANGE_WORD, isUp, type ChangeType } from "@/lib/admin/payroll";
import { SLIP_STATUS_WORD, type PayrollStore, type SlipStatus } from "@/lib/admin/payroll-actions";
import { cn } from "@/lib/utils";
import { useToday } from "../../dashboard/period";
import { usePayroll } from "../journal/use-journal";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** "Nayeem Majumder" → "NM". */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

export function StaffCell({ name, sub }: { name: string; sub?: React.ReactNode }) {
  return <AvatarLabelGroup name={name} supporting={sub} initials={initialsOf(name)} size="sm" className="max-w-full" />;
}

export function CentsText({ cents, className }: { cents: number; className?: string }) {
  return <span className={cn("whitespace-nowrap tabular-nums", className)}>{centsWords(cents)}</span>;
}

const SLIP_TONE: Record<SlipStatus, BadgeTone> = { paid: "success", generated: "warning" };
export function SlipStatusBadge({ status }: { status: SlipStatus }) {
  return <Badge tone={SLIP_TONE[status]}>{SLIP_STATUS_WORD[status]}</Badge>;
}

/** The list's short words ("Incr/Prom"); `full` for a dialog ("Increment & Promotion"). */
export function ChangeBadge({ type, full }: { type: ChangeType; full?: boolean }) {
  return <Badge tone={isUp(type) ? "success" : "warning"}>{full ? CHANGE_WORD[type] : CHANGE_CHIP[type]}</Badge>;
}

export type RowAction<A extends string> = { id: A; label: string; held?: string | null; danger?: boolean };

/** A row's ⋮: one DS Menu; an action that can't be taken now is greyed with why it waits. */
export function RowMenu<A extends string>({ label, items, onAction }: { label: string; items: readonly RowAction<A>[]; onAction: (a: A) => void }) {
  const menu: MenuItem[] = items.map((m) => ({
    id: m.id,
    label: m.label,
    hint: m.held ?? undefined,
    disabled: !!m.held,
    danger: m.danger,
    divider: m.danger,
    onSelect: () => onAction(m.id),
  }));
  return (
    <Menu
      label={label}
      align="end"
      items={menu}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={label}
          className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

/** The Payroll record, today, and a toast with Undo: what every Payroll page starts from. `change` writes
 *  a change and says it in a toast whose Undo puts the record back. */
export function usePayrollPage() {
  const payroll = usePayroll();
  const today = useToday();
  const toast = usePostToast();
  const change = React.useCallback(
    (next: (s: PayrollStore) => PayrollStore, words: string, undo?: () => void): boolean => {
      const before = payroll.store;
      if (!before || !payroll.update(next)) return false;
      toast(words, () => {
        payroll.restore(before);
        undo?.();
      });
      return true;
    },
    [payroll, toast],
  );
  return { store: payroll.store, update: payroll.update, restore: payroll.restore, today, toast, change };
}
