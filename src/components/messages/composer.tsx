"use client";

// The composer (spec §6): the pending context the entry point brought ("About:
// …"), an autosizing message field, + (the DS Menu: Photo · PDF, as the phone's
// Add to message), the attached chips with remove, and Send. Enter sends and
// Shift+Enter adds a line; a counter shows from 1,800 characters; a refused
// send keeps the draft and says why under the field. There is no "add a
// project": a conversation is already about one (owner, 2026-12-02).

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Add01Icon, Cancel01Icon, Image01Icon, Pdf01Icon, SentIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton, Menu, Spinner, Textarea } from "@/components/ideeza";
import { sendMessage, type NewConversation } from "@/lib/messages/actions";
import { fileError } from "@/lib/messages/rules";
import { START_TEXT_PARAM } from "@/lib/messages/links";
import { COUNT_FROM, FILE_TYPES, FILES_MAX, TEXT_MAX, type ContextRef, type PersonId } from "@/lib/messages/types";
import { cn } from "@/lib/utils";
import { sizeOf } from "./message-files";
import { useMessagesView } from "./messages-context";

const MAX_FIELD_PX = 200;
const PHOTO_TYPES = FILE_TYPES.filter((t) => t.startsWith("image/"));

function Chip({ icon, label, onRemove, removeLabel }: { icon: typeof Add01Icon; label: string; onRemove: () => void; removeLabel: string }) {
  return (
    <li className="flex max-w-full items-center gap-2 rounded-lg border border-solid border-border bg-bg-surface py-1 pl-3 pr-1">
      <Icon icon={icon} size={16} className="shrink-0 text-text-secondary" />
      <span className="min-w-0 truncate text-md leading-md text-text-primary">{label}</span>
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        className="inline-flex size-[28px] shrink-0 cursor-pointer items-center justify-center rounded-md text-text-tertiary outline-none transition-colors duration-fast hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)]"
      >
        <Icon icon={Cancel01Icon} size={14} />
      </button>
    </li>
  );
}

