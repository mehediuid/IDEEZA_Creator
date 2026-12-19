"use client";

// Add new account (Figma Super Admin V2 › Add New Journal Entry › "Add New Chart of accounts", JE-11),
// opened from an entry form's account field ("Add new account" in its list): Account name (the Figma's
// "Account Type Name *"), Detail Type (what kind of account it is) and an optional Description, in a DS
// ModalFrame with Cancel · Add account. The errors show after the first try; the new account goes into
// the chart (this browser, Prototype only) with the next free code and its kind's first Detail Type and
// Account Type (Chart of Accounts can change them), and the field that opened the dialog picks it.

import * as React from "react";
import { Banner, Button, ModalFrame, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  ACCOUNT_DESCRIPTION_MAX,
  ACCOUNT_KINDS,
  ACCOUNT_NAME_MAX,
  EMPTY_KIND_FORM,
  accountOfKind,
  kindFormErrorsOf,
  type AccountKind,
  type KindForm,
} from "@/lib/admin/accounts";
import { cn } from "@/lib/utils";
import { useToday } from "../../dashboard/period";
import { useAccounts } from "./use-journal";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
const KIND_OPTIONS: SelectOption<AccountKind>[] = ACCOUNT_KINDS.map((k) => ({ value: k, label: k }));

export function AddAccountDialog({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (name: string) => void }) {
  // A fresh form each time it opens (the body below mounts with it).
  if (!open) return null;
  return <AccountDialogBody onClose={onClose} onAdded={onAdded} />;
}

function AccountDialogBody({ onClose, onAdded }: { onClose: () => void; onAdded: (name: string) => void }) {
  const { chart, types, save } = useAccounts();
  const today = useToday();
  const [form, setForm] = React.useState<KindForm>(EMPTY_KIND_FORM);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const errors = kindFormErrorsOf(form, chart ?? []);
  const ok = !Object.keys(errors).length;
  const show = <K extends keyof KindForm>(k: K) => (tried ? errors[k] : undefined);
  const set = <K extends keyof KindForm>(k: K, v: KindForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok || !form.kind) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const name = form.name.trim();
    if (!chart || !types || !today || !save(accountOfKind(name, form.kind, form.description, chart, types, today))) {
      setFailed(true);
      return;
    }
    onAdded(name);
  };

  const nameErr = show("name");
  const descErr = show("description");

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Add new account"
      size="sm"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} hierarchy="primary" size="md" className={cn(TAP, HELD)} aria-disabled={(tried && !ok) || undefined}>
            Add account
          </Button>
        </div>
      }
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the account wasn&rsquo;t added.</Banner>}
        <Field label="Account name" htmlFor={`${id}-name`} error={nameErr} errorId={`${id}-name-err`}>
          <TextInput
            id={`${id}-name`}
            size="lg"
            value={form.name}
            onValueChange={(v) => set("name", v)}
            placeholder="e.g. Office rent"
            maxLength={ACCOUNT_NAME_MAX + 10}
            autoComplete="off"
            required
            invalid={!!nameErr}
            aria-invalid={!!nameErr || undefined}
            aria-describedby={nameErr ? `${id}-name-err` : undefined}
          />
        </Field>
        <SelectMenu<AccountKind>
          id={`${id}-kind`}
          label="Detail Type"
          placeholder="Pick what kind of account it is"
          value={form.kind}
          onChange={(v) => set("kind", v)}
          options={KIND_OPTIONS}
          error={show("kind")}
        />
        <Field
          label="Description"
          htmlFor={`${id}-desc`}
          error={descErr}
          errorId={`${id}-desc-err`}
          hint={`Optional. Up to ${ACCOUNT_DESCRIPTION_MAX} characters.`}
          hintId={`${id}-desc-hint`}
        >
          <Textarea
            id={`${id}-desc`}
            value={form.description}
            onValueChange={(v) => set("description", v)}
            placeholder="What the account holds"
            rows={4}
            invalid={!!descErr}
            aria-invalid={!!descErr || undefined}
            aria-describedby={descErr ? `${id}-desc-err` : `${id}-desc-hint`}
          />
        </Field>
      </form>
    </ModalFrame>
  );
}
