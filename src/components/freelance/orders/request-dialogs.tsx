"use client";

// The three requests any order can send, drawn as the Figma's dialogs: Request a Refund (C33/C34,
// S34–S35), Request Cancellation (C35/C36, S37–S38) and Open a Dispute (C37/C38, S39–S40). Each
// form is checked by rules.requestProblem — the reason shows when Send is pressed too early — and
// sent through sendRequest; the order then carries a chip and a line (C43, X6), and the same
// request can't go twice. The hourly order (builder E) reuses Refund and Cancellation.
//
// The reason select starts on the first reason, as the Figma draws it. "Incorrect hours billed"
// is offered only on an hourly order (F23); cancelling says the freelancer isn't penalised (F18).

import * as React from "react";
import { CloudUploadIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ModalFrame, SelectMenu, Textarea, TextInput } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { CANCEL_REASONS, DISPUTE_REASONS, REFUND_REASONS } from "@/lib/freelance/catalog";
import { ACCEPT, attachmentOf, fileProblem } from "@/lib/freelance/files";
import { CANCEL_ANSWER_DAYS, centsOf, usd, usd2 } from "@/lib/freelance/money";
import { ATTACHMENTS_MAX, inEscrowOf, paidOn, requestProblem, sendRequest, type RequestInput } from "@/lib/freelance/rules";
import { changeFreelance, useFreelance } from "@/lib/freelance/store";
import type { Attachment, CancelReason, DisputeReason, Order, RefundReason } from "@/lib/freelance/types";
import { AttachmentGrid } from "../kit";

export type RequestDialogProps = { order: Order; open: boolean; onClose: () => void };

/** A field's label over its control, in the input label's ink (as SelectMenu draws its own). */
export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
      {children}
    </label>
  );
}

/** Order and In Escrow, the facts at the top of Cancellation and Dispute. */
function OrderFacts({ order, escrowTone = "primary" }: { order: Order; escrowTone?: "primary" | "error" }) {
  return (
    <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-12 gap-y-6">
      <dt className="text-md leading-md text-text-secondary">Order</dt>
      <dd className="m-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{order.title}</dd>
      <dt className="text-md leading-md text-text-secondary">In Escrow</dt>
      <dd className={escrowTone === "error" ? "m-0 text-md leading-md text-text-error" : "m-0 text-md leading-md text-text-primary"}>{usd(inEscrowOf(order))}</dd>
    </dl>
  );
}

/**
 * The live order, the form's problem and the send. The problem is shown once Send is pressed (and
 * then follows the form as it is fixed); a refusal from the store shows the same way.
 */
function useRequestForm(order: Order, input: RequestInput, onClose: () => void, done: string) {
  const { data } = useFreelance();
  const toast = usePostToast();
  const live = data.orders.find((o) => o.id === order.id) ?? order;
  const problem = requestProblem(data, live, input);
  const [tried, setTried] = React.useState(false);
  const [refused, setRefused] = React.useState<string | null>(null);
  const send = () => {
    setTried(true);
    setRefused(null);
    if (problem) return;
    const r = changeFreelance((d) => sendRequest(d, order.id, input, Date.now()));
    if (!r.ok) {
      setRefused(r.reason);
      return;
    }
    toast(done);
    onClose();
  };
  const reset = () => {
    setTried(false);
    setRefused(null);
  };
  return { data, live, shown: refused ?? (tried ? problem : null), blocked: !!problem, send, reset };
}

/** Cancel and the send button, side by side as the Figma draws them, with the reason above. */
function Footer({ label, blocked, shown, errorId, onSend, onCancel }: { label: string; blocked: boolean; shown: string | null; errorId: string; onSend: () => void; onCancel: () => void }) {
  return (
    <div className="flex w-full flex-col gap-6">
      {shown && (
        <p id={errorId} role="alert" className="m-0 text-md leading-md text-text-error">
          {shown}
        </p>
      )}
      <div className="grid w-full grid-cols-2 gap-6">
        <Button type="button" hierarchy="secondary" size="lg" className="w-full [@media(pointer:coarse)]:min-h-[var(--touch-min)]" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          hierarchy="primary"
          size="lg"
          aria-disabled={blocked || undefined}
          aria-describedby={shown ? errorId : undefined}
          className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
          onClick={onSend}
        >
          {label}
        </Button>
      </div>
    </div>
  );
}

