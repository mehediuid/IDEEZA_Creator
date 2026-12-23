"use client";

// "Send New Notification" (Figma 560:60081, its menus 560:127405 / 564:23125, the new type 638:10285) and
// Edit (the same dialog filled, its button "Save"), in the panel's parts: a DS ModalFrame (a bottom sheet
// on a phone) with the Invite user dialog's fields.
// - Subject* (DS TextInput), User Type* and Notification Type* (DS SelectMenu), Description (DS Textarea,
//   optional), then Cancel · Send at the foot, Send held — still focusable — with the first reason under it;
//   after a press every field says its own problem.
// - "+ Add new Type": the DS SelectMenu holds options only (no action row inside its list), so the Figma's
//   action row sits right under the field as a DS ghost button; it turns into the "Add new Type" field
//   with Save, and the new type is kept and picked.
// - Leaving with changes asks first (Cancel, ✕, Escape).

import * as React from "react";
import { Alert02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ConfirmDialog, ModalFrame, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  AUDIENCES,
  AUDIENCE_WORD,
  DESCRIPTION_MAX,
  SUBJECT_MAX,
  TYPE_NAME_MAX,
  firstProblemOf,
  formProblemsOf,
  sameForm,
  typeProblemOf,
  type Audience,
  type FormField,
  type NoticeType,
  type NotificationForm,
} from "@/lib/admin/notification";
import { cn } from "@/lib/utils";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read (the Invite user dialog's). */
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

const AUDIENCE_OPTIONS: SelectOption<Audience>[] = AUDIENCES.map((a) => ({ value: a, label: AUDIENCE_WORD[a] }));

export function NotificationDialog({
  mode,
  initial,
  types,
  onAddType,
  onSubmit,
  onClose,
}: {
  mode: "send" | "edit";
  initial: NotificationForm;
  types: readonly NoticeType[];
  /** Keeps a new type; its id, or null when the browser refused the write. */
  onAddType: (name: string) => string | null;
  /** False when the browser refused the write: the dialog stays open and says so. */
  onSubmit: (form: NotificationForm) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const [form, setForm] = React.useState<NotificationForm>(initial);
  const [touched, setTouched] = React.useState<Partial<Record<FormField, boolean>>>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const problems = formProblemsOf(form, types);
  const ok = !firstProblemOf(problems);
  const shown = (k: FormField) => (tried || touched[k] ? problems[k] : undefined);
  const set = <K extends keyof NotificationForm>(k: K, v: NotificationForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const touch = (k: FormField) => setTouched((t) => ({ ...t, [k]: true }));
  const held = !ok ? (Object.entries(problems).find(([k]) => !shown(k as FormField))?.[1] ?? null) : null;
  const dirty = !sameForm(form, initial);
  const formRef = React.useRef<HTMLFormElement>(null);

  const close = () => (dirty ? setLeaving(true) : onClose());
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!onSubmit(form)) setFailed(true);
  };

  const typeOptions: SelectOption[] = types.map((t) => ({ value: t.id, label: t.name }));

  return (
    <>
      <ModalFrame open onClose={close} covered={leaving} title={mode === "send" ? "Send New Notification" : "Edit Notification"} size="sm" sheet>
        <form ref={formRef} id={`${id}-form`} onSubmit={submit} noValidate className="flex flex-col gap-8">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the notification wasn&rsquo;t saved.</Banner>}
          <Field label="Subject*" htmlFor={`${id}-subject`} error={shown("subject")} errorId={`${id}-subject-err`}>
            <TextInput
              id={`${id}-subject`}
              size="lg"
              value={form.subject}
              onValueChange={(v) => set("subject", v)}
              onBlur={() => touch("subject")}
              placeholder="Type a subject"
              maxLength={SUBJECT_MAX}
              autoComplete="off"
              invalid={!!shown("subject")}
              aria-invalid={!!shown("subject") || undefined}
              aria-describedby={shown("subject") ? `${id}-subject-err` : undefined}
            />
          </Field>
          <SelectMenu<Audience>
            id={`${id}-audience`}
            label="User Type*"
            placeholder="Select user type"
            value={form.audience}
            onChange={(v) => {
              set("audience", v);
              touch("audience");
            }}
            options={AUDIENCE_OPTIONS}
            error={shown("audience")}
          />
          <div className="flex flex-col gap-3">
            <SelectMenu
              id={`${id}-type`}
              label="Notification Type*"
              placeholder="Select Notification type"
              value={form.type}
              onChange={(v) => {
                set("type", v);
                touch("type");
              }}
              options={typeOptions}
              error={shown("type")}
            />
            <AddType
              types={types}
              onAdd={(name) => {
                const added = onAddType(name);
                if (added) {
                  set("type", added);
                  touch("type");
                }
                return !!added;
              }}
            />
          </div>
          <Field label="Description" htmlFor={`${id}-description`} error={shown("description")} errorId={`${id}-description-err`}>
            <Textarea
              id={`${id}-description`}
              rows={6}
              value={form.description}
              onValueChange={(v) => set("description", v)}
              onBlur={() => touch("description")}
              placeholder="Write here"
              maxLength={DESCRIPTION_MAX}
              invalid={!!shown("description")}
              aria-invalid={!!shown("description") || undefined}
              aria-describedby={shown("description") ? `${id}-description-err` : undefined}
            />
          </Field>
          <div className="flex flex-col items-end gap-3">
            <div className="flex w-full flex-wrap items-center justify-end gap-6">
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                hierarchy="primary"
                size="md"
                className={cn(TAP, HELD)}
                aria-disabled={!ok || undefined}
                aria-describedby={held ? `${id}-reason` : undefined}
              >
                {mode === "send" ? "Send" : "Save"}
              </Button>
            </div>
            {held && (
              <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
                {held}
              </span>
            )}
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
        {mode === "send" ? "The notification isn't sent, and what you wrote is lost." : "What you changed here isn't kept."}
      </ConfirmDialog>
    </>
  );
}

/** "+ Add new Type", then the "Add new Type" field with Save (Enter saves, Escape puts the row back). */
function AddType({ types, onAdd }: { types: readonly NoticeType[]; onAdd: (name: string) => boolean }) {
  const id = React.useId();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const problem = typeProblemOf(name, types);

  React.useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const save = () => {
    setTried(true);
    if (problem) return;
    if (onAdd(name)) {
      setOpen(false);
      setName("");
      setTried(false);
    }
  };

  if (!open) {
    return (
      <Button
        type="button"
        hierarchy="ghost"
        size="sm"
        className={cn("self-start", TAP)}
        iconLeading={<Icon icon={PlusSignIcon} size={16} />}
        onClick={() => setOpen(true)}
      >
        Add new Type
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-4">
        <TextInput
          ref={inputRef}
          id={`${id}-name`}
          size="md"
          value={name}
          onValueChange={setName}
          placeholder="Add new Type"
          maxLength={TYPE_NAME_MAX}
          aria-label="Name of the new notification type"
          autoComplete="off"
          invalid={tried && !!problem}
          aria-invalid={(tried && !!problem) || undefined}
          aria-describedby={tried && problem ? `${id}-err` : undefined}
          containerClassName="min-w-0 flex-1"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              save();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
              setName("");
              setTried(false);
            }
          }}
        />
        <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={save}>
          Save
        </Button>
      </div>
      {tried && problem && (
        <span id={`${id}-err`} role="alert" className="text-sm leading-sm text-text-error">
          {problem}
        </span>
      )}
    </div>
  );
}
