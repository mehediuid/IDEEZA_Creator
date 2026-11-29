"use client";

// The Quotes page's dialogs, shared with the quote cards in Messages (plan E06, E09, E10, E14, I04):
// - RejectQuoteDialog (CO26): "Reject this quote?" · "You can't undo this." · No · Yes.
// - WithdrawRequestDialog (E09, X4): asks before a request is withdrawn.
// - DeclineReasonDialog (RQ10): the manufacturer's reason, read only, and Find another
//   manufacturer (UX study U18) so a decline isn't a dead end.
// - RequestReviseDialog (AFT02): Message, Cancel · Request Revise; an empty message is refused.
// - ReviewPartsDialog (CO27, D10): your parts on the left, the suggested part for the one picked on
//   the right with every fact, the Technical Justification, Estimated Product Cost and Approve All.
// Each says nothing itself: the host runs the change and says how it went.

import * as React from "react";
import { Alert02Icon, HelpCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ConfirmDialog, IntentBadge, ModalFrame, Textarea, linkVariants } from "@/components/ideeza";
import { LinkButton, TAP } from "@/components/freelance/job/parts";
import { PartThumb } from "@/components/manufacturing/kit";
import type { Manufacturer } from "@/lib/manufacturing/manufacturers";
import { usd, usd2 } from "@/lib/manufacturing/money";
import type { Quote, Substitute } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";

// ─────────────────────────── Reject (E10, CO26) ───────────────────────────

/** CO26: one action, one word — Reject. No takes the focus; Yes is the danger. */
export function RejectQuoteDialog({ open, m, onNo, onYes }: { open: boolean; m: Manufacturer | null; onNo: () => void; onYes: () => void }) {
  const noRef = React.useRef<HTMLButtonElement>(null);
  const bodyId = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onNo}
      title="Reject this quote?"
      describedBy={bodyId}
      role="alertdialog"
      size="xs"
      initialFocus={noRef}
      icon={<IntentBadge tone="danger" icon={HelpCircleIcon} />}
      bodyContinuesHeader
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button ref={noRef} type="button" hierarchy="secondary" size="md" className={TAP} onClick={onNo}>
            No
          </Button>
          <Button type="button" hierarchy="danger" size="md" className={TAP} onClick={onYes}>
            Yes
          </Button>
        </div>
      }
    >
      <div id={bodyId} className="pr-4 text-md leading-md text-text-secondary">
        You can&apos;t undo this.{m ? ` ${m.name} is told you rejected its quote.` : ""}
      </div>
    </ModalFrame>
  );
}

// ─────────────────────────── Withdraw (E09, X4) ───────────────────────────

export function WithdrawRequestDialog({ open, m, onCancel, onConfirm }: { open: boolean; m: Manufacturer | null; onCancel: () => void; onConfirm: () => void }) {
  return (
    <ConfirmDialog open={open} title="Withdraw this request?" confirmLabel="Withdraw Request" onCancel={onCancel} onConfirm={onConfirm}>
      {m ? `${m.name} won't quote it.` : "The manufacturer won't quote it."} Your other requests stay as they are, and you can send another request at any time.
    </ConfirmDialog>
  );
}

// ─────────────────────────── Decline Reason (E06, RQ10) ───────────────────────────

export function DeclineReasonDialog({
  open,
  reason,
  findHref,
  onClose,
}: {
  open: boolean;
  reason: { title: string; text: string } | null;
  /** Select Manufacturer with the ticks kept; no button without it. */
  findHref?: string | null;
  onClose: () => void;
}) {
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title="Decline Reason"
      size="sm"
      footer={
        findHref ? (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
            <LinkButton href={findHref} hierarchy="primary">
              Find another manufacturer
            </LinkButton>
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4 rounded-xl border border-solid border-border px-8 py-6">
        <p className="m-0 text-md font-semibold leading-md text-text-primary">{reason?.title ?? "No reason given"}</p>
        {reason?.text && <p className="m-0 text-md leading-md text-text-secondary">{reason.text}</p>}
      </div>
    </ModalFrame>
  );
}

// ─────────────────────────── Request Revise (I04, AFT02) ───────────────────────────

/** `onSend` runs the change and returns why it can't, or null once it went. */
export function RequestReviseDialog({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (message: string) => string | null }) {
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const fieldRef = React.useRef<HTMLTextAreaElement>(null);
  const labelId = React.useId();
  const errorId = React.useId();
  // A fresh form each time it opens.
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setText("");
      setError(null);
    }
  }
  const send = () => {
    const problem = onSend(text);
    if (problem) {
      setError(problem);
      fieldRef.current?.focus();
    }
  };
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title="Request Revise Quote"
      size="sm"
      initialFocus={fieldRef}
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={send}>
            Request Revise
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <label id={labelId} htmlFor={`${labelId}-field`} className="text-md font-medium leading-md text-text-primary">
          Message
        </label>
        <Textarea
          ref={fieldRef}
          id={`${labelId}-field`}
          rows={5}
          value={text}
          maxLength={1000}
          placeholder="Write your message here..."
          invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          onValueChange={(v) => {
            setText(v);
            setError(null);
          }}
        />
        {error && (
          <p id={errorId} role="alert" className="m-0 text-md leading-md text-text-error">
            {error}
          </p>
        )}
      </div>
    </ModalFrame>
  );
}

// ─────────────────────────── Review Parts (E14, CO27) ───────────────────────────