/** Each opening starts from the form's first state (adjusted while rendering, not in an effect). */
function useOnOpen(open: boolean, reset: () => void) {
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) reset();
  }
}

// ─────────────────────────── Request a Refund (C33, C34) ───────────────────────────

export function RefundDialog({ order, open, onClose }: RequestDialogProps) {
  const reasons = REFUND_REASONS.filter((r) => !r.hourlyOnly || order.payType === "hourly");
  const [amount, setAmount] = React.useState("");
  const [reason, setReason] = React.useState<RefundReason>(reasons[0].id);
  const [message, setMessage] = React.useState("");
  const input: RequestInput = { kind: "refund", amount: centsOf(amount) ?? 0, reason, message };
  const form = useRequestForm(order, input, onClose, "Refund requested");
  useOnOpen(open, () => {
    setAmount("");
    setReason(reasons[0].id);
    setMessage("");
    form.reset();
  });
  const max = paidOn(form.data, order.id);
  const amountId = React.useId();
  const hintId = React.useId();
  const messageId = React.useId();
  const errorId = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      size="sm"
      title="Request a Refund"
      footer={<Footer label="Send Request" blocked={form.blocked} shown={form.shown} errorId={errorId} onSend={form.send} onCancel={onClose} />}
    >
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={amountId}>Refund Amount ($)</FieldLabel>
          <TextInput
            id={amountId}
            size="lg"
            inputMode="decimal"
            placeholder="Enter amount to refund"
            value={amount}
            onValueChange={setAmount}
            aria-describedby={hintId}
          />
          <span id={hintId} className="text-sm leading-sm text-text-secondary">
            {max ? `Up to ${usd2(max)}, what you've paid on this order.` : "Nothing has been paid on this order yet."}
          </span>
        </div>
        <SelectMenu
          label="Reason for Refund"
          value={reason}
          onChange={setReason}
          options={reasons.map((r) => ({ value: r.id, label: r.label }))}
          placeholder="Select a reason"
        />
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={messageId}>Message to Freelancer</FieldLabel>
          <Textarea
            id={messageId}
            rows={4}
            maxLength={2000}
            placeholder="Explain to the freelancer why you are requesting this refund..."
            value={message}
            onValueChange={setMessage}
          />
        </div>
      </div>
    </ModalFrame>
  );
}

// ─────────────────────────── Request Cancellation (C35, C36) ───────────────────────────

export function CancelDialog({ order, open, onClose }: RequestDialogProps) {
  const [reason, setReason] = React.useState<CancelReason>(CANCEL_REASONS[0].id);
  const [details, setDetails] = React.useState("");
  const input: RequestInput = { kind: "cancel", reason, details };
  const form = useRequestForm(order, input, onClose, "Cancellation requested");
  useOnOpen(open, () => {
    setReason(CANCEL_REASONS[0].id);
    setDetails("");
    form.reset();
  });
  const detailsId = React.useId();
  const noteId = React.useId();
  const errorId = React.useId();
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      size="sm"
      title="Request Cancellation"
      footer={<Footer label="Submit Request" blocked={form.blocked} shown={form.shown} errorId={errorId} onSend={form.send} onCancel={onClose} />}
    >
      <div className="flex flex-col gap-10">
        <Banner tone="attention">Escrow funds are held until mutually resolved. If you cancel, the freelancer isn&apos;t penalised.</Banner>
        <OrderFacts order={form.live} />
        <SelectMenu
          label="Reason"
          value={reason}
          onChange={setReason}
          options={CANCEL_REASONS.map((r) => ({ value: r.id, label: r.label }))}
          placeholder="Select a reason"
        />
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={detailsId}>Details (optional)</FieldLabel>
          <Textarea
            id={detailsId}
            rows={3}
            maxLength={2000}
            placeholder="Provide any additional context..."
            value={details}
            onValueChange={setDetails}
            aria-describedby={noteId}
          />
          <span id={noteId} className="text-sm leading-sm text-text-secondary">
            {`Freelancer has ${CANCEL_ANSWER_DAYS} days to respond. If disputed, IDEEZA reviews the order record.`}
          </span>
        </div>
      </div>
    </ModalFrame>
  );
}

