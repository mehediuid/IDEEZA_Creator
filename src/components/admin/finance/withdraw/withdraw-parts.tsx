"use client";

// Finance › Withdraw Request's shared parts: the status badge, the row's ⋮ menu, the status moves and
// their dialogs, kept in one place so the list and Payment Details move a withdrawal the same way.
// - The Figma's "Change Status ›" (a submenu the DS Menu doesn't have) is its moves as rows under a
//   hairline: Mark as In Progress, Mark as Complete, Cancel withdrawal; a move that isn't open stays
//   greyed with why (a sent or cancelled withdrawal can't change).
// - In Progress happens at once; Complete asks first (once sent it can't change); Cancel asks why, and
//   says the money goes back to the creator's balance. Each is said in a toast with Undo.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckmarkCircle02Icon, MoreVerticalIcon, MoneySend01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, IntentBadge, Menu, ModalFrame, Textarea, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { RadioRow } from "@/components/messages/choice";
import { usePostToast } from "@/components/innovations/toast";
import { personOf } from "@/lib/admin/income";
import {
  CANCEL_OTHER_MAX,
  CANCEL_REASONS,
  CANCEL_REASON_WORD,
  WITHDRAW_STATUS_WORD,
  cancelProblemOf,
  maskedAddress,
  moveHeldOf,
  networkWords,
  paidInWords,
  shownOf,
  usdWords,
  withMove,
  withdrawalById,
  type CancelReason,
  type ShownWithdraw,
  type WithdrawStatus,
  type WithdrawStore,
} from "@/lib/admin/withdrawals";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { useWithdrawals } from "../journal/use-journal";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

/** The Figma's colours: Requested yellow, In Progress violet, Complete green; Cancelled grey. */
const TONE: Record<WithdrawStatus, BadgeTone> = { requested: "warning", "in-progress": "brand", complete: "success", cancelled: "neutral" };

export function WithdrawStatusBadge({ status }: { status: WithdrawStatus }) {
  return <Badge tone={TONE[status]}>{WITHDRAW_STATUS_WORD[status]}</Badge>;
}

/** A move's button and menu words. */
export const MOVE_WORD: Record<Exclude<WithdrawStatus, "requested">, string> = {
  "in-progress": "Mark as In Progress",
  complete: "Mark as Complete",
  cancelled: "Cancel withdrawal",
};
export const MOVES: readonly Exclude<WithdrawStatus, "requested">[] = ["in-progress", "complete", "cancelled"];

