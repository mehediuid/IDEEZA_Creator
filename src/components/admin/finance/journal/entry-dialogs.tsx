"use client";

// Finance › Journal's smaller dialogs (Figma Super Admin V2 › Journal — Redesign), in the panel's parts:
// - ReverseDialog (Figma "Reverse entry — confirm modal"): the reversal date (an open period) and the
//   reason (the Figma's "Select a reason…": a list, Other asks for a few words), then Reverse Entry.
// - DeleteDraftDialog (Figma "Delete draft — confirm modal"): a DS ConfirmDialog; only a draft goes.
// - RejectDialog: the Super Admin sends an Admin's entry back with a reason (required), as Investor ›
//   News & Update's review does (news-post.tsx).

import * as React from "react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { Banner, Button, ConfirmDialog, ModalFrame, SelectMenu, TextInput, Textarea } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  REASON_MAX,
  REVERSAL_REASONS,
  TYPE_WORD,
  dayWords,
  lockDayOf,
  reversalProblemOf,
  type Entry,
  type ReversalReason,
} from "@/lib/admin/journal";
import { addDays, type DayKey } from "@/lib/blog/date-range";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELP = "text-sm leading-sm text-[color:var(--color-input-helper)]";
const ERROR = "text-sm leading-sm text-[color:var(--color-input-error-text)]";

const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How an entry is named in a question: its number, or its type and name while it has none. */
export const entryWords = (e: Pick<Entry, "number" | "type" | "name">) => e.number ?? `this ${TYPE_WORD[e.type].toLowerCase()}${e.name ? ` with ${e.name}` : ""}`;

// ── Reverse ──────────────────────────────────────────────────────────────────

export function ReverseDialog({
  entry,
  today,
  onCancel,
  onReverse,
}: {
  entry: Entry;
  today: DayKey;
  onCancel: () => void;
  /** Post the reversal; false when the browser couldn't keep it. */
  onReverse: (day: DayKey, reason: ReversalReason, other: string) => boolean;
}) {
  const id = React.useId();
  const [day, setDay] = React.useState<DayKey | "">(today);
  const [reason, setReason] = React.useState<ReversalReason | null>(null);
  const [other, setOther] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const dateRef = React.useRef<HTMLInputElement>(null);
  const problem = reversalProblemOf(day, reason, other, today);
  const lock = lockDayOf(today);
  const name = entry.number ?? "this entry";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem.day) return dateRef.current?.focus();
    if (problem.reason || !reason) return document.getElementById(`${id}-reason`)?.focus();
    setFailed(!onReverse(day as DayKey, reason, other));
  };

  return (
    <ModalFrame open onClose={onCancel} title={`Reverse ${name}?`} size="sm" sheet initialFocus={dateRef}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-8">
        <p className="m-0 text-md leading-md text-text-secondary">
          {`A posted entry is never edited or deleted. A reversing entry is posted with the debits and credits swapped, and ${name} is marked Reversed. Both entries stay in the books and cancel each other out.`}
        </p>
        <Field label="Reversal date" htmlFor={`${id}-day`} error={tried ? (problem.day ?? undefined) : undefined} errorId={`${id}-day-err`} hint={`In an open period: after ${dayWords(lock)}, up to today.`}>
          <TextInput
            ref={dateRef}
            id={`${id}-day`}
            type="date"
            size="lg"
            value={day}
            min={addDays(lock, 1)}
            max={today}
            onValueChange={(v) => setDay(v as DayKey | "")}
            invalid={tried && !!problem.day}
            aria-invalid={(tried && !!problem.day) || undefined}
            aria-describedby={tried && problem.day ? `${id}-day-err` : undefined}
          />
        </Field>
        <SelectMenu
          id={`${id}-reason`}
          label="Reason"
          placeholder="Select a reason…"
          value={reason}
          onChange={(v) => setReason(v)}
          options={REVERSAL_REASONS.map((r) => ({ value: r, label: r }))}
          error={tried && reason !== "Other" ? (problem.reason ?? undefined) : undefined}
        />
        {reason === "Other" && (
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-other`} className="text-md font-medium leading-md text-text-primary">
              Why is it reversed?
            </label>
            <Textarea
              id={`${id}-other`}
              value={other}
              onValueChange={setOther}
              rows={3}
              maxLength={REASON_MAX}
              invalid={tried && !!problem.reason}
              aria-invalid={(tried && !!problem.reason) || undefined}
              aria-describedby={`${id}-other-help`}
            />
            <span id={`${id}-other-help`} role={tried && problem.reason ? "alert" : undefined} className={tried && problem.reason ? ERROR : HELP}>
              {tried && problem.reason ? problem.reason : `${other.trim().length} of ${REASON_MAX} characters.`}
            </span>
          </div>
        )}
        <p className={HELP}>{`The new entry is marked as a reversal and links back to ${name}.`}</p>
        {failed && <Banner tone="error">This browser couldn&apos;t save that. Free some space and try again.</Banner>}
        <div className="flex flex-wrap justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" hierarchy="danger" size="md" className={TAP}>
            Reverse Entry
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}

// ── Delete a draft ───────────────────────────────────────────────────────────

export function DeleteDraftDialog({ entry, onCancel, onDelete }: { entry: Entry | null; onCancel: () => void; onDelete: () => void }) {
  return (
    <ConfirmDialog
      open={!!entry}
      tone="danger"
      icon={Delete02Icon}
      title={entry ? `Delete the draft ${entryWords(entry)}?` : ""}
      confirmLabel="Delete Draft"
      onConfirm={onDelete}
      onCancel={onCancel}
    >
      Only a draft is deleted. A posted entry stays in the books and is corrected with a reversing entry.
    </ConfirmDialog>
  );
}

// ── Reject an Admin's entry ──────────────────────────────────────────────────

export function RejectDialog({ entry, onCancel, onReject }: { entry: Entry; onCancel: () => void; onReject: (reason: string) => boolean }) {
  const [reason, setReason] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const fieldRef = React.useRef<HTMLTextAreaElement>(null);
  const id = React.useId();
  const problem = !reason.trim() ? "Say why, so the Admin knows what to change." : reason.length > REASON_MAX ? `Up to ${REASON_MAX} characters.` : null;
  const shown = tried ? problem : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) return fieldRef.current?.focus();
    setFailed(!onReject(reason));
  };
  return (
    <ModalFrame open onClose={onCancel} title="Reject this entry?" description={`${capitalised(entryWords(entry))} goes back to the Admin who made it, as a draft with your reason on it.`} size="sm" sheet initialFocus={fieldRef}>
      <form onSubmit={submit} className="flex flex-col gap-10" noValidate>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-reason`} className="text-md font-medium leading-md text-text-primary">
            Why are you rejecting it?
          </label>
          <Textarea
            ref={fieldRef}
            id={`${id}-reason`}
            value={reason}
            onValueChange={setReason}
            rows={4}
            maxLength={REASON_MAX}
            invalid={!!shown}
            aria-required="true"
            aria-describedby={`${id}-help`}
          />
          <span id={`${id}-help`} role={shown ? "alert" : undefined} className={shown ? ERROR : HELP}>
            {shown ?? `${reason.trim().length} of ${REASON_MAX} characters.`}
          </span>
        </div>
        {failed && <Banner tone="error">This browser couldn&apos;t save that. Free some space and try again.</Banner>}
        <div className="flex flex-wrap justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" hierarchy="danger" size="md" className={TAP}>
            Reject
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}
