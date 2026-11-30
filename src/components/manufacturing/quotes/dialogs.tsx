"use client";

// The Quotes page's dialogs, shared with the quote cards in Messages (plan E06, E09, E10, E14, I04):
// - RejectQuoteDialog (CO26): "Reject this quote?" · "You can't undo this." · No · Yes.
// - WithdrawRequestDialog (E09, X4): asks before a request is withdrawn.
// - DeclineReasonDialog (RQ10): the manufacturer's reason, read only, and Find another
//   manufacturer (UX study U18) so a decline isn't a dead end.
// - RequestReviseDialog (AFT02): Message, Cancel · Request Revise; an empty message is refused.
// - ReviewPartsDialog (CO27, D10, U17): one list of the suggested parts with Details folded, and at
//   the foot Decline · Accept suggested parts (owner 2026-11-30: accept or decline, the rest is
//   talked over in Messages and the manufacturer updates the quote).
// Each says nothing itself: the host runs the change and says how it went.

import * as React from "react";
import { ArrowDown01Icon, ArrowUp01Icon, HelpCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Checkbox, ConfirmDialog, IntentBadge, ModalFrame, Textarea, linkVariants } from "@/components/ideeza";
import { LinkButton, TAP } from "@/components/freelance/job/parts";
import { PartThumb } from "@/components/manufacturing/kit";
import { manufacturerOf, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { usd, usd2 } from "@/lib/manufacturing/money";
import { partPairOf, type PartPair } from "@/lib/manufacturing/quotes-view";
import { DECLINE_PARTS_REASON } from "@/lib/manufacturing/rules";
import type { DraftPart, Quote, Substitute } from "@/lib/manufacturing/types";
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

/**
 * Decline the suggested parts? (owner 2026-11-30: a confirmation so a slip can't decline, with one
 * reason to tick — nothing to type). Decline stays unavailable until the reason is ticked; Cancel
 * goes back to Review Parts. Not a destructive step: the parts can still be accepted later.
 */
export function DeclinePartsDialog({ open, m, onCancel, onConfirm }: { open: boolean; m: Manufacturer | null; onCancel: () => void; onConfirm: (reason: string) => void }) {
  const [ticked, setTicked] = React.useState(false);
  const [nudge, setNudge] = React.useState(false);
  const hintId = React.useId();
  const who = m?.name ?? "The manufacturer";
  return (
    <ConfirmDialog
      open={open}
      title="Decline the suggested parts?"
      tone="primary"
      icon={HelpCircleIcon}
      confirmLabel="Decline"
      confirmUnavailable={!ticked}
      onCancel={onCancel}
      onConfirm={() => {
        if (!ticked) {
          setNudge(true);
          return;
        }
        onConfirm(DECLINE_PARTS_REASON);
      }}
    >
      <span className="flex flex-col gap-6">
        <span>{who} is told why, and you can talk it over in Messages. You can still accept the parts later.</span>
        <button
          type="button"
          role="checkbox"
          aria-checked={ticked}
          aria-describedby={nudge && !ticked ? hintId : undefined}
          onClick={() => {
            setTicked(!ticked);
            setNudge(false);
          }}
          className={cn(
            "flex items-center gap-4 rounded-lg border border-solid px-5 py-4 text-left transition-colors duration-fast focus-visible:shadow-focus-brand focus-visible:outline-none [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
            ticked ? "border-border-brand" : "border-border hover:bg-bg-subtle",
          )}
        >
          <Checkbox checked={ticked} decorative size="sm" />
          <span className="text-md font-medium leading-md text-text-primary">{DECLINE_PARTS_REASON}</span>
        </button>
        {nudge && !ticked && (
          <span id={hintId} className="text-sm leading-sm text-text-error">
            Tick the reason to decline.
          </span>
        )}
      </span>
    </ConfirmDialog>
  );
}

// ─────────────────────────── Review Parts (E14, CO27) ───────────────────────────

/** Your part and the suggested part side by side (U17): the same facts and the price per unit of
 *  each. The difference is said on the part's row. */
function PartCompare({ pair }: { pair: PartPair }) {
  const col = (title: string, p: { name: string; mpn: string | null; pkg: string | null; maker: string | null; priceCents: number | null }) => (
    <div className="flex min-w-0 flex-1 flex-col gap-4 rounded-xl border border-solid border-border px-8 py-6">
      <h5 className="m-0 text-md font-semibold leading-md text-text-primary">{title}</h5>
      <dl className="m-0 flex flex-col gap-3">
        <Fact label="Part">{p.name}</Fact>
        <Fact label="MFR Part #">{p.mpn ?? "—"}</Fact>
        <Fact label="Manufacturer">{p.maker ?? "—"}</Fact>
        <Fact label="Package">{p.pkg ?? "—"}</Fact>
        <Fact label="Price per unit">{p.priceCents !== null ? usd2(p.priceCents) : "—"}</Fact>
      </dl>
    </div>
  );
  return (
    <div className="flex flex-col gap-4 [container-type:inline-size] [@container(min-width:560px)]:flex-row">
      {col("Your part", pair.yours)}
      {col("Suggested part", pair.suggested)}
    </div>
  );
}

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

/** The rest of the suggested part's record (CO27) — what the side-by-side doesn't already say —
 *  and the manufacturer's reason for it. */
function MoreAboutSuggested({ s }: { s: Substitute }) {
  const g = s.suggested;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-6 rounded-xl border border-solid border-border px-8 py-6 [@container(min-width:520px)]:flex-row">
        <PartThumb src={g.photo} kind="pcb" size={64} className="[@container(min-width:520px)]:size-[96px]" />
        <dl className="m-0 flex min-w-0 flex-1 flex-col gap-3">
          <Fact label="Part #">{g.partNo}</Fact>
          <Fact label="Description">{g.description}</Fact>
          <Fact label="PCB Footprint">
            <MaybeLink href={g.footprintUrl}>PCB Footprint or Symbol</MaybeLink>
          </Fact>
          <Fact label="Datasheet">
            <MaybeLink href={g.datasheetUrl}>Download</MaybeLink>
          </Fact>
          <Fact label="Source">{g.source}</Fact>
          <Fact label="ECCN">{g.eccn}</Fact>
          <Fact label="Assembly Type">{g.assemblyType}</Fact>
          <Fact label="PCBA Type">{g.pcbaType}</Fact>
        </dl>
      </div>
      <div className="flex flex-col gap-2 rounded-xl border border-solid border-border px-8 py-6">
        <h5 className="m-0 text-md font-semibold leading-md text-text-primary">Technical Justification</h5>
        <p className="m-0 text-md leading-md text-text-secondary">{s.justification}</p>
      </div>
    </div>
  );
}

