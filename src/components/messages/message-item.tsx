"use client";

// One message in the timeline (spec §6): the bubble (mine right, others left,
// both on the same fill — the side tells them apart, as on the phone, CL-070),
// with its time inside it under the text and, on mine, Sent ✓ · Seen ✓✓; the
// group's last bubble points at its sender. Then its photos, PDFs and project
// cards, "Message deleted", and the scam hint under a risky message I
// received. ⋯ holds Edit · Delete on my own message within its 15 minutes and
// Report message on someone else's; Edit opens in place with Save and Cancel.
// A message you reported stays readable to you as it was when you reported it
// (settings spec §5.10), even after its sender edits or deletes it.

import * as React from "react";
import { Alert02Icon, MoreHorizontalIcon, Tick02Icon, TickDouble02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ConfirmDialog, Textarea } from "@/components/ideeza";
import { deleteMessage, editMessage } from "@/lib/messages/actions";
import { isRisky, RISK_NOTE } from "@/lib/messages/risk";
import { canEdit, clockOf, reportEvidenceOf } from "@/lib/messages/rules";
import { useDates } from "@/lib/settings/use-dates";
import { TEXT_MAX, type MessageEntry } from "@/lib/messages/types";
import { cn } from "@/lib/utils";
import { ProjectCard } from "./context-card";
import { MenuButton, type MenuItem } from "./menu";
import { MessageFiles } from "./message-files";
import { useMessagesView } from "./messages-context";

const TAP = "max-md:min-h-[var(--touch-min)]";

/** A bubble: DS Body 14/20 on the raised fill, radius 2xl; the group's last one draws its corner
 *  by the sender small (it points at them). */
export function bubbleClass(mine: boolean, tail: boolean): string {
  return cn(
    "flex flex-col gap-1 whitespace-pre-wrap break-words rounded-[var(--radius-2xl)] bg-bg-subtle px-6 pb-3 pt-4 text-md leading-md text-text-primary [overflow-wrap:anywhere]",
    tail && (mine ? "rounded-br-[var(--radius-sm)]" : "rounded-bl-[var(--radius-sm)]"),
  );
}

/** What a message carries under its text: its time and, on mine, Sent or Seen (`words` is what
 *  the ticks say to a screen reader: "Seen by Mira"). */
export type Stamp = { at: number; status: "sent" | "seen" | null; words: string };

function StampBody({ stamp, edited }: { stamp: Stamp; edited: boolean }) {
  const { locale } = useDates();
  return (
    <>
      {edited && <span>Edited</span>}
      <time dateTime={new Date(stamp.at).toISOString()}>{clockOf(stamp.at, locale)}</time>
      {stamp.status && (
        <span
          className={cn(
            "inline-flex items-center",
            stamp.status === "seen" ? "text-[color:var(--color-icon-brand)]" : "text-[color:var(--color-icon-secondary)]",
          )}
        >
          <Icon icon={stamp.status === "seen" ? TickDouble02Icon : Tick02Icon} size={14} />
          <span className="sr-only">{stamp.words}</span>
        </span>
      )}
    </>
  );
}

