"use client";

// Users › Orders' shared parts (Figma 1248:21445), drawn with the panel's own pieces, for the list and
// an order's page alike:
// - StatusBadge / StatusCell: In progress (amber, as the Figma), Completed (green), Disputed (blue, a
//   delivered order with an open dispute), On hold (red), Closed (grey), with the day that matters
//   under an order on hold or closed, or the case number under a disputed one.
// - OrderMenu: the Contributors table's ⋮ trigger with the DS Menu — View details, Flag or report order
//   (an order being made), Resume order (an order on hold), as the Figma's menu.
// - FlagOrderDialog: the Figma's two steps, as User Management's Remove dialog has them: the reasons as
//   the Messages report dialog's tick rows (Other opens a DS Textarea), then what happens, with the 30
//   days in a DS Banner. Back / Cancel on the left of the danger button.
// - useOrderActions: flag and resume with the toast and its Undo, one way for both pages.

import * as React from "react";
import { Flag01Icon, HelpCircleIcon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, IntentBadge, Menu, ModalFrame, Textarea, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { usePostToast } from "@/components/innovations/toast";
import { addDays, type DayKey } from "@/lib/blog/date-range";
import {
  FLAG_REASONS,
  HOLD_DAYS,
  OTHER_REASON_MAX,
  STATUS_WORD,
  actionsOf,
  dayWords,
  flagFor,
  reasonsWords,
  resumeFor,
  statusNoteOf,
  type AdminOrder,
  type FlagReason,
  type OrderAction,
  type OrderChange,
} from "@/lib/admin/orders";
import { cn } from "@/lib/utils";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

// ── Status ───────────────────────────────────────────────────────────────────

const TONE: Record<AdminOrder["status"], BadgeTone> = { in_progress: "warning", completed: "success", disputed: "info", held: "error", closed: "neutral" };

export function StatusBadge({ o }: { o: AdminOrder }) {
  return <Badge tone={TONE[o.status]}>{STATUS_WORD[o.status]}</Badge>;
}

/** The status and, under it, the day an order on hold closes (or closed). */
export function StatusCell({ o }: { o: AdminOrder }) {
  const note = statusNoteOf(o);
  return (
    <span className="inline-flex flex-col items-end gap-2 [@container(min-width:720px)]:items-start">
      <StatusBadge o={o} />
      {note && <span className="max-w-[160px] text-sm leading-sm text-text-secondary">{note}</span>}
    </span>
  );
}

// ── The ⋮ menu ───────────────────────────────────────────────────────────────

export const ACTION_WORD: Record<OrderAction, string> = { details: "View details", flag: "Flag or report order", resume: "Resume order" };

export function OrderMenu({ o, onAction, skip }: { o: AdminOrder; onAction: (a: OrderAction) => void; skip?: OrderAction }) {
  const items: MenuItem[] = actionsOf(o)
    .filter((a) => a !== skip)
    .map((a) => ({ id: a, label: ACTION_WORD[a], danger: a === "flag", onSelect: () => onAction(a) }));
  return (
    <Menu
      label={`Manage ${o.id}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${o.id}, ${o.product.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Flag or report order (the Figma's two steps) ─────────────────────────────

function Foot({ children }: { children: React.ReactNode }) {
  return <div className="ml-auto flex flex-wrap items-center justify-end gap-6">{children}</div>;
}

export function FlagOrderDialog({
  o,
  today,
  onFlag,
  onClose,
}: {
  o: AdminOrder;
  today: DayKey;
  onFlag: (reasons: FlagReason[], other: string) => boolean;
  onClose: () => void;
}) {
  const [step, setStep] = React.useState<"why" | "sure">("why");
  const [reasons, setReasons] = React.useState<FlagReason[]>([]);
  const [other, setOther] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const otherOn = reasons.includes("other");
  const problem = !reasons.length ? "Pick at least one reason." : otherOn && !other.trim() ? "Write the reason for Other." : null;
  const closes = dayWords(addDays(today, HOLD_DAYS));
  const tick = (r: FlagReason, on: boolean) => setReasons((rs) => (on ? [...rs, r] : rs.filter((x) => x !== r)));
  const named = `${o.product.name} (${o.id})`;

  if (step === "why") {
    return (
      <ModalFrame
        open
        onClose={onClose}
        title="Flag or report order"
        description={`Why are you reporting ${named}? Pick every reason that fits.`}
        icon={<IntentBadge tone="danger" icon={HelpCircleIcon} />}
        size="sm"
        sheet
        footer={
          <Foot>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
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
                if (!problem) setStep("sure");
              }}
            >
              Flag order
            </Button>
          </Foot>
        }
      >
        <div className="flex flex-col gap-6">
          <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
            <legend className="sr-only">Reasons for reporting the order</legend>
            {FLAG_REASONS.map(([key, word]) => (
              <CheckRow key={key} checked={reasons.includes(key)} onChange={(on) => tick(key, on)} label={word} />
            ))}
          </fieldset>
          {otherOn && (
            <Textarea
              aria-label="The reason, in your words"
              placeholder="Write the reason"
              value={other}
              onValueChange={setOther}
              maxLength={OTHER_REASON_MAX}
              rows={3}
              invalid={tried && !other.trim()}
              autoFocus
            />
          )}
          {tried && problem && (
            <span id={`${id}-problem`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {problem}
            </span>
          )}
        </div>
      </ModalFrame>
    );
  }

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Flag or report order"
      role="alertdialog"
      icon={<IntentBadge tone="danger" icon={Flag01Icon} />}
      size="sm"
      sheet
      bodyContinuesHeader
      footer={
        <Foot>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setStep("why")}>
            Back
          </Button>
          <Button
            type="button"
            hierarchy="danger"
            size="md"
            className={TAP}
            onClick={() => {
              if (!onFlag(reasons, other)) setFailed(true);
            }}
          >
            Yes, put it on hold
          </Button>
        </Foot>
      }
    >
      <div className="flex flex-col gap-8 pr-4">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the order wasn&rsquo;t flagged.</Banner>}
        <p className="m-0 text-md leading-md text-text-secondary">
          {named} goes on hold with all of its progress, contributors and settings. {o.provider.name} stops work on it.
        </p>
        <Banner tone="error" title={`Flagged for: ${reasonsWords(reasons, other).join(", ")}`}>
          It is on hold from today. If nothing is done in {HOLD_DAYS} days, it is closed for good on {closes}. Until then you can resume it from Orders or its page.
        </Banner>
      </div>
    </ModalFrame>
  );
}

// ── Flag and resume, said in the toast with Undo ─────────────────────────────

type Dialog = { kind: "flag" | "resume"; id: string };

/** One way to flag and resume for the list and an order's page: the dialogs, the write, the toast and
 *  its Undo (the order's change as it was). `onDetails` opens an order (the list's View details). */
export function useOrderActions({
  rows,
  today,
  changes,
  setChange,
  onDetails,
}: {
  rows: readonly AdminOrder[];
  today: DayKey | null;
  changes: Readonly<Record<string, OrderChange>> | null;
  setChange: (id: string, change: OrderChange | null) => boolean;
  onDetails?: (o: AdminOrder) => void;
}) {
  const toast = usePostToast();
  const [dialog, setDialog] = React.useState<Dialog | null>(null);

  const act = (o: AdminOrder, a: OrderAction) => {
    if (a === "details") onDetails?.(o);
    else setDialog({ kind: a, id: o.id });
  };

  const apply = (o: AdminOrder, next: OrderChange, words: string) => {
    const before = changes?.[o.id] ?? null;
    if (!setChange(o.id, next)) {
      toast("This browser's storage is full, so the change wasn't saved.");
      return false;
    }
    setDialog(null);
    toast(words, () => setChange(o.id, before));
    return true;
  };

  const target = dialog ? rows.find((o) => o.id === dialog.id) ?? null : null;
  let dialogs: React.ReactNode = null;
  if (target && today && dialog?.kind === "flag") {
    dialogs = (
      <FlagOrderDialog
        o={target}
        today={today}
        onClose={() => setDialog(null)}
        onFlag={(reasons, other) => {
          const change = flagFor(target, reasons, other, today);
          if (!change) return true;
          return apply(target, change, `${target.id} is on hold. It is closed for good on ${dayWords(addDays(today, HOLD_DAYS))} unless you resume it.`);
        }}
      />
    );
  } else if (target && today && dialog?.kind === "resume") {
    const change = resumeFor(target, today);
    // An order on hold already counts the days it has been held in when it arrives.
    const due = dayWords(target.dueOn);
    const held = change ? change.pausedDays - target.pausedDays : 0;
    dialogs = (
      <ConfirmDialog
        open
        title="Resume order"
        confirmLabel="Resume order"
        tone="primary"
        onConfirm={() => (change ? apply(target, change, `${target.id} is going again. It arrives by ${due}.`) : setDialog(null))}
        onCancel={() => setDialog(null)}
      >
        {`Resume ${target.product.name} (${target.id})? ${target.provider.name} goes on with it${
          held > 0 ? `. It was on hold ${held === 1 ? "1 day" : `${held} days`}, so it now arrives by ${due}.` : `, and it arrives by ${due}.`
        }`}
      </ConfirmDialog>
    );
  }
  return { act, dialogs };
}