// ─────────────────────────── Open a Dispute (C37, C38) ───────────────────────────

export function DisputeDialog({ order, open, onClose }: RequestDialogProps) {
  const [reason, setReason] = React.useState<DisputeReason>(DISPUTE_REASONS[0].id);
  const [statement, setStatement] = React.useState("");
  const [evidence, setEvidence] = React.useState<Attachment[]>([]);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const input: RequestInput = { kind: "dispute", reason, statement, evidence };
  const form = useRequestForm(order, input, onClose, "Dispute opened");
  useOnOpen(open, () => {
    setReason(DISPUTE_REASONS[0].id);
    setStatement("");
    setEvidence([]);
    setFileError(null);
    form.reset();
  });
  const statementId = React.useId();
  const evidenceId = React.useId();
  const fileErrorId = React.useId();
  const errorId = React.useId();

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    const bad = list.map(fileProblem).find(Boolean) ?? null;
    const ok = list.filter((f) => !fileProblem(f));
    const room = Math.max(0, ATTACHMENTS_MAX - evidence.length);
    const added = await Promise.all(ok.slice(0, room).map(attachmentOf));
    setEvidence((prev) => [...prev, ...added].slice(0, ATTACHMENTS_MAX));
    setFileError(bad ?? (ok.length > room ? `Up to ${ATTACHMENTS_MAX} files.` : null));
  };

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      size="sm"
      title="Open a Dispute"
      footer={<Footer label="Submit Dispute" blocked={form.blocked} shown={form.shown} errorId={errorId} onSend={form.send} onCancel={onClose} />}
    >
      <div className="flex flex-col gap-10">
        <Banner tone="error">
          IDEEZA reviews both parties&apos; evidence. Resolution within <strong className="font-semibold">7 business days</strong>. Possible outcomes: payout released, revision, partial
          refund, full refund.
        </Banner>
        <OrderFacts order={form.live} escrowTone="error" />
        <SelectMenu
          label="Reason"
          value={reason}
          onChange={setReason}
          options={DISPUTE_REASONS.map((r) => ({ value: r.id, label: r.label }))}
          placeholder="Select a reason"
        />
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={statementId}>Statement</FieldLabel>
          <Textarea
            id={statementId}
            rows={4}
            maxLength={4000}
            placeholder="Describe what was agreed vs delivered. Reference accepted proposal terms."
            value={statement}
            onValueChange={setStatement}
          />
        </div>
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={evidenceId}>Evidence (recommended)</FieldLabel>
          <label
            className="flex min-h-[var(--touch-min)] cursor-pointer items-center justify-center gap-4 rounded-xl border-[length:var(--border-width-1-5)] border-solid border-[var(--color-input-border)] px-8 py-6 text-center text-md font-medium leading-md text-text-primary transition-colors duration-fast hover:border-[var(--color-input-border-hover)] hover:bg-bg-subtle focus-within:border-[var(--color-input-border-focus)] focus-within:shadow-focus-brand"
          >
            <span aria-hidden className="inline-flex text-[color:var(--color-icon-default)]">
              <Icon icon={CloudUploadIcon} size={18} />
            </span>
            Upload files, screenshots, or documents
            <input
              id={evidenceId}
              type="file"
              multiple
              accept={ACCEPT}
              className="sr-only"
              aria-describedby={fileError ? fileErrorId : undefined}
              onChange={(e) => {
                void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          {fileError && (
            <span id={fileErrorId} role="alert" className="text-sm leading-sm text-text-error">
              {fileError}
            </span>
          )}
          <AttachmentGrid files={evidence} label="Evidence" onRemove={(id) => setEvidence((prev) => prev.filter((f) => f.id !== id))} />
        </div>
      </div>
    </ModalFrame>
  );
}
