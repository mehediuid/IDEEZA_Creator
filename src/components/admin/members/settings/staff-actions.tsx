"use client";

// Tracking Individual Member's row actions on a staff member, the same moves as the Members list's (the
// lead's shared rules in lib/admin/staff-members.ts):
// - Activate Employee / Deactivate Employee: withActivated / withDeactivated (from today). Activate brings
//   back only someone the admin deactivated; it's greyed with why for an active member or one who left.
// - Delete Employee: they leave IDEEZA today — withDeleted on the Members record AND Payroll's
//   left[id] = today, so Payroll pays them up to today. Undo puts both back as they were.
// Each asks first (DS ConfirmDialog, "Delete <name>?") and says itself in a toast with Undo.

import * as React from "react";
import { Delete02Icon, UserBlock01Icon, UserCheck01Icon } from "@hugeicons/core-free-icons";
import { ConfirmDialog } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { dayWords } from "@/lib/admin/payroll-actions";
import { withActivated, withDeactivated, withDeleted, type MembersStore } from "@/lib/admin/staff-members";
import type { StaffMember } from "@/lib/admin/staff";
import type { DayKey } from "@/lib/blog/date-range";
import { staffStatusOf, useMembersStore, usePayroll } from "../use-members";

type Ask = { kind: "activate" | "deactivate" | "delete"; member: StaffMember } | null;

export function useStaffActions(today: DayKey | null, { onDeleted }: { onDeleted?: (id: string) => void } = {}) {
  const toast = usePostToast();
  const members = useMembersStore();
  const payroll = usePayroll();
  const [ask, setAsk] = React.useState<Ask>(null);

  const statusOf = React.useCallback((m: StaffMember) => (today ? staffStatusOf(members.store, m, today) : "active"), [members.store, today]);
  const isDeleted = React.useCallback((id: string) => !!members.store?.deleted[id], [members.store]);

  const activateHeld = React.useCallback(
    (m: StaffMember): string | null => {
      if (today && m.left && m.left < today) return `Left IDEEZA on ${dayWords(m.left)}.`;
      if (statusOf(m) === "active") return "Already active.";
      return null;
    },
    [statusOf, today],
  );
  const deactivateHeld = React.useCallback((m: StaffMember): string | null => (statusOf(m) === "inactive" ? "Already In Active." : null), [statusOf]);

  const changeMembers = (fn: (s: MembersStore) => MembersStore, words: string, extraUndo?: () => void): boolean => {
    if (!members.store) return false;
    const before = members.store;
    if (!members.update(fn)) {
      toast("This browser's storage is full, so the change wasn't kept.");
      return false;
    }
    toast(words, () => {
      members.restore(before);
      extraUndo?.();
    });
    return true;
  };

  const confirm = () => {
    if (!ask || !today) return;
    const m = ask.member;
    let ok = false;
    if (ask.kind === "activate") ok = changeMembers((s) => withActivated(s, m.id, today), `${m.name} is Active again.`);
    else if (ask.kind === "deactivate") ok = changeMembers((s) => withDeactivated(s, m.id, today), `${m.name} is In Active from today.`);
    else {
      // They leave IDEEZA today: off the Members list, and Payroll pays them up to today.
      const hadLeft = payroll.store?.left[m.id] ?? null;
      if (!payroll.update((s) => ({ ...s, left: { ...s.left, [m.id]: today } }))) {
        toast("This browser's storage is full, so the change wasn't kept.");
        return;
      }
      const putBack = () =>
        payroll.update((s) => {
          const rest = Object.fromEntries(Object.entries(s.left).filter(([k]) => k !== m.id));
          return { ...s, left: hadLeft ? { ...rest, [m.id]: hadLeft } : rest };
        });
      ok = changeMembers(
        (s) => withDeleted(s, m.id, today),
        `${m.name} is deleted: they leave IDEEZA today and Payroll pays them up to ${dayWords(today)}.`,
        putBack,
      );
      if (ok) onDeleted?.(m.id);
      else putBack();
    }
    if (ok) setAsk(null);
  };

  const close = () => setAsk(null);
  const name = ask?.member.name ?? "";
  const dialogs = (
    <>
      <ConfirmDialog
        open={ask?.kind === "deactivate"}
        title={`Deactivate ${name}?`}
        confirmLabel="Deactivate"
        tone="danger"
        icon={UserBlock01Icon}
        onConfirm={confirm}
        onCancel={close}
      >
        {`${name} shows as In Active on the Members list from today, until you activate them again.`}
      </ConfirmDialog>
      <ConfirmDialog
        open={ask?.kind === "activate"}
        title={`Activate ${name}?`}
        confirmLabel="Activate"
        tone="primary"
        icon={UserCheck01Icon}
        onConfirm={confirm}
        onCancel={close}
      >
        {`${name} shows as Active again.`}
      </ConfirmDialog>
      <ConfirmDialog
        open={ask?.kind === "delete"}
        title={`Delete ${name}?`}
        confirmLabel="Yes, Delete"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={confirm}
        onCancel={close}
      >
        {`${name} leaves IDEEZA today: they come off the Members list, and Finance › Payroll pays them up to today.`}
      </ConfirmDialog>
    </>
  );

  return {
    loaded: !!members.store,
    statusOf,
    isDeleted,
    activateHeld,
    deactivateHeld,
    askActivate: (m: StaffMember) => !activateHeld(m) && setAsk({ kind: "activate", member: m }),
    askDeactivate: (m: StaffMember) => !deactivateHeld(m) && setAsk({ kind: "deactivate", member: m }),
    askDelete: (m: StaffMember) => setAsk({ kind: "delete", member: m }),
    dialogs,
  };
}
