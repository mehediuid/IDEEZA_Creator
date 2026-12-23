"use client";

// Users › Projects & Products' shared parts (Figma 5152:947826), drawn with the panel's own pieces, for the
// list, a project's page and a product's page alike:
// - StatusBadge / StatusCell: Active (green), Restricted (red, as the Figma), Removed (grey), with the
//   day it is (or was) removed under a restricted or removed one.
// - MintMark: the Figma's mark after a project's name — Minted (tick), Lazy minted (clock), Not minted —
//   with the DS Tooltip on hover (the blog list's hover tip) and its words for a screen reader.
// - ProjectMenu: the Contributors table's ⋮ trigger with the DS Menu — View details and Restrict, as the
//   Figma's menu (Lift restriction on a restricted one).
// - RestrictDialog: the Figma's two steps, as Orders' Flag dialog has them: the reasons as the Messages
//   report dialog's tick rows (Other opens a DS Textarea), then what happens, with the week in a DS
//   Banner. Back / Cancel on the left of the danger button.
// - useRestrictActions: restrict and lift with the toast and its Undo, one way for every page.

import * as React from "react";
import { CancelCircleIcon, CheckmarkCircle02Icon, Clock01Icon, HelpCircleIcon, LockIcon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, IntentBadge, Menu, ModalFrame, Textarea, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { usePostToast } from "@/components/innovations/toast";
import { addDays, type DayKey } from "@/lib/blog/date-range";
import {
  MINT_LINE,
  MINT_WORD,
  OTHER_REASON_MAX,
  RESTRICT_DAYS,
  RESTRICT_REASONS,
  STATUS_WORD,
  actionsOf,
  dayWords,
  reasonsWords,
  restrictFor,
  statusNoteOf,
  type MintState,
  type ProjectAction,
  type ProjectStatus,
  type RestrictReason,
  type Restriction,
} from "@/lib/admin/projects";
import { cn } from "@/lib/utils";
import type { Kept } from "./use-admin-projects";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

// ── Status ───────────────────────────────────────────────────────────────────

const TONE: Record<ProjectStatus, BadgeTone> = { active: "success", restricted: "error", removed: "neutral" };

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_WORD[status]}</Badge>;
}

/** The status and, under it, the day a restricted one is removed (or a removed one was). */
export function StatusCell({ status, until }: { status: ProjectStatus; until: DayKey | null }) {
  const note = statusNoteOf(status, until);
  return (
    <span className="inline-flex flex-col items-end gap-2 [@container(min-width:720px)]:items-start">
      <StatusBadge status={status} />
      {note && <span className="min-w-[112px] max-w-[136px] text-sm leading-sm text-text-secondary">{note}</span>}
    </span>
  );
}

// ── Mint status ──────────────────────────────────────────────────────────────

const MINT_ICON = { minted: CheckmarkCircle02Icon, lazy: Clock01Icon, none: CancelCircleIcon } as const;
const MINT_INK: Record<MintState, string> = {
  minted: "text-[color:var(--color-icon-success)]",
  lazy: "text-[color:var(--color-icon-warning)]",
  none: "text-[color:var(--color-icon-secondary)]",
};

/** The Figma's mark after a project's name, its words in the DS Tooltip on hover. */
export function MintMark({ mint }: { mint: MintState }) {
  const { setAnchor, show, hide, node } = useHoverTip(MINT_WORD[mint]);
  return (
    // Above the row's stretched link (freelance DataTable), so the pointer reaches it; a click still
    // goes on to the link it sits in.
    <span ref={setAnchor} onPointerEnter={show} onPointerLeave={() => hide()} className={cn("relative z-sticky inline-flex shrink-0", MINT_INK[mint])}>
      <Icon icon={MINT_ICON[mint]} size={16} aria-hidden />
      <span className="sr-only">{`, ${MINT_WORD[mint]}`}</span>
      {node}
    </span>
  );
}

/** "Lazy minted" in words, with its mark and what it means (a project's page). */
export function MintWords({ mint }: { mint: MintState }) {
  return (
    <span className="inline-flex min-w-0 items-start gap-3">
      <span className={cn("mt-1 inline-flex shrink-0", MINT_INK[mint])}>
        <Icon icon={MINT_ICON[mint]} size={16} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-md font-medium leading-md text-text-primary">{MINT_WORD[mint]}</span>
        <span className="text-sm leading-sm text-text-secondary">{MINT_LINE[mint]}</span>
      </span>
    </span>
  );
}

// ── The ⋮ menu ───────────────────────────────────────────────────────────────

export const ACTION_WORD: Record<ProjectAction, string> = { details: "View details", restrict: "Restrict", lift: "Lift restriction" };

