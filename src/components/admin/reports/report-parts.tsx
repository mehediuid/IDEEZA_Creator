"use client";

// Users › Reports' shared parts (Figma 2531:61454), drawn with the panel's own pieces, for the list and
// a report's details alike:
// - StatusBadge: New (brand, as the Figma's), Warned (amber), Denied (grey: nothing happens to the
//   thing), Removed (red), Appealed (blue), Solved (green).
// - ReportMenu: the ⋮ trigger Orders and Projects use with the DS Menu — Issue warning, Deny report,
//   Remove from Newsfeed (what shows on the Newsfeed only), then View details and, while an appeal waits,
//   Appeal details; an action already taken is held with its reason under it, as the Figma greys it.
// - The three decisions as DS ConfirmDialogs (the Figma draws none, so each says what happens before it
//   does), the Figma's Appeal details dialog with Reject · Approve, and its picture viewer.
// - useReportActions: every decision with the shared toast and its Undo, one way for the list and the
//   details.

import * as React from "react";
import { createPortal } from "react-dom";
import { Alert02Icon, ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon, Flag01Icon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { useDialogFocus } from "@/components/create/use-dialog-focus";
import { Badge, Banner, Button, ConfirmDialog, IconButton, Menu, ModalFrame, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import {
  REMOVABLE,
  SOURCE_WORD,
  STATUS_WORD,
  actFor,
  canDo,
  decideAppeal,
  menuOf,
  momentWords,
  plural,
  reasonsGiven,
  thingWords,
  type AdminReport,
  type CaseState,
  type ReportAction,
  type ReportStatus,
} from "@/lib/admin/reports";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** When a decision is taken (read in the click, never while drawing). */
const nowMs = () => Date.now();

// ── Status ───────────────────────────────────────────────────────────────────

const TONE: Record<ReportStatus, BadgeTone> = { new: "brand", warned: "warning", denied: "neutral", removed: "error", appealed: "info", solved: "success" };

export function StatusBadge({ status }: { status: ReportStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_WORD[status]}</Badge>;
}

// ── The ⋮ menu ───────────────────────────────────────────────────────────────

export const ACTION_WORD: Record<ReportAction, string> = {
  warn: "Issue warning to user",
  deny: "Deny report",
  remove: "Remove from Newsfeed",
  details: "View details",
  appeal: "Appeal details",
};

export function ReportMenu({ c, onAction, skip }: { c: AdminReport; onAction: (a: ReportAction) => void; skip?: ReportAction }) {
  const items: MenuItem[] = menuOf(c)
    .filter((m) => m.action !== skip)
    .map((m) => ({
      id: m.action,
      label: ACTION_WORD[m.action],
      danger: m.action === "deny" || m.action === "remove",
      disabled: m.held !== null,
      hint: m.held ?? undefined,
      divider: m.action === "details",
      onSelect: () => onAction(m.action),
    }));
  return (
    <Menu
      label={`Manage ${c.id}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${c.id}, ${SOURCE_WORD[c.source]} ${c.target.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Pictures (the Figma's full-size view of an attached file) ────────────────

/** The attached pictures one at a time, over everything: contain-fit, ← → between them with a count,
 *  ✕ and Escape close, and focus goes back to the picture that opened it. */
export function FileViewer({ files, index, onIndex, onClose, label }: { files: readonly string[]; index: number; onIndex: (i: number) => void; onClose: () => void; label: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  useDialogFocus(true, ref, closeRef);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      else if (e.key === "ArrowRight" && index < files.length - 1) onIndex(index + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index, files.length, onClose, onIndex]);
  const src = files[index];
  if (!src || typeof document === "undefined") return null;
  const name = files.length > 1 ? `${label}, ${index + 1} of ${files.length}` : label;
  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-modal flex flex-col items-center justify-center gap-6 px-8 py-12">
      <div aria-hidden className="absolute inset-0 bg-[var(--color-modal-scrim)]" onClick={onClose} />
      <IconButton ref={closeRef} type="button" hierarchy="secondary" size="lg" icon={<Icon icon={Cancel01Icon} size={20} />} aria-label="Close" onClick={onClose} className="absolute right-8 top-8" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={name} className="relative max-h-[80vh] max-w-[90vw] rounded-xl object-contain" />
      {files.length > 1 && (
        <div className="relative flex items-center gap-6">
          <IconButton type="button" hierarchy="secondary" size="lg" icon={<Icon icon={ArrowLeft01Icon} size={20} />} aria-label="Previous picture" disabled={index === 0} onClick={() => onIndex(index - 1)} />
          <span aria-live="polite" className="text-md font-medium leading-md text-[color:var(--color-text-inverse)] tabular-nums">{`${index + 1} of ${files.length}`}</span>
          <IconButton type="button" hierarchy="secondary" size="lg" icon={<Icon icon={ArrowRight01Icon} size={20} />} aria-label="Next picture" disabled={index === files.length - 1} onClick={() => onIndex(index + 1)} />
        </div>
      )}
    </div>,
    document.body,
  );
}

/** The appeal's pictures as small tiles; each opens the viewer. */
export function FileTiles({ files, onOpen, label }: { files: readonly string[]; onOpen: (i: number) => void; label: string }) {
  if (!files.length) return <p className="m-0 text-md leading-md text-text-secondary">No files attached.</p>;
  return (
    <ul role="list" className="m-0 flex list-none flex-wrap gap-4 p-0">
      {files.map((f, i) => (
        <li key={f}>
          <button
            type="button"
            onClick={() => onOpen(i)}
            aria-label={`Open ${label} ${i + 1} of ${files.length}`}
            className="block size-[80px] cursor-pointer overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle p-0 outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f} alt="" className="size-full object-cover" />
          </button>
        </li>
      ))}
    </ul>
  );
}

// ── Appeal details (the Figma's dialog) ──────────────────────────────────────

const ownThing = (c: AdminReport) => (c.source === "profile" ? "their profile" : c.source === "comment" ? "their comment" : c.source === "message" ? "their message" : thingWords(c));

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h3 className="m-0 text-sm font-medium leading-sm text-text-secondary">{title}</h3>
      {children}
    </section>
  );
}

export function AppealDialog({
  c,
  covered,
  onDecide,
  onClose,
}: {
  c: AdminReport;
  covered?: boolean;
  onDecide: (kind: "approved" | "rejected") => boolean;
  onClose: () => void;
}) {
  const appeal = c.state.appeal;
  const [viewer, setViewer] = React.useState<number | null>(null);
  const [failed, setFailed] = React.useState(false);
  if (!appeal) return null;
  const against = appeal.against === "removed" ? "it was taken off the Newsfeed" : `${c.owner.name} was warned`;
  const when = c.state.last ? momentWords(c.state.last.at).day : null;
  const decided = appeal.decision;
  const decide = (kind: "approved" | "rejected") => {
    if (!onDecide(kind)) setFailed(true);
  };
  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        covered={covered || viewer !== null}
        title="Appeal details"
        description={`${c.id} · ${c.owner.name} appealed on ${momentWords(appeal.at).day}`}
        size="sm"
        sheet
        footer={
          decided ? (
            <div className="ml-auto flex">
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
                Close
              </Button>
            </div>
          ) : (
            // The Figma's two, the decision on the right.
            <div className="grid w-full grid-cols-2 gap-6">
              <Button type="button" hierarchy="secondary" size="lg" className={TAP} onClick={() => decide("rejected")}>
                Reject
              </Button>
              <Button type="button" hierarchy="primary" size="lg" className={TAP} onClick={() => decide("approved")}>
                Approve
              </Button>
            </div>
          )
        }
      >
        <div className="flex flex-col gap-8">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the decision wasn&rsquo;t saved.</Banner>}
          {decided && (
            <Banner tone={decided.kind === "approved" ? "good" : "info"} title={decided.kind === "approved" ? "Appeal approved" : "Appeal rejected"}>
              {`${decided.by} decided on ${momentWords(decided.at).day}. ${
                decided.kind === "approved"
                  ? appeal.against === "removed"
                    ? "It is back on the Newsfeed."
                    : "The warning is withdrawn."
                  : appeal.against === "removed"
                    ? "It stays off the Newsfeed."
                    : "The warning stays."
              }`}
            </Banner>
          )}
          <div className="flex flex-col gap-3 rounded-lg bg-bg-subtle px-6 py-5 text-md leading-md text-text-primary">
            <p className="m-0">{`${cap(thingWords(c))} was reported for:`}</p>
            <ul className="m-0 list-disc space-y-1 pl-10">
              {reasonsGiven(c).map((r) => (
                <li key={r} className="font-medium">
                  {r}
                </li>
              ))}
            </ul>
            <p className="m-0 text-text-secondary">{`That goes against IDEEZA's guidelines, so ${against}${when ? ` on ${when}` : ""}.`}</p>
          </div>
          <Section title="Source">
            <p className="m-0 rounded-lg bg-bg-subtle px-6 py-4 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{`${SOURCE_WORD[c.source]} › ${c.target.name}`}</p>
          </Section>
          <Section title="Attached files">
            <FileTiles files={appeal.files} onOpen={setViewer} label="attached picture" />
          </Section>
          <Section title={`Why ${c.owner.name} appeals`}>
            <p className="m-0 whitespace-pre-line rounded-lg bg-bg-subtle px-6 py-4 text-md leading-md text-text-primary">{appeal.reason}</p>
          </Section>
        </div>
      </ModalFrame>
      {viewer !== null && <FileViewer files={appeal.files} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} label="Attached picture" />}
    </>
  );
}

// ── The decisions, said in the toast with Undo ───────────────────────────────

type Dialog = { kind: "warn" | "deny" | "remove" | "appeal"; id: string };

/** One way to decide for the list and a report's details: the confirm (or the appeal), the write, the
 *  toast and its Undo (the state as it was). `onDetails` opens a report (the list's View details).
 *  `open` says a dialog of this hook is up, so the details under it hands it the keyboard. */
export function useReportActions({
  rows,
  states,
  setChange,
  onDetails,
}: {
  rows: readonly AdminReport[];
  states: Readonly<Record<string, CaseState>> | null;
  setChange: (id: string, state: CaseState | null) => boolean;
  onDetails?: (c: AdminReport) => void;
}) {
  const toast = usePostToast();
  const [dialog, setDialog] = React.useState<Dialog | null>(null);

  const act = (c: AdminReport, a: ReportAction) => {
    if (a === "details") onDetails?.(c);
    else if (a === "appeal" || canDo(c, a)) setDialog({ kind: a, id: c.id });
  };

  const apply = (c: AdminReport, next: CaseState, words: string) => {
    const before = states?.[c.id] ?? null;
    if (!setChange(c.id, next)) {
      toast("This browser's storage is full, so the change wasn't saved.");
      return false;
    }
    setDialog(null);
    toast(words, () => setChange(c.id, before));
    return true;
  };

  const target = dialog ? rows.find((c) => c.id === dialog.id) ?? null : null;
  let dialogs: React.ReactNode = null;
  if (target && dialog) {
    const thing = thingWords(target);
    const n = plural(target.reports.length, "report");
    const close = () => setDialog(null);
    if (dialog.kind === "warn") {
      dialogs = (
        <ConfirmDialog
          open
          title={`Issue a warning to ${target.owner.name}`}
          confirmLabel="Issue warning"
          tone="primary"
          icon={Alert02Icon}
          onConfirm={() => {
            const next = actFor(target, "warn", nowMs());
            if (next) apply(target, next, `${target.owner.name} is warned about ${ownThing(target)}.`);
            else close();
          }}
          onCancel={close}
        >
          {`${target.owner.name} gets a warning: ${ownThing(target)} was reported (${reasonsGiven(target).join(", ")}) and goes against IDEEZA's guidelines. ${
            target.state.removed ? "It stays off the Newsfeed." : "Nothing is taken down."
          } The ${n} on it are marked Warned.`}
        </ConfirmDialog>
      );
    } else if (dialog.kind === "deny") {
      dialogs = (
        <ConfirmDialog
          open
          title={`Deny the reports on ${thing}`}
          confirmLabel="Deny report"
          onConfirm={() => {
            const next = actFor(target, "deny", nowMs());
            if (next) apply(target, next, `The reports on ${thing} are denied.${target.state.removed ? " It is back on the Newsfeed." : ""}`);
            else close();
          }}
          onCancel={close}
        >
          {`Nothing was wrong with ${thing}: it ${target.state.removed ? "goes back on the Newsfeed" : "stays as it is"}. The ${n} on it are marked Denied.`}
        </ConfirmDialog>
      );
    } else if (dialog.kind === "remove" && REMOVABLE.has(target.source)) {
      dialogs = (
        <ConfirmDialog
          open
          title={`Remove ${thing} from the Newsfeed`}
          confirmLabel="Remove from Newsfeed"
          icon={Flag01Icon}
          onConfirm={() => {
            const next = actFor(target, "remove", nowMs());
            if (next) apply(target, next, `${cap(thing)} is off the Newsfeed.`);
            else close();
          }}
          onCancel={close}
        >
          {target.source === "comment"
            ? `It is hidden ${target.target.context ? target.target.context.replace(/^On /, "under ") : "from everyone"} for everyone but ${target.owner.name}, who can appeal. The ${n} on it are marked Removed.`
            : `It comes off Innovations and the Feed. ${target.owner.name} keeps it in their account and can appeal. The ${n} on it are marked Removed.`}
        </ConfirmDialog>
      );
    } else if (dialog.kind === "appeal") {
      dialogs = (
        <AppealDialog
          c={target}
          onClose={close}
          onDecide={(kind) => {
            const next = decideAppeal(target, kind, nowMs());
            if (!next) {
              close();
              return true;
            }
            const removal = target.state.appeal?.against === "removed";
            const words =
              kind === "approved"
                ? removal
                  ? `Appeal approved. ${cap(thing)} is back on the Newsfeed.`
                  : `Appeal approved. The warning to ${target.owner.name} is withdrawn.`
                : removal
                  ? `Appeal rejected. ${cap(thing)} stays off the Newsfeed.`
                  : "Appeal rejected. The warning stays.";
            return apply(target, next, words);
          }}
        />
      );
    }
  }
  return { act, dialogs, open: dialog !== null };
}
