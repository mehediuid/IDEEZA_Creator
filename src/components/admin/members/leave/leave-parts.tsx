"use client";

// Members Manage › Leave Request's shared parts, so the list and Leave Request Details act on a request the
// same way:
// - LeaveStatusBadge: the Figma's chips as DS Badges (Pending yellow → warning, Approved green → success,
//   Rejected red → error).
// - LeaveDateCell: one day, or the first day with "…" and the whole range in the DS Tooltip on hover or
//   focus (the Figma's "Date tooltip" frame); a screen reader hears the whole range.
// - useLeaveActions: Approve at once (the Figma draws no confirm for it), Reject and Delete after their
//   confirm ("Reject Leave Request?" / "Delete Leave Request?"), each said in a toast with Undo (the record
//   put back as it was). A decision that can't be taken now (decisionHoldOf) never runs.
// - leaveMenuOf: the row's ⋮ by status, as the Figma's two menu frames (Pending: Approve · Reject · View
//   Details · Delete; Approved: Reject · View Details · Delete) and, not drawn there, Rejected: Approve ·
//   View Details · Delete. An action held by decisionHoldOf stays greyed with why.

import * as React from "react";
import { Delete02Icon, HelpCircleIcon } from "@hugeicons/core-free-icons";
import { Badge, ConfirmDialog, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { dayWords } from "@/lib/admin/payroll-actions";
import { LEAVE_STATUS_WORD, decided, decisionHoldOf, withoutRequest, type LeaveRequest, type LeaveStatus, type LeaveStore } from "@/lib/admin/staff-leave";
import { LEAVE_KIND_WORD } from "@/lib/admin/work-day";
import type { DayKey } from "@/lib/blog/date-range";
import type { LeaveRow } from "@/lib/admin/members-leave-settings";
import { useLeaveStore } from "../use-members";

const TONE: Record<LeaveStatus, BadgeTone> = { pending: "warning", approved: "success", rejected: "error" };

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  return <Badge tone={TONE[status]}>{LEAVE_STATUS_WORD[status]}</Badge>;
}

/** "8-Sep-2025 to 12-Sep-2025" (the Figma's tooltip, its missing space put back). */
export const rangeWords = (r: Pick<LeaveRequest, "from" | "to">) => (r.from === r.to ? dayWords(r.from) : `${dayWords(r.from)} to ${dayWords(r.to)}`);

export function LeaveDateCell({ r }: { r: LeaveRequest }) {
  const full = rangeWords(r);
  const { setAnchor, show, hide, node } = useHoverTip(full);
  if (r.from === r.to) return <span className="whitespace-nowrap tabular-nums">{full}</span>;
  return (
    // Above the row's stretched link (freelance DataTable), so the pointer and the keyboard reach it.
    <span
      ref={setAnchor}
      tabIndex={0}
      onPointerEnter={show}
      onPointerLeave={() => hide()}
      onFocus={show}
      onBlur={() => hide(true)}
      className="relative z-sticky inline-flex whitespace-nowrap rounded-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      <span aria-hidden>{`${dayWords(r.from)}…`}</span>
      <span className="sr-only">{full}</span>
      {node}
    </span>
  );
}

/** Whose leave, in a toast: "Nayeem Majumder's Sick Leave (8-Sep-2025 to 12-Sep-2025)". */
const requestWords = (x: LeaveRow) => `${x.member?.name ?? x.r.member}'s ${LEAVE_KIND_WORD[x.r.kind]} (${rangeWords(x.r)})`;

type Ask = { kind: "reject" | "delete"; row: LeaveRow } | null;

export function useLeaveActions(today: DayKey | null, { onDeleted }: { onDeleted?: (id: string) => void } = {}) {
  const toast = usePostToast();
  const { store, update, restore } = useLeaveStore();
  const [ask, setAsk] = React.useState<Ask>(null);

  const holdOf = React.useCallback(
    (row: LeaveRow, action: "approve" | "reject"): string | null => (store && today ? decisionHoldOf(store, row.r, action, today) : "Loading…"),
    [store, today],
  );

  const change = React.useCallback(
    (fn: (s: LeaveStore) => LeaveStore, words: string): boolean => {
      if (!store) return false;
      const before = store;
      if (!update(fn)) {
        toast("This browser's storage is full, so the change wasn't kept.");
        return false;
      }
      toast(words, () => {
        restore(before);
      });
      return true;
    },
    [store, update, restore, toast],
  );

  const approve = React.useCallback(
    (row: LeaveRow) => {
      if (holdOf(row, "approve")) return;
      change((s) => decided(s, row.r.id, "approved", Date.now()), `${requestWords(row)} is approved.`);
    },
    [holdOf, change],
  );
  const askReject = React.useCallback((row: LeaveRow) => !holdOf(row, "reject") && setAsk({ kind: "reject", row }), [holdOf]);
  const askDelete = React.useCallback((row: LeaveRow) => setAsk({ kind: "delete", row }), []);

  const close = () => setAsk(null);
  const dialogs = (
    <>
      <ConfirmDialog
        open={ask?.kind === "reject"}
        title="Reject Leave Request?"
        confirmLabel="Yes, Reject"
        tone="danger"
        icon={HelpCircleIcon}
        onConfirm={() => {
          if (ask?.kind === "reject" && change((s) => decided(s, ask.row.r.id, "rejected", Date.now()), `${requestWords(ask.row)} is rejected.`)) close();
        }}
        onCancel={close}
      >
        {ask?.kind === "reject" ? `Are you sure you want to reject ${requestWords(ask.row)}?` : ""}
      </ConfirmDialog>
      <ConfirmDialog
        open={ask?.kind === "delete"}
        title="Delete Leave Request?"
        confirmLabel="Yes, Delete"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={() => {
          if (ask?.kind !== "delete") return;
          const id = ask.row.r.id;
          if (change((s) => withoutRequest(s, id), `${requestWords(ask.row)} is deleted.`)) {
            close();
            onDeleted?.(id);
          }
        }}
        onCancel={close}
      >
        {ask?.kind === "delete" ? `Are you sure you want to delete ${requestWords(ask.row)}? It comes off this list.` : ""}
      </ConfirmDialog>
    </>
  );

  return { approve, askReject, askDelete, holdOf, dialogs, covered: ask !== null };
}

/** The row's ⋮ by status (the Figma's order). */
export function leaveMenuOf(
  row: LeaveRow,
  holdOf: (row: LeaveRow, action: "approve" | "reject") => string | null,
  on: { approve: () => void; reject: () => void; details: () => void; remove: () => void },
): MenuItem[] {
  const approveHeld = holdOf(row, "approve");
  const rejectHeld = holdOf(row, "reject");
  const approve: MenuItem = { id: "approve", label: "Approve", disabled: !!approveHeld, hint: approveHeld ?? undefined, onSelect: on.approve };
  const reject: MenuItem = { id: "reject", label: "Reject", disabled: !!rejectHeld, hint: rejectHeld ?? undefined, onSelect: on.reject };
  const rest: MenuItem[] = [
    { id: "details", label: "View Details", onSelect: on.details },
    { id: "delete", label: "Delete", danger: true, onSelect: on.remove },
  ];
  if (row.status === "pending") return [approve, reject, ...rest];
  if (row.status === "approved") return [reject, ...rest];
  return [approve, ...rest];
}
