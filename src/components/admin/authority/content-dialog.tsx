"use client";

// Add New Authority Content / Edit Authority Content (Figma 2482:64091, frames 07–10): Question, Category and
// Description, then Cancel · Publish (Update when editing) — the panel's dialog, its foot on the right, a
// bottom sheet on a phone. The main button is held, with its reason in the DS Tooltip, until all three are
// filled (and, editing, something changed); a press while held says each problem under its field. Leaving
// with changes asks first.

import * as React from "react";
import { Alert02Icon } from "@hugeicons/core-free-icons";
import { Banner, Button, ConfirmDialog, ModalFrame, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  CATEGORIES,
  DESCRIPTION_MAX,
  EMPTY_CONTENT_FORM,
  QUESTION_MAX,
  formOf,
  formProblemsOf,
  heldReasonOf,
  sameForm,
  type CategoryId,
  type Content,
  type ContentForm,
} from "@/lib/admin/authority";
import { HeldButton, TAP } from "../stories/story-parts";

const CATEGORY_OPTIONS: SelectOption<CategoryId>[] = CATEGORIES.map((c) => ({ value: c.id, label: c.name }));

export function ContentDialog({
  rows,
  editing,
  onSubmit,
  onClose,
}: {
  rows: readonly Content[];
  /** The content being edited; null adds a new one. */
  editing: Content | null;
  /** False when the browser refused the write: the dialog stays open and says so. */
  onSubmit: (form: ContentForm) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const [start] = React.useState<ContentForm>(() => (editing ? formOf(editing) : EMPTY_CONTENT_FORM));
  const [form, setForm] = React.useState<ContentForm>(start);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);
  const questionRef = React.useRef<HTMLInputElement>(null);
  const problems = tried ? formProblemsOf(form, rows, editing?.id) : {};
  const held = heldReasonOf(form, rows, editing);
  const set = <K extends keyof ContentForm>(k: K, v: ContentForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const close = () => (sameForm(form, start) ? onClose() : setLeaving(true));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (held) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setFailed(!onSubmit(form));
  };

  return (
    <>
      <ModalFrame open onClose={close} covered={leaving} title={editing ? "Edit Authority Content" : "Add New Authority Content"} size="sm" sheet initialFocus={questionRef}>
        <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-8">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the content wasn&rsquo;t saved.</Banner>}
          <Field label="Question" htmlFor={`${id}-question`} error={problems.question} errorId={`${id}-question-err`}>
            <TextInput
              ref={questionRef}
              id={`${id}-question`}
              size="lg"
              value={form.question}
              onValueChange={(v) => set("question", v)}
              placeholder="Type question here"
              maxLength={QUESTION_MAX}
              autoComplete="off"
              invalid={!!problems.question}
              aria-invalid={!!problems.question || undefined}
              aria-required="true"
              aria-describedby={problems.question ? `${id}-question-err` : undefined}
              className={TAP}
            />
          </Field>
          <SelectMenu<CategoryId>
            id={`${id}-category`}
            label="Category"
            placeholder="Select the category"
            value={form.category}
            onChange={(v) => set("category", v)}
            options={CATEGORY_OPTIONS}
            error={problems.category}
          />
          <Field label="Description" htmlFor={`${id}-description`} error={problems.description} errorId={`${id}-description-err`}>
            <Textarea
              id={`${id}-description`}
              rows={5}
              value={form.description}
              onValueChange={(v) => set("description", v)}
              placeholder="Enter content description"
              maxLength={DESCRIPTION_MAX}
              invalid={!!problems.description}
              aria-invalid={!!problems.description || undefined}
              aria-required="true"
              aria-describedby={problems.description ? `${id}-description-err` : undefined}
            />
          </Field>
          <div className="flex w-full flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={close}>
              Cancel
            </Button>
            <HeldButton type="submit" hierarchy="primary" size="md" held={held}>
              {editing ? "Update" : "Publish"}
            </HeldButton>
          </div>
        </form>
      </ModalFrame>
      <ConfirmDialog
        open={leaving}
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        icon={Alert02Icon}
        onCancel={() => setLeaving(false)}
        onConfirm={() => {
          setLeaving(false);
          onClose();
        }}
      >
        {editing ? "What you changed here isn't kept." : "The content isn't published, and what you wrote is lost."}
      </ConfirmDialog>
    </>
  );
}