/** One suggested part: what replaces what and the difference per unit, with Details folded (the
 *  side-by-side, the part's record, the justification). */
function PartRow({ s, pair }: { s: Substitute; pair: PartPair }) {
  const [open, setOpen] = React.useState(false);
  const detailsId = React.useId();
  const diff = pair.diffCents;
  const diffText = diff === null ? null : diff === 0 ? "Same price" : `${diff > 0 ? "+" : "−"}${usd2(Math.abs(diff))} per unit`;
  return (
    <li className="flex flex-col gap-4 rounded-xl border border-solid border-border px-8 py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h4 className="m-0 min-w-0 text-md font-semibold leading-md text-text-primary [overflow-wrap:anywhere]">
          {s.ref} · {s.original.name} → {s.suggested.mfrPart} <span className="font-regular text-text-secondary">({s.suggested.manufacturer})</span>
        </h4>
        {diffText && <span className={cn("text-md font-medium leading-md tabular-nums", diff !== null && diff > 0 ? "text-text-warning" : "text-text-secondary")}>{diffText}</span>}
      </div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailsId}
        onClick={() => setOpen(!open)}
        className={cn(linkVariants({ size: "sm" }), "inline-flex items-center gap-[6px] self-start [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}
      >
        {open ? "Hide details" : "Details"}
        <Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={16} />
      </button>
      {open && (
        <div id={detailsId} className="flex flex-col gap-6">
          <PartCompare pair={pair} />
          <MoreAboutSuggested s={s} />
        </div>
      )}
    </li>
  );
}

/**
 * Review Parts (E14, CO27; owner 2026-11-30: "accept and it goes ahead, otherwise decline — that's
 * it"). The manufacturer can't get some of your parts and suggests others: one list of them (what
 * replaces what, the difference per unit, Details folded) and two buttons at the foot:
 * - Accept suggested parts → built with them, the quote can be accepted (rules approveParts);
 * - Decline → the quote can't be accepted as it is; where the parts could come from is talked over
 *   in Messages, and the manufacturer's update arrives as a revised quote (rules declineParts).
 * Declined, the dialog still offers Accept (a change of mind); accepted, it only reads.
 */
export function ReviewPartsDialog({
  open,
  quote,
  parts,
  volume,
  costCents,
  onClose,
  onApprove,
  onDecline,
}: {
  open: boolean;
  quote: Quote | null;
  /** The request's parts, for your part's facts and price (U17). */
  parts: readonly DraftPart[];
  volume: number;
  /** The quote's Grand Total with the suggested parts for `volume` (Estimated Product Cost, F3). */
  costCents: number | null;
  onClose: () => void;
  onApprove: () => void;
  onDecline: () => void;
}) {
  const subs = quote?.substitutes ?? [];
  const accepted = !!quote?.partsReviewed;
  const declined = !!quote?.partsDeclined;
  const m = quote ? manufacturerOf(quote.manufacturerId) : undefined;
  const who = m?.name ?? "The manufacturer";
  const n = subs.length;
  const word = n === 1 ? "part" : "parts";
  const footId = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title="Review Parts"
      size="lg"
      footer={
        accepted ? undefined : (
          <>
            <p id={footId} className="m-0 min-w-0 flex-1 text-md leading-md text-text-secondary">
              {declined
                ? `You declined. Talk to ${who} in Messages: they can update this quote.`
                : `Accept and the quote can be accepted${costCents !== null ? ` (${usd(costCents)} for ${volume.toLocaleString("en-US")} pcs)` : ""}. Decline and talk to ${who} in Messages.`}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              {!declined && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onDecline}>
                  Decline
                </Button>
              )}
              <Button type="button" hierarchy="primary" size="md" className={TAP} disabled={!n} aria-describedby={footId} onClick={onApprove}>
                Accept suggested {word}
              </Button>
            </div>
          </>
        )
      }
    >
      {/* The body's own container: the facts' two columns from 520 px, the side-by-side from 560 px. */}
      <div className="flex flex-col gap-8 [container-type:inline-size]">
        <div className="flex flex-col gap-2">
          <p className="m-0 text-md font-medium leading-md text-text-primary">
            {accepted
              ? `You accepted the suggested ${word}.`
              : `${who} can't get ${n === 1 ? "one of your parts" : `${n} of your parts`} and suggests ${n === 1 ? "this one" : "these"} instead.`}
          </p>
          {!accepted && (
            <p className="m-0 text-md leading-md text-text-secondary">Your units are built with the parts you accept: check they suit your product and any certification.</p>
          )}
        </div>
        <ul role="list" className="m-0 flex list-none flex-col gap-6 p-0">
          {subs.map((s) => (
            <PartRow key={s.id} s={s} pair={partPairOf(s, parts, volume)} />
          ))}
        </ul>
      </div>
    </ModalFrame>
  );
}