export function Composer({
  recipientName,
  conversationId,
  create,
  pending,
  pendingLine,
  teamIds,
  autoFocus = false,
  onSent,
}: {
  /** "Mira" or "Smart Lamp team": the field's label is "Message to {Name}". */
  recipientName: string;
  conversationId: string | null;
  /** The conversation the first Send creates, when there is none yet. */
  create?: NewConversation;
  pending: ContextRef | null;
  /** The pending context as the chip says it. */
  pendingLine: string | null;
  teamIds?: readonly PersonId[];
  autoFocus?: boolean;
  onSent: (conversationId: string) => void;
}) {
  const { me, meAs, unreadable, people } = useMessagesView();
  // An entry point may type the first line for them (`?text=`); it waits in the box until they send it.
  const params = useSearchParams();
  const [text, setText] = React.useState(() => params.get(START_TEXT_PARAM) ?? "");
  const [files, setFiles] = React.useState<File[]>([]);
  const [fileErrors, setFileErrors] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const fieldRef = React.useRef<HTMLTextAreaElement>(null);
  const photoRef = React.useRef<HTMLInputElement>(null);
  const pdfRef = React.useRef<HTMLInputElement>(null);
  const counterId = React.useId();
  const errorId = React.useId();

  React.useLayoutEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_FIELD_PX)}px`;
  }, [text]);

  React.useEffect(() => {
    if (autoFocus && window.matchMedia("(pointer: fine)").matches) fieldRef.current?.focus();
  }, [autoFocus]);

  const empty = !text.trim() && !files.length;
  const canSend = !unreadable && !sending && !empty;
  const showCount = text.length >= COUNT_FROM;

  const addFiles = (picked: FileList | null) => {
    if (!picked) return;
    const errs: string[] = [];
    const next = [...files];
    for (const f of Array.from(picked)) {
      const err = fileError(f);
      if (err) errs.push(err);
      else if (next.length >= FILES_MAX) {
        errs.push(`Attach at most ${FILES_MAX} files to one message.`);
        break;
      } else next.push(f);
    }
    setFiles(next);
    setFileErrors(errs);
  };

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    const r = await sendMessage({
      conversationId,
      create,
      from: { id: me, name: meAs.name },
      text,
      files,
      cards: [],
      context: pending,
      teamIds,
      policy: people.policy,
    });
    setSending(false);
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    setText("");
    setFiles([]);
    setFileErrors([]);
    setError(null);
    fieldRef.current?.focus();
    onSent(r.value.conversationId);
  };

  const describedBy = [showCount ? counterId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    // As the phone's approved composer (CL-070), on the page as the phone's: no line above it, round +
    // and Send at even ends, the field in the input fill with no outline until it is focused, Send quiet
    // until there is something to send and then the brand button.
    <div className="mx-auto flex w-full max-w-[720px] shrink-0 flex-col gap-3 px-6 pb-6 pt-4 md:px-12">
      {pendingLine && (
        <p className="w-fit max-w-full truncate rounded-full bg-bg-subtle px-4 py-1 text-md leading-md text-text-secondary">
          {pendingLine}
        </p>
      )}
      {files.length > 0 && (
        <ul role="list" aria-label="Attached" className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <Chip
              key={`${f.name}-${i}`}
              icon={f.type === "application/pdf" ? Pdf01Icon : Image01Icon}
              label={`${f.name} · ${sizeOf(f.size)}`}
              removeLabel={`Remove ${f.name}`}
              onRemove={() => setFiles((all) => all.filter((_, j) => j !== i))}
            />
          ))}
        </ul>
      )}
      {fileErrors.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1">
          {fileErrors.map((e, i) => (
            <li key={i} className="text-md leading-md text-text-error">
              {e}
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-3">
        <Menu
          label="Add to message"
          items={[
            { id: "photo", label: "Photo", icon: <Icon icon={Image01Icon} size={20} />, onSelect: () => photoRef.current?.click() },
            { id: "pdf", label: "PDF", icon: <Icon icon={Pdf01Icon} size={20} />, onSelect: () => pdfRef.current?.click() },
          ]}
          trigger={(props, { open }) => (
            <IconButton
              {...props}
              type="button"
              hierarchy="ghost"
              size="xl"
              aria-label="Add to message"
              title="Add a photo or PDF"
              disabled={unreadable}
              icon={<Icon icon={Add01Icon} size={20} />}
              className={cn("rounded-[var(--radius-full)]", open && "bg-bg-subtle text-text-primary")}
            />
          )}
        />
        <Textarea
          ref={fieldRef}
          rows={1}
          value={text}
          maxLength={TEXT_MAX}
          disabled={unreadable}
          onValueChange={(v) => {
            setText(v);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          aria-label={`Message to ${recipientName}`}
          aria-describedby={describedBy}
          placeholder="Write a message…"
          containerClassName="min-h-[44px] min-w-0 flex-1 border-[var(--color-input-bg)] bg-[var(--color-input-bg)] hover:border-[var(--color-input-bg)]"
          className="max-h-[200px] resize-none overflow-y-auto py-[var(--spacing-5)] max-md:min-h-[var(--touch-min)]"
        />
        {/* Nothing to send: a plain, quiet icon (aria-disabled, so it stays in the tab order); something
            to send: the brand button. */}
        <IconButton
          type="button"
          hierarchy={canSend ? "primary" : "ghost"}
          size="xl"
          aria-label={sending ? "Sending" : "Send"}
          aria-disabled={!canSend || undefined}
          icon={sending ? <Spinner size={20} /> : <Icon icon={SentIcon} size={22} />}
          className={cn(
            "rounded-[var(--radius-full)]",
            !canSend && "cursor-default text-[color:var(--color-icon-disabled)] hover:bg-transparent",
          )}
          onClick={() => {
            if (canSend) void send();
          }}
        />
      </div>
      {(showCount || error) && (
        <div className="flex items-start justify-between gap-4">
          {error ? (
            <p id={errorId} role="alert" className="text-md leading-md text-text-error">
              {error}
            </p>
          ) : (
            <span />
          )}
          {showCount && (
            <p
              id={counterId}
              className={cn("shrink-0 text-md tabular-nums leading-md", text.length >= TEXT_MAX ? "text-text-error" : "text-text-secondary")}
            >
              {text.length.toLocaleString("en-US")} / {TEXT_MAX.toLocaleString("en-US")}
            </p>
          )}
        </div>
      )}
      {/* + › Photo opens the photo picker, + › PDF the PDF picker. */}
      {[
        { ref: photoRef, accept: PHOTO_TYPES.join(",") },
        { ref: pdfRef, accept: "application/pdf" },
      ].map(({ ref, accept }) => (
        <input
          key={accept}
          ref={ref}
          type="file"
          accept={accept}
          multiple
          hidden
          tabIndex={-1}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      ))}
    </div>
  );
}
