"use client";

// "Add New Avatar" (Figma 601:14762, its menus 601:184754 / 601:185907, the file chosen 601:187035), in the
// panel's parts: a DS ModalFrame (a bottom sheet on a phone) with Choose Avatar Type and Choose Category
// (DS SelectMenu) and Upload Avatar — the Figma's two-part file field drawn by the DS TextInput: its prefix
// "Choose File", the file's name (placeholder "Upload Avatar") and the upload mark; then the 64 px round
// preview (DS Avatar) with its ✕ (DS IconButton) to take the picture off. The file field keeps its label
// "Upload Avatar" once a file is chosen (the Figma renamed it "Icon" in one frame). The picture is resized
// in this browser (Prototype only); its file name without the extension becomes the avatar's name. Cancel ·
// Add Now at the foot, Add Now held — still focusable — with its reason; leaving with something chosen asks
// first.

import * as React from "react";
import { Alert02Icon, Cancel01Icon, Upload04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Banner, Button, ConfirmDialog, IconButton, ModalFrame, SelectMenu, TextInput, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  AVATAR_ACCEPT,
  AVATAR_TYPES,
  AVATAR_TYPE_WORD,
  CATEGORIES,
  CATEGORY_WORD,
  EMPTY_AVATAR_FORM,
  avatarProblemsOf,
  fileProblemOf,
  type AvatarCategory,
  type AvatarField,
  type AvatarForm,
  type AvatarType,
} from "@/lib/admin/avatars";
import { cn } from "@/lib/utils";
import { resizeAvatar } from "./avatar-file";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

const TYPE_OPTIONS: SelectOption<AvatarType>[] = AVATAR_TYPES.map((t) => ({ value: t, label: AVATAR_TYPE_WORD[t] }));
const CATEGORY_OPTIONS: SelectOption<AvatarCategory>[] = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_WORD[c] }));

export function AddAvatarDialog({ onAdd, onClose }: { onAdd: (form: AvatarForm) => boolean; onClose: () => void }) {
  const id = React.useId();
  const [form, setForm] = React.useState<AvatarForm>(EMPTY_AVATAR_FORM);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [reading, setReading] = React.useState(false);
  const [fileProblem, setFileProblem] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const chooseRef = React.useRef<HTMLInputElement>(null);
  const problems = avatarProblemsOf(form);
  const ok = Object.keys(problems).length === 0 && !reading;
  const shown = (k: AvatarField) => (tried ? problems[k] : undefined);
  const held = reading ? "The picture is still being read." : !ok ? (Object.values(problems).find(Boolean) ?? null) : null;
  const dirty = !!(form.type || form.category || form.file);
  const fileError = fileProblem ?? shown("file");

  const close = () => (dirty ? setLeaving(true) : onClose());

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const problem = fileProblemOf(file);
    if (problem) {
      setFileProblem(problem);
      return;
    }
    setFileProblem(null);
    setReading(true);
    const src = await resizeAvatar(file);
    setReading(false);
    if (!src) {
      setFileProblem("That picture couldn't be read. Choose another one.");
      return;
    }
    setForm((f) => ({ ...f, file: { fileName: file.name, src } }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) return;
    if (!onAdd(form)) setFailed(true);
  };

  return (
    <>
      <ModalFrame open onClose={close} covered={leaving} title="Add New Avatar" size="sm" sheet>
        <form onSubmit={submit} noValidate className="flex flex-col gap-8">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the avatar wasn&rsquo;t saved. Try a smaller picture.</Banner>}
          <SelectMenu<AvatarType>
            id={`${id}-type`}
            label="Choose Avatar Type"
            placeholder="Select Type"
            value={form.type}
            onChange={(type) => setForm((f) => ({ ...f, type }))}
            options={TYPE_OPTIONS}
            error={shown("type")}
          />
          <SelectMenu<AvatarCategory>
            id={`${id}-category`}
            label="Choose Category"
            placeholder="Select Category"
            value={form.category}
            onChange={(category) => setForm((f) => ({ ...f, category }))}
            options={CATEGORY_OPTIONS}
            error={shown("category")}
          />
          <Field label="Upload Avatar" htmlFor={`${id}-file`} error={fileError} errorId={`${id}-file-err`}>
            <input
              ref={inputRef}
              type="file"
              accept={AVATAR_ACCEPT}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <TextInput
              ref={chooseRef}
              id={`${id}-file`}
              size="lg"
              readOnly
              prefixText="Choose File"
              value={reading ? "Reading the picture…" : (form.file?.fileName ?? "")}
              placeholder="Upload Avatar"
              suffix={<Icon icon={Upload04Icon} size={20} />}
              invalid={!!fileError}
              aria-invalid={!!fileError || undefined}
              aria-describedby={fileError ? `${id}-file-err` : undefined}
              className="cursor-pointer"
              containerClassName={TAP}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
            />
            {form.file && (
              <span className="relative mt-4 inline-flex w-fit">
                <Avatar src={form.file.src} initials="A" size="xl" label="The chosen picture" className="border-2 border-solid border-border-brand" />
                <IconButton
                  type="button"
                  hierarchy="primary"
                  size="sm"
                  aria-label="Take the picture off"
                  className="absolute -right-4 -top-4 rounded-full"
                  icon={<Icon icon={Cancel01Icon} size={16} />}
                  onClick={() => {
                    setForm((f) => ({ ...f, file: null }));
                    chooseRef.current?.focus();
                  }}
                />
              </span>
            )}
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
                Add Now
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
        title="Discard this avatar?"
        confirmLabel="Discard"
        cancelLabel="Keep adding"
        icon={Alert02Icon}
        onCancel={() => setLeaving(false)}
        onConfirm={() => {
          setLeaving(false);
          onClose();
        }}
      >
        What you chose here isn&apos;t kept.
      </ConfirmDialog>
    </>
  );
}