const FACT_ROW = "grid grid-cols-1 gap-x-8 gap-y-1 [@container(min-width:520px)]:grid-cols-[148px_minmax(0,1fr)]";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={FACT_ROW}>
      <dt className="text-md leading-md text-text-secondary">{label}</dt>
      <dd className="m-0 min-w-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** A link the record may not have: the link, or "—". */
function MaybeLink({ href, children }: { href: string | undefined; children: React.ReactNode }) {
  if (!href) return <span className="text-text-tertiary">—</span>;
  return (
    <a href={href} target="_blank" rel="noreferrer" className={linkVariants()}>
      {children}
    </a>
  );
}

function SuggestedPart({ s }: { s: Substitute }) {
  const g = s.suggested;
  return (
    <div className="flex flex-col gap-8">
      <h3 className="m-0 text-lg font-semibold leading-lg text-text-primary">Suggested Part</h3>
      <div className="flex flex-col gap-8 rounded-xl border border-solid border-border px-8 py-8 [@container(min-width:520px)]:flex-row">
        <PartThumb src={g.photo} kind="pcb" size={64} className="[@container(min-width:520px)]:size-[120px]" />
        <dl className="m-0 flex min-w-0 flex-1 flex-col gap-4">
          <Fact label="Manufacturer">{g.manufacturer}</Fact>
          <Fact label="MFR Part #">{g.mfrPart}</Fact>
          <Fact label="Part #">{g.partNo}</Fact>
          <Fact label="Package">{g.pkg}</Fact>
          <Fact label="Description">{g.description}</Fact>
          <Fact label="PCB Footprint">
            <MaybeLink href={g.footprintUrl}>PCB Footprint or Symbol</MaybeLink>
          </Fact>
          <Fact label="Datasheet">
            <MaybeLink href={g.datasheetUrl}>Download</MaybeLink>
          </Fact>
          <Fact label="Source">{g.source}</Fact>
          <Fact label="ECCN">{g.eccn}</Fact>
          <Fact label="Price">{usd2(g.priceCents)}</Fact>
          <Fact label="Assembly Type">{g.assemblyType}</Fact>
          <Fact label="PCBA Type">{g.pcbaType}</Fact>
        </dl>
      </div>
      <div className="flex flex-col gap-2 rounded-xl border border-solid border-border px-8 py-6">
        <h4 className="m-0 text-md font-semibold leading-md text-text-primary">Technical Justification</h4>
        <p className="m-0 text-md leading-md text-text-secondary">{s.justification}</p>
      </div>
    </div>
  );
}

/**
 * Review Parts (E14): pick one of your parts, read the part suggested for it, Approve All. Once
 * approved the dialog reads them only (Approve All is done). `costCents` is the quote's Grand
 * Total with the substitutes for the volume shown (Estimated Product Cost, F3).
 */
export function ReviewPartsDialog({
  open,
  quote,
  costCents,
  onClose,
  onApprove,
}: {
  open: boolean;
  quote: Quote | null;
  costCents: number | null;
  onClose: () => void;
  onApprove: () => void;
}) {
  const subs = React.useMemo(() => quote?.substitutes ?? [], [quote]);
  const [pick, setPick] = React.useState<string | null>(null);
  const current = subs.find((s) => s.id === pick) ?? subs[0] ?? null;
  const listId = React.useId();
  const approved = !!quote?.partsReviewed;
  return (
    <ModalFrame open={open} onClose={onClose} title="Review Parts" size="lg" bodyClassName="@container">
      <div className="flex flex-col gap-8 [@container(min-width:720px)]:flex-row">
        <nav aria-labelledby={listId} className="flex shrink-0 flex-col gap-3 [@container(min-width:720px)]:w-[200px]">
          <h3 id={listId} className="m-0 text-md font-semibold leading-md text-text-primary">
            Your Parts
          </h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {subs.map((s) => {
              const on = s.id === current?.id;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-current={on ? "true" : undefined}
                    onClick={() => setPick(s.id)}
                    className={cn(
                      "flex w-full flex-col items-start rounded-lg px-5 py-3 text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
                      on ? "bg-bg-brand-subtle text-text-brand" : "text-text-secondary hover:bg-bg-subtle hover:text-text-primary",
                    )}
                  >
                    <span className="text-md font-medium leading-md">{s.original.mpn ?? s.original.name}</span>
                    <span className="text-sm leading-sm text-text-secondary">
                      {s.ref} · {s.original.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-8">
          <div className="flex flex-wrap items-start justify-between gap-6 rounded-xl border border-solid border-border px-8 py-6">
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <span aria-hidden className="mt-[2px] inline-flex text-[color:var(--color-icon-warning)]">
                <Icon icon={Alert02Icon} size={20} />
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="m-0 text-md font-medium leading-md text-text-primary">
                  {approved ? "You approved the suggested parts." : "The manufacturer has suggested alternative parts. Please review and approve them."}
                </p>
                {costCents !== null && <p className="m-0 text-md leading-md text-text-secondary">Estimated Product Cost {usd(costCents)}</p>}
              </div>
            </div>
            <Button type="button" hierarchy="primary" size="md" className={TAP} disabled={approved || !subs.length} onClick={onApprove}>
              {approved ? "Approved" : "Approve All"}
            </Button>
          </div>
          {current && <SuggestedPart s={current} />}
        </div>
      </div>
    </ModalFrame>
  );
}