export function ProjectMenu({
  name,
  status,
  onAction,
  skip,
}: {
  name: string;
  status: ProjectStatus;
  onAction: (a: ProjectAction) => void;
  skip?: ProjectAction;
}) {
  const items: MenuItem[] = actionsOf(status)
    .filter((a) => a !== skip)
    .map((a) => ({ id: a, label: ACTION_WORD[a], danger: a === "restrict", onSelect: () => onAction(a) }));
  if (!items.length) return null;
  return (
    <Menu
      label={`Manage ${name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Restrict (the Figma's two steps) ─────────────────────────────────────────

/** What is restricted: a project (key = its id) or a product (key = "<project>/<product>"). */
export type RestrictTarget = { key: string; kind: "project" | "product"; name: string; creator: string; status: ProjectStatus; until: DayKey | null };

const KIND_WORD = { project: "project", product: "product" } as const;

function Foot({ children }: { children: React.ReactNode }) {
  return <div className="ml-auto flex flex-wrap items-center justify-end gap-6">{children}</div>;
}

export function RestrictDialog({
  target,
  today,
  onRestrict,
  onClose,
}: {
  target: RestrictTarget;
  today: DayKey;
  onRestrict: (reasons: RestrictReason[], other: string) => boolean;
  onClose: () => void;
}) {
  const [step, setStep] = React.useState<"why" | "sure">("why");
  const [reasons, setReasons] = React.useState<RestrictReason[]>([]);
  const [other, setOther] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const otherOn = reasons.includes("other");
  const problem = !reasons.length ? "Pick at least one reason." : otherOn && !other.trim() ? "Write the reason for Other." : null;
  const removed = dayWords(addDays(today, RESTRICT_DAYS));
  const tick = (r: RestrictReason, on: boolean) => setReasons((rs) => (on ? [...rs, r] : rs.filter((x) => x !== r)));
  const kind = KIND_WORD[target.kind];
  const title = `Restrict ${kind}`;

  if (step === "why") {
    return (
      <ModalFrame
        open
        onClose={onClose}
        title={title}
        description={`Why are you restricting ${target.name}? Pick every reason that fits.`}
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
              {title}
            </Button>
          </Foot>
        }
      >
        <div className="flex flex-col gap-6">
          <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
            <legend className="sr-only">{`Reasons for restricting the ${kind}`}</legend>
            {RESTRICT_REASONS.map(([key, word]) => (
              <CheckRow key={key} checked={reasons.includes(key)} onChange={(on) => tick(key, on)} label={key === "scam" && target.kind === "product" ? "Fraudulent or scam product" : word} />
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
      title={title}
      role="alertdialog"
      icon={<IntentBadge tone="danger" icon={LockIcon} />}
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
              if (!onRestrict(reasons, other)) setFailed(true);
            }}
          >
            {`Yes, restrict ${kind}`}
          </Button>
        </Foot>
      }
    >
      <div className="flex flex-col gap-8 pr-4">
        {failed && <Banner tone="error">{`This browser’s storage is full, so the ${kind} wasn’t restricted.`}</Banner>}
        <p className="m-0 text-md leading-md text-text-secondary">
          {`${target.name} is locked with all of its progress, contributors and settings. Nobody can open it on IDEEZA while it is restricted.`}
        </p>
        <Banner tone="error" title={`Restricted for: ${reasonsWords(reasons, other).join(", ")}`}>
          {`It is locked from today for a week. If ${target.creator} doesn’t get in touch or act on it in that time, it is removed from IDEEZA for good on ${removed}. Until then you can lift the restriction from Projects & Products or its page.`}
        </Banner>
      </div>
    </ModalFrame>
  );
}

// ── Restrict and lift, said in the toast with Undo ───────────────────────────

/** One way to restrict and lift for every page: the dialogs, the write, the toast and its Undo (the key
 *  as it was). `onDetails` opens a project (the list's View details). */
export function useRestrictActions({
  today,
  setRestriction,
  restore,
  keep,
  onDetails,
}: {
  today: DayKey | null;
  setRestriction: (key: string, value: Restriction | null) => boolean;
  restore: (key: string, kept: Kept) => boolean;
  keep: (key: string) => Kept;
  onDetails?: (key: string) => void;
}) {
  const toast = usePostToast();
  const [dialog, setDialog] = React.useState<{ kind: "restrict" | "lift"; target: RestrictTarget } | null>(null);

  const act = (target: RestrictTarget, a: ProjectAction) => {
    if (a === "details") onDetails?.(target.key);
    else setDialog({ kind: a, target });
  };

  const apply = (target: RestrictTarget, value: Restriction | null, words: string) => {
    const before = keep(target.key);
    if (!setRestriction(target.key, value)) {
      toast("This browser's storage is full, so the change wasn't saved.");
      return false;
    }
    setDialog(null);
    toast(words, () => restore(target.key, before));
    return true;
  };

  let dialogs: React.ReactNode = null;
  if (dialog && today && dialog.kind === "restrict") {
    const t = dialog.target;
    dialogs = (
      <RestrictDialog
        target={t}
        today={today}
        onClose={() => setDialog(null)}
        onRestrict={(reasons, other) => {
          const r = restrictFor(reasons, other, today);
          if (!r) return true;
          return apply(t, r, `${t.name} is restricted. It is removed for good on ${dayWords(addDays(today, RESTRICT_DAYS))} unless you lift it.`);
        }}
      />
    );
  } else if (dialog && today && dialog.kind === "lift") {
    const t = dialog.target;
    dialogs = (
      <ConfirmDialog
        open
        title="Lift restriction"
        confirmLabel="Lift restriction"
        tone="primary"
        onConfirm={() => apply(t, null, `${t.name} is open again.`)}
        onCancel={() => setDialog(null)}
      >
        {`Lift the restriction on ${t.name}? It opens again for ${t.creator} as it was, and it won’t be removed${t.until ? ` on ${dayWords(t.until)}` : ""}.`}
      </ConfirmDialog>
    );
  }
  return { act, dialogs };
}