function Editor({ entry, onDone }: { entry: MessageEntry; onDone: () => void }) {
  const { me } = useMessagesView();
  const [text, setText] = React.useState(entry.text);
  const [error, setError] = React.useState<string | null>(null);
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const errorId = React.useId();

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const save = () => {
    const r = editMessage(entry.id, me, text);
    if (r.ok) onDone();
    else setError(r.reason);
  };

  return (
    <div className="flex w-[min(560px,100%)] flex-col gap-3">
      <Textarea
        ref={ref}
        rows={3}
        value={text}
        maxLength={TEXT_MAX}
        aria-label="Edit message"
        aria-describedby={error ? errorId : undefined}
        invalid={!!error}
        onValueChange={(v) => {
          setText(v);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onDone();
          } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            save();
          }
        }}
      />
      {error && (
        <p id={errorId} role="alert" className="text-md leading-md text-text-error">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <Button type="button" hierarchy="secondary" size="lg" className={TAP} onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" hierarchy="primary" size="lg" className={TAP} disabled={!text.trim()} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}

export function MessageItem({
  entry,
  mine,
  tail = true,
  stamp,
  readOnly,
  onReport,
}: {
  entry: MessageEntry;
  mine: boolean;
  /** The group's last message: its bubble points at the sender. */
  tail?: boolean;
  /** Its time and, on mine, Sent / Seen. */
  stamp: Stamp;
  /** No actions at all (a conversation the reader can't write in). */
  readOnly: boolean;
  onReport: (entryId: string) => void;
}) {
  const { me, now, data, people } = useMessagesView();
  const [editing, setEditing] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const rowRef = React.useRef<HTMLDivElement>(null);
  const wasEditing = React.useRef(false);
  const deleted = entry.deletedAt !== undefined;
  const editable = !readOnly && canEdit(entry, me, now);
  const evidence = mine ? null : reportEvidenceOf(data, entry.id, me);
  const changedSince = !!evidence && !deleted && evidence.text !== entry.text;
  const edited = !deleted && entry.editedAt !== undefined;
  // A message with no text bubble (photos only, or deleted) keeps its time under it.
  const hasBubble = deleted ? !!evidence?.text : !!entry.text;

  const items: MenuItem[] = editable
    ? [
        { id: "edit", label: "Edit", onSelect: () => setEditing(true) },
        { id: "delete", label: "Delete", danger: true, onSelect: () => setConfirming(true) },
      ]
    : !readOnly && !mine && !deleted
      ? [{ id: "report", label: "Report message", onSelect: () => onReport(entry.id) }]
      : [];

  // The editor took the row's place; when it closes, the keyboard goes back to ⋯.
  React.useEffect(() => {
    if (editing) wasEditing.current = true;
    else if (wasEditing.current) {
      wasEditing.current = false;
      rowRef.current?.querySelector<HTMLElement>('button[aria-haspopup="menu"]')?.focus();
    }
  }, [editing]);

  if (editing) {
    return (
      <div className={cn("flex w-full", mine ? "justify-end" : "justify-start")}>
        <Editor entry={entry} onDone={() => setEditing(false)} />
      </div>
    );
  }

  return (
    <div ref={rowRef} className={cn("group/msg flex w-full items-start gap-2", mine ? "flex-row-reverse" : "flex-row")}>
      <div className={cn("flex min-w-0 max-w-[min(520px,85%)] flex-col md:max-w-[min(520px,75%)] gap-2", mine ? "items-end" : "items-start")}>
        {deleted && evidence ? (
          <>
            {evidence.text && (
              <p className={bubbleClass(mine, tail)}>
                {evidence.text}
                <span className="flex items-center justify-end gap-2 whitespace-nowrap text-xs leading-xs text-text-tertiary">
                  <StampBody stamp={stamp} edited={false} />
                </span>
              </p>
            )}
            <MessageFiles files={evidence.files} mine={false} />
          </>
        ) : deleted ? (
          <p className="rounded-[var(--radius-2xl)] border border-dashed border-border px-6 py-4 text-md leading-md text-text-tertiary">
            Message deleted
          </p>
        ) : (
          entry.text && (
            <p className={bubbleClass(mine, tail)}>
              {entry.text}
              <span className="flex items-center justify-end gap-2 whitespace-nowrap text-xs leading-xs text-text-tertiary">
                <StampBody stamp={stamp} edited={edited} />
              </span>
            </p>
          )
        )}
        {!deleted && <MessageFiles files={entry.files} mine={mine} />}
        {!deleted && entry.cards.map((c) => <ProjectCard key={c.projectId} projectId={c.projectId} name={c.name} />)}
        {!hasBubble && (
          <p className="inline-flex items-center gap-2 px-1 text-xs leading-xs text-text-tertiary">
            <StampBody stamp={stamp} edited={edited} />
          </p>
        )}
        {evidence && (
          <div className="flex max-w-[62ch] flex-col gap-1 px-1 text-md leading-md text-text-secondary">
            <p>
              {deleted
                ? `${people.nameOf(entry.from)} deleted this message. You still see it because you reported it; it's kept with your report.`
                : changedSince
                  ? "You reported this message before it was edited. Your report keeps it as it was:"
                  : "You reported this message."}
            </p>
            {changedSince && evidence.text && (
              <p className="whitespace-pre-wrap break-words border-l-2 border-solid border-border pl-3 text-text-primary [overflow-wrap:anywhere]">
                {evidence.text}
              </p>
            )}
          </div>
        )}
        {!mine && !deleted && isRisky(entry.text) && (
          <p className="flex max-w-[62ch] items-start gap-2 px-1 text-md leading-md text-text-warning">
            <Icon icon={Alert02Icon} size={16} className="mt-1 shrink-0" />
            <span>{RISK_NOTE}</span>
          </p>
        )}
        {error && (
          <p role="alert" className="px-1 text-md leading-md text-text-error">
            {error}
          </p>
        )}
      </div>
      {items.length > 0 && (
        <MenuButton
          label={mine ? "Actions for your message" : "Actions for this message"}
          align={mine ? "end" : "start"}
          items={items}
          trigger={<Icon icon={MoreHorizontalIcon} size={18} />}
          className="mt-2 max-md:mt-0 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/msg:opacity-100 [@media(hover:hover)]:group-focus-within/msg:opacity-100 aria-expanded:opacity-100"
        />
      )}
      {confirming && (
        <ConfirmDialog
          open
          title="Delete this message?"
          confirmLabel="Delete"
          onCancel={() => setConfirming(false)}
          onConfirm={() => void (async () => {
            setConfirming(false);
            const r = await deleteMessage(entry.id, me);
            setError(r.ok ? null : r.reason);
            // ⋯ went with the message's content: the keyboard lands on the timeline.
            if (r.ok) rowRef.current?.closest<HTMLElement>('[role="log"]')?.focus({ preventScroll: true });
          })()}
        >
          <p className="text-md leading-md text-text-secondary">It shows as &quot;Message deleted&quot; for everyone in this conversation.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
