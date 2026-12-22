"use client";

// Add FAQ (Figma 17488:223561 frames 07–09), opened by the header's "+ Add New FAQ": a new category
// with its questions. "Add Category *" ("Type a name"), then numbered question blocks, each with its
// answer; "+ Add Q&A" sits on the newest block and adds the next one once that block has its question
// and answer. The panel's dialog foot: Cancel · Save on the right, Save held with the first reason
// under it until the category has a name and at least one question is answered (every problem shows
// under its field after the first press). A block nobody typed in is left out on Save. Closing with
// anything typed asks first. A DS ModalFrame, a bottom sheet on a phone.

import * as React from "react";
import { Button, ConfirmDialog, ModalFrame, TextInput } from "@/components/ideeza";
import { CATEGORY_NAME_MAX, EMPTY_NEW_FAQ, EMPTY_QA, blankQa, hasProblems, heldWords, newFaqProblemsOf, type FaqRecord, type NewFaqDraft } from "@/lib/admin/faq";
import { cn } from "@/lib/utils";
import { HELD, LABEL, Problem, QaEditor, TAP } from "./qa-editor";

export function AddFaqDialog({ record, onSave, onClose }: { record: FaqRecord; onSave: (d: NewFaqDraft) => boolean; onClose: () => void }) {
  const ids = React.useId();
  const [draft, setDraft] = React.useState<NewFaqDraft>(EMPTY_NEW_FAQ);
  const [keys, setKeys] = React.useState<string[]>(() => [`${ids}-0`]);
  const [tried, setTried] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const nameId = `${ids}-name`;
  const problems = newFaqProblemsOf(record, draft);
  const held = heldWords(problems);
  const dirty = !!draft.name.trim() || draft.qas.some((q) => !blankQa(q));

  const close = () => (dirty ? setAsking(true) : onClose());
  const addQa = () => {
    setDraft((d) => ({ ...d, qas: [...d.qas, EMPTY_QA] }));
    setKeys((k) => [...k, `${ids}-${k.length}-${Date.now()}`]);
  };
  const save = () => {
    setTried(true);
    if (hasProblems(problems)) {
      if (problems.name) document.getElementById(nameId)?.focus();
      return;
    }
    if (!onSave(draft)) setFailed(true);
  };

  return (
    <>
      <ModalFrame
        open
        onClose={close}
        covered={asking}
        title="Add FAQ"
        size="sm"
        sheet
        footer={
          <div className="flex w-full flex-col items-end gap-3">
            <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={close}>
                Cancel
              </Button>
              <Button
                type="button"
                hierarchy="primary"
                size="md"
                className={cn(TAP, HELD)}
                aria-disabled={!!held || undefined}
                aria-describedby={held || failed ? `${ids}-held` : undefined}
                onClick={save}
              >
                Save
              </Button>
            </div>
            {(held || failed) && (
              <span id={`${ids}-held`} role={failed ? "alert" : undefined} className={cn("text-right text-sm leading-sm", failed ? "text-text-error" : "text-text-secondary")}>
                {failed ? "This browser’s storage is full, so the FAQ wasn’t saved." : held}
              </span>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <label htmlFor={nameId} className={LABEL}>
              Add Category<span className="text-text-brand">*</span>
            </label>
            <TextInput
              id={nameId}
              size="lg"
              autoFocus
              value={draft.name}
              maxLength={CATEGORY_NAME_MAX + 20}
              onValueChange={(name) => setDraft((d) => ({ ...d, name }))}
              placeholder="Type a name"
              invalid={tried && !!problems.name}
              aria-required
              aria-describedby={tried && problems.name ? `${nameId}-problem` : undefined}
              className={TAP}
            />
            {tried && problems.name && <Problem id={`${nameId}-problem`} text={problems.name} />}
          </div>
          {draft.qas.map((qa, i) => (
            <QaEditor
              key={keys[i]}
              number={i + 1}
              value={qa}
              onChange={(next) => setDraft((d) => ({ ...d, qas: d.qas.map((x, j) => (j === i ? next : x)) }))}
              problems={tried ? problems.qas[i] : null}
              fileId={`faq-new-${i + 1}`}
              addQa={i === draft.qas.length - 1 ? addQa : undefined}
            />
          ))}
        </div>
      </ModalFrame>
      <ConfirmDialog open={asking} title="Discard this FAQ?" confirmLabel="Discard" onConfirm={onClose} onCancel={() => setAsking(false)}>
        What you typed in Add FAQ isn’t saved and will be lost.
      </ConfirmDialog>
    </>
  );
}
