"use client";

// Update status (Figma 1819:13411 › Update status popup): "Want to change the status?", the Update
// Status select (In progress · Complete · Pending · Ignored, the one spelling), Cancel · Save. Save is
// held, with its reason, until another status is picked; the change says itself in the shared toast with
// Undo (the record as it was). A full browser says so and keeps the dialog open.

import * as React from "react";
import { Button, ModalFrame, SelectMenu } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { STATUSES, STATUS_WORD, statusToast, withStatus, type Feedback, type FeedbackStatus, type FeedbackStore } from "@/lib/admin/feedback";
import { cn } from "@/lib/utils";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const OPTIONS = STATUSES.map((s) => ({ value: s, label: STATUS_WORD[s] }));

export function StatusDialog({
  f,
  store,
  update,
  restore,
  onClose,
}: {
  f: Feedback;
  store: FeedbackStore;
  update: (change: (s: FeedbackStore) => FeedbackStore) => boolean;
  restore: (s: FeedbackStore) => boolean;
  onClose: () => void;
}) {
  const toast = usePostToast();
  const ids = React.useId();
  const [to, setTo] = React.useState<FeedbackStatus>(f.status);
  const [failed, setFailed] = React.useState(false);
  const held = to === f.status ? `It is ${STATUS_WORD[f.status]} now. Pick another status to save.` : null;
  const save = () => {
    if (held) return;
    const before = store;
    if (!update((s) => withStatus(s, f.id, to))) {
      setFailed(true);
      return;
    }
    toast(statusToast(f, to), () => restore(before));
    onClose();
  };
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Want to change the status?"
      size="xs"
      sheet
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={cn(TAP, "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]")}
              aria-disabled={!!held || undefined}
              aria-describedby={held ? `${ids}-held` : undefined}
              onClick={save}
            >
              Save
            </Button>
          </div>
          {(held || failed) && (
            <span id={`${ids}-held`} role={failed ? "alert" : undefined} className={cn("w-full text-right text-sm leading-sm", failed ? "text-text-error" : "text-text-secondary")}>
              {failed ? "This browser’s storage is full, so the status wasn’t saved." : held}
            </span>
          )}
        </div>
      }
    >
      <SelectMenu<FeedbackStatus> id={`${ids}-status`} label="Update Status" placeholder="Choose a status" value={to} options={OPTIONS} onChange={setTo} />
    </ModalFrame>
  );
}