/** The row's ⋮: Payment Details, then the moves (the Figma's Change Status). */
export function WithdrawMenu({ w, onDetails, onMove }: { w: ShownWithdraw; onDetails: () => void; onMove: (to: WithdrawStatus) => void }) {
  const name = personOf(w.person).name;
  const items: MenuItem[] = [
    { id: "details", label: "Payment Details", onSelect: onDetails },
    ...MOVES.map((to, i) => {
      const held = moveHeldOf(w, to);
      return {
        id: to,
        label: MOVE_WORD[to],
        divider: i === 0,
        danger: to === "cancelled" && !held,
        disabled: !!held,
        hint: held ?? undefined,
        onSelect: () => onMove(to),
      } satisfies MenuItem;
    }),
  ];
  return (
    <Menu
      label={`Actions for ${w.id}, ${name}`}
      align="end"
      items={items}
      trigger={(props) => (
        // Income Sources' ⋮ (income-parts TxMenu): above the row's stretched link.
        <button
          {...props}
          type="button"
          aria-label={`Actions for ${w.id}, ${name}`}
          className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── The moves ────────────────────────────────────────────────────────────────

type Open = { to: "complete" | "cancelled"; id: string } | null;

/** Move a withdrawal, one way for the list and the details: In Progress at once, Complete and Cancel after
 *  their dialog; each said in a toast with Undo (the record put back as it was). */
export function useWithdrawMoves(today: DayKey | null) {
  const toast = usePostToast();
  const { store, update, restore } = useWithdrawals();
  const [open, setOpen] = React.useState<Open>(null);

  const shown = React.useCallback(
    (id: string): ShownWithdraw | null => {
      if (!store || !today) return null;
      const w = withdrawalById(id, today);
      return w ? shownOf(w, store) : null;
    },
    [store, today],
  );

  const apply = React.useCallback(
    (w: ShownWithdraw, to: WithdrawStatus, reason?: CancelReason, other?: string): boolean => {
      if (!store) return false;
      const before: WithdrawStore = store;
      if (!update((s) => withMove(s, w, to, Date.now(), reason, other))) {
        toast("This browser's storage is full, so the change wasn't kept.");
        return false;
      }
      const name = personOf(w.person).name;
      const words =
        to === "in-progress"
          ? `${w.id} is In Progress.`
          : to === "complete"
            ? `${w.id} is Complete: ${usdWords(w.cents)} sent to ${name}.`
            : `${w.id} is cancelled: ${usdWords(w.cents)} goes back to ${name}'s balance.`;
      toast(words, () => {
        restore(before);
      });
      return true;
    },
    [store, update, restore, toast],
  );

  const move = React.useCallback(
    (w: ShownWithdraw, to: WithdrawStatus) => {
      if (moveHeldOf(w, to)) return;
      if (to === "in-progress") apply(w, to);
      else if (to === "complete" || to === "cancelled") setOpen({ to, id: w.id });
    },
    [apply],
  );

  const target = open ? shown(open.id) : null;
  const close = () => setOpen(null);
  const dialogs = (
    <>
      <ConfirmDialog
        open={open?.to === "complete" && !!target}
        title="Mark it as Complete?"
        confirmLabel="Mark as Complete"
        tone="primary"
        icon={CheckmarkCircle02Icon}
        onConfirm={() => {
          if (target && apply(target, "complete")) close();
        }}
        onCancel={close}
      >
        {target ? completeWordsOf(target) : ""}
      </ConfirmDialog>
      {open?.to === "cancelled" && target && (
        <CancelDialog
          w={target}
          onCancel={(reason, other) => {
            if (apply(target, "cancelled", reason, other)) close();
            return true;
          }}
          onClose={close}
        />
      )}
    </>
  );

  return { move, dialogs, covered: !!open, shown };
}

/** What Mark as Complete says before it's done. */
function completeWordsOf(w: ShownWithdraw): string {
  const p = personOf(w.person);
  return `Do this once ${paidInWords(w)} has reached ${p.name}'s ${w.wallet.label.toLowerCase()} (${maskedAddress(w.wallet.address)}) on ${networkWords(w.network)}. ${p.name} sees the withdrawal as Complete, and it can't change after.`;
}

/** Cancel withdrawal: why (one of IDEEZA's reasons, or Other in words); the money goes back to the creator. */
function CancelDialog({ w, onCancel, onClose }: { w: ShownWithdraw; onCancel: (reason: CancelReason, other: string) => boolean; onClose: () => void }) {
  const [reason, setReason] = React.useState<CancelReason | null>(null);
  const [other, setOther] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const id = React.useId();
  const problem = cancelProblemOf(reason, other);
  const name = personOf(w.person).name;
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Cancel this withdrawal?"
      description={`${usdWords(w.cents)} goes back to ${name}'s balance, to withdraw again. ${name} is told the reason you pick.`}
      icon={<IntentBadge tone="danger" icon={MoneySend01Icon} />}
      size="sm"
      sheet
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Keep it
            </Button>
            <Button
              type="button"
              hierarchy="danger"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!problem || undefined}
              aria-describedby={problem && tried ? `${id}-problem` : undefined}
              onClick={() => {
                setTried(true);
                if (problem || !reason) return;
                onCancel(reason, other);
              }}
            >
              Cancel withdrawal
            </Button>
          </div>
          {tried && problem && (
            <span id={`${id}-problem`} role="alert" className="text-right text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {problem}
            </span>
          )}
        </div>
      }
    >
      <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
        <legend className="mb-3 text-md font-medium leading-md text-text-primary">Why is it cancelled?</legend>
        {CANCEL_REASONS.map((r) => (
          <RadioRow key={r} name={`${id}-reason`} checked={reason === r} onChange={() => setReason(r)} label={CANCEL_REASON_WORD[r]} />
        ))}
        {reason === "other" && (
          <div className="mt-3">
            <Textarea
              aria-label="Why it's cancelled, in your words"
              placeholder="Say why it's cancelled"
              value={other}
              onValueChange={setOther}
              maxLength={CANCEL_OTHER_MAX}
              rows={3}
              invalid={tried && !other.trim()}
              autoFocus
            />
          </div>
        )}
      </fieldset>
    </ModalFrame>
  );
}

// ── The open withdrawal in the address ───────────────────────────────────────

/** ?request=<Transaction ID> opens Payment Details (Back closes it); closing goes back when this page
 *  opened it, else drops it in place. Found by its id, so a link to one outside the period opens too. */
export function useRequestInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("request");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (requestId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (requestId) sp.set("request", requestId);
      else sp.delete("request");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (requestId: string) => router.push(hrefWith(requestId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}
