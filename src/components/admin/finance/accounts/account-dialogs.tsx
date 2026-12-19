"use client";

// Chart of Accounts' dialogs (Figma Super Admin V2 › Chart of Accounts), in the panel's parts:
// - Create New Account (11432:31277 … 33684): Account Name *, Code (suggested from the Detail Type,
//   editable, empty takes the next free one), Account Type * (the Journal's pick field with "Add New" at
//   its foot; an added type picked shows Edit beside it, the Figma's pencil), Detail Type * (only those
//   that fit the type), Description Detail *, Opening Balance, Opening Date (today), Is Enabled (on).
// - Add New Account Type (11432:31829 … 32000), and the same dialog as Edit Account Type: Account Type
//   Name *, Detail Type *, Description Detail. It takes the Create dialog's place (one dialog at a time,
//   as drawn) and hands back to it with the new type picked.
// - Edit Account (11432:33341): Account Name (locked, with why, when the books record under it), Code,
//   Account Type (types on its side of the books), Description Detail (Optional), Is Enabled (locked on,
//   with why, for an account the books record to by themselves).
// The errors are the Figma's "This field is required" (and the chart's own checks), shown after the
// first try with the first wrong field focused; the main button is held then, with the reason under it.

import * as React from "react";
import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ModalFrame, SelectMenu, TextInput, Textarea, Toggle, type SelectOption } from "@/components/ideeza";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import {
  ACCOUNT_DESCRIPTION_MAX,
  ACCOUNT_NAME_MAX,
  DETAIL_TYPES,
  EMPTY_TYPE_FORM,
  KEEP_ENABLED,
  TYPE_NAME_MAX,
  accountErrorsOf,
  accountOfForm,
  classOfDetail,
  classOfType,
  detailsForType,
  editFormOf,
  editedAccountOf,
  emptyAccountForm,
  lockedNameWhy,
  suggestedCodeOf,
  typeErrorsOf,
  typeIdOf,
  typeOfForm,
  typesForAccount,
  type Account,
  type AccountForm,
  type AccountType,
  type AccountsStore,
  type TypeForm,
} from "@/lib/admin/accounts";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { PickField } from "../journal/pick-field";
import { useAccounts } from "../journal/use-journal";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
const STORAGE_FULL = "This browser’s storage is full, so the change wasn’t saved.";
const DESCRIPTION_PLACEHOLDER = "Enter the description details here";

/** Move focus to the first field marked wrong, once it is drawn. */
function focusFirstWrong(form: HTMLFormElement | null) {
  window.requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}

/** Cancel and the main button on the right; held, the reason under them. */
function Foot({ formId, label, held, heldId, onCancel }: { formId: string; label: string; held: string | null; heldId: string; onCancel: () => void }) {
  return (
    <div className="ml-auto flex flex-col items-end gap-3">
      <div className="flex flex-wrap items-center justify-end gap-6">
        <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          form={formId}
          hierarchy="primary"
          size="md"
          className={cn(TAP, HELD)}
          aria-disabled={held ? true : undefined}
          aria-describedby={held ? heldId : undefined}
        >
          {label}
        </Button>
      </div>
      {held && (
        <span id={heldId} className="text-right text-sm leading-sm text-text-secondary">
          {held}
        </span>
      )}
    </div>
  );
}

const heldWords = (n: number) => (n === 1 ? "One field needs a change: it is marked above." : `${n} fields need a change: they are marked above.`);

/** Is Enabled: the label and the switch on one row (as drawn), what it means under them. */
function EnabledRow({ checked, onChange, locked }: { checked: boolean; onChange: (v: boolean) => void; locked?: string }) {
  const hintId = React.useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-6">
        <span className="text-md leading-md text-[color:var(--color-input-label)]" aria-hidden>
          Is Enabled
        </span>
        <Toggle checked={checked} onChange={() => onChange(!checked)} disabled={!!locked} aria-label="Is Enabled" />
      </div>
      <span id={hintId} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
        {locked ?? (checked ? "Offered in new entries." : "Disabled: kept with its history, not offered in new entries.")}
      </span>
    </div>
  );
}

// ── Create New Account, with Add New Account Type in its place ───────────────

export type Created = { account: Account; before: AccountsStore };

/** Create New Account and the type dialog it opens. `onDone`: the account was saved (the record before it,
 *  for Undo); `onTypeSaved`: a type was added or changed (said in a toast). */
export function CreateAccountFlow({
  today,
  onClose,
  onDone,
  onTypeSaved,
}: {
  today: DayKey;
  onClose: () => void;
  onDone: (c: Created) => void;
  onTypeSaved: (t: AccountType, added: boolean) => void;
}) {
  const { store, chart, types, save, saveType } = useAccounts();
  const [form, setForm] = React.useState<AccountForm>(() => emptyAccountForm(today));
  const [suggested, setSuggested] = React.useState<string | null>(null);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  /** The type dialog in the Create dialog's place: a new type (null) or an added one to edit. */
  const [typeDialog, setTypeDialog] = React.useState<{ editing: AccountType | null } | null>(null);
  const id = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);

  if (!store || !chart || !types) return null;

  const errors = accountErrorsOf(form, { chart, types, today });
  const wrong = Object.keys(errors).length;
  const show = (k: keyof AccountForm) => (tried ? errors[k] : undefined);
  const picked = types.find((t) => t.id === form.type) ?? null;

  /** A Detail Type picked: the Code follows it unless the admin typed one of their own. */
  const withDetail = (f: AccountForm, detail: string | null): AccountForm => {
    const next = suggestedCodeOf(detail, chart);
    return { ...f, detail, code: f.code.trim() === "" || f.code === suggested ? (next ?? "") : f.code };
  };
  const apply = (f: AccountForm) => {
    setForm(f);
    setSuggested(suggestedCodeOf(f.detail, chart));
  };
  const pickType = (t: AccountType) => {
    // No Detail Type yet: the type's own is picked with it; one that doesn't fit the type goes.
    if (!form.detail) apply(withDetail({ ...form, type: t.id }, t.detail));
    else if (!detailsForType(t).includes(form.detail)) apply(withDetail({ ...form, type: t.id }, null));
    else setForm({ ...form, type: t.id });
  };
  const set = <K extends keyof AccountForm>(k: K, v: AccountForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setFailed(false);
    if (wrong) return focusFirstWrong(formRef.current);
    const account = accountOfForm(form, chart);
    const before = store;
    if (!save(account)) return setFailed(true);
    onDone({ account, before });
  };

  if (typeDialog) {
    return (
      <TypeDialog
        editing={typeDialog.editing}
        inUse={!!typeDialog.editing && chart.some((a) => a.type === typeDialog.editing?.id)}
        types={types}
        onCancel={() => setTypeDialog(null)}
        onSave={(t) => {
          const added = !typeDialog.editing;
          if (!saveType(t)) return false;
          setTypeDialog(null);
          // Back in Create with the type picked (a Detail Type that doesn't fit it goes).
          pickType(t);
          onTypeSaved(t, added);
          return true;
        }}
      />
    );
  }

  const nameErr = show("name");
  const codeErr = show("code");
  const descErr = show("description");
  const balanceErr = show("openingBalance");
  const dateErr = show("openedOn");
  const typeOptions = types.map((t) => ({ value: t.id, label: t.name }));
  const detailOptions: SelectOption[] = detailsForType(picked).map((d) => ({ value: d, label: d }));

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Create New Account"
      size="sm"
      sheet
      footer={<Foot formId={`${id}-form`} label="Create" held={tried && wrong ? heldWords(wrong) : null} heldId={`${id}-held`} onCancel={onClose} />}
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
        {failed && <Banner tone="error">{STORAGE_FULL}</Banner>}
        <Field label="Account Name *" htmlFor={`${id}-name`} error={nameErr} errorId={`${id}-name-err`}>
          <TextInput
            id={`${id}-name`}
            size="lg"
            value={form.name}
            onValueChange={(v) => set("name", v)}
            placeholder="Enter Name"
            maxLength={ACCOUNT_NAME_MAX + 10}
            autoComplete="off"
            invalid={!!nameErr}
            aria-invalid={!!nameErr || undefined}
            aria-describedby={nameErr ? `${id}-name-err` : undefined}
          />
        </Field>
        <Field
          label="Code"
          htmlFor={`${id}-code`}
          error={codeErr}
          errorId={`${id}-code-err`}
          hint={form.detail ? "Suggested for its Detail Type. Leave it empty for the next free code." : "Suggested once a Detail Type is picked."}
          hintId={`${id}-code-hint`}
        >
          <TextInput
            id={`${id}-code`}
            size="lg"
            value={form.code}
            onValueChange={(v) => set("code", v.replace(/\s/g, ""))}
            placeholder="e.g. 1050"
            inputMode="numeric"
            maxLength={8}
            autoComplete="off"
            invalid={!!codeErr}
            aria-invalid={!!codeErr || undefined}
            aria-describedby={codeErr ? `${id}-code-err` : `${id}-code-hint`}
          />
        </Field>
        <div className="flex flex-col gap-3">
          <PickField
            id={`${id}-type`}
            look="field"
            label="Account Type *"
            placeholder="Select Account Type"
            value={form.type}
            onChange={(v) => {
              const t = types.find((x) => x.id === v);
              if (t) pickType(t);
            }}
            options={typeOptions}
            add={{ label: "Add New", at: "bottom", onAdd: () => setTypeDialog({ editing: null }) }}
            error={show("type")}
          />
          {picked?.added && (
            <Button
              type="button"
              hierarchy="ghost"
              size="sm"
              className={cn(TAP, "self-start")}
              iconLeading={<Icon icon={PencilEdit02Icon} size={14} />}
              onClick={() => setTypeDialog({ editing: picked })}
            >
              {`Edit ${picked.name}`}
            </Button>
          )}
        </div>
        <SelectMenu
          id={`${id}-detail`}
          label="Detail Type *"
          placeholder="Select Detail Type"
          value={form.detail}
          onChange={(v) => apply(withDetail(form, v))}
          options={detailOptions}
          hint={picked ? `The Detail Types that fit ${picked.name}.` : undefined}
          error={show("detail")}
        />
        <Field label="Description Detail *" htmlFor={`${id}-desc`} error={descErr} errorId={`${id}-desc-err`}>
          <Textarea
            id={`${id}-desc`}
            value={form.description}
            onValueChange={(v) => set("description", v)}
            placeholder={DESCRIPTION_PLACEHOLDER}
            rows={4}
            invalid={!!descErr}
            aria-invalid={!!descErr || undefined}
            aria-describedby={descErr ? `${id}-desc-err` : undefined}
          />
        </Field>
        <Field label="Opening Balance" htmlFor={`${id}-balance`} error={balanceErr} errorId={`${id}-balance-err`} hint="Optional. In US dollars." hintId={`${id}-balance-hint`}>
          <TextInput
            id={`${id}-balance`}
            size="lg"
            prefixText="$"
            value={form.openingBalance}
            onValueChange={(v) => set("openingBalance", v)}
            placeholder="Enter Balance"
            inputMode="decimal"
            autoComplete="off"
            invalid={!!balanceErr}
            aria-invalid={!!balanceErr || undefined}
            aria-describedby={balanceErr ? `${id}-balance-err` : `${id}-balance-hint`}
          />
        </Field>
        <Field label="Opening Date" htmlFor={`${id}-date`} error={dateErr} errorId={`${id}-date-err`}>
          <TextInput
            id={`${id}-date`}
            size="lg"
            type="date"
            value={form.openedOn}
            max={today}
            onValueChange={(v) => set("openedOn", /^\d{4}-\d{2}-\d{2}$/.test(v) ? (v as DayKey) : "")}
            invalid={!!dateErr}
            aria-invalid={!!dateErr || undefined}
            aria-describedby={dateErr ? `${id}-date-err` : undefined}
          />
        </Field>
        <EnabledRow checked={form.enabled} onChange={(v) => set("enabled", v)} />
      </form>
    </ModalFrame>
  );
}

// ── Add New Account Type / Edit Account Type ─────────────────────────────────

function TypeDialog({
  editing,
  inUse,
  types,
  onCancel,
  onSave,
}: {
  editing: AccountType | null;
  /** An account takes it: its Detail Type stays on the same side of the books. */
  inUse: boolean;
  types: readonly AccountType[];
  onCancel: () => void;
  /** False when the browser refused it. */
  onSave: (t: AccountType) => boolean;
}) {
  const [form, setForm] = React.useState<TypeForm>(() => (editing ? { name: editing.name, detail: editing.detail, description: editing.description } : EMPTY_TYPE_FORM));
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const errors = typeErrorsOf(form, types, editing, inUse);
  const wrong = Object.keys(errors).length;
  const show = (k: keyof TypeForm) => (tried ? errors[k] : undefined);
  const set = <K extends keyof TypeForm>(k: K, v: TypeForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const details = editing && inUse ? DETAIL_TYPES.filter((d) => classOfDetail(d.name) === classOfType(editing)) : DETAIL_TYPES;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setFailed(false);
    if (wrong) return focusFirstWrong(formRef.current);
    if (!onSave(typeOfForm(form, editing?.id ?? typeIdOf(form.name.trim(), types)))) setFailed(true);
  };

  const nameErr = show("name");
  const descErr = show("description");
  return (
    <ModalFrame
      open
      onClose={onCancel}
      title={editing ? "Edit Account Type" : "Add New Account Type"}
      size="sm"
      sheet
      footer={<Foot formId={`${id}-form`} label={editing ? "Update" : "Add Now"} held={tried && wrong ? heldWords(wrong) : null} heldId={`${id}-held`} onCancel={onCancel} />}
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
        {failed && <Banner tone="error">{STORAGE_FULL}</Banner>}
        <Field label="Account Type Name *" htmlFor={`${id}-name`} error={nameErr} errorId={`${id}-name-err`}>
          <TextInput
            id={`${id}-name`}
            size="lg"
            value={form.name}
            onValueChange={(v) => set("name", v)}
            placeholder="Enter account type name"
            maxLength={TYPE_NAME_MAX + 10}
            autoComplete="off"
            invalid={!!nameErr}
            aria-invalid={!!nameErr || undefined}
            aria-describedby={nameErr ? `${id}-name-err` : undefined}
          />
        </Field>
        <SelectMenu
          id={`${id}-detail`}
          label="Detail Type *"
          placeholder="Select Detail Type"
          value={form.detail}
          onChange={(v) => set("detail", v)}
          options={details.map((d) => ({ value: d.name, label: d.name }))}
          hint={editing && inUse ? "Accounts take this type, so it keeps a Detail Type on their side of the books." : "Accounts of this type sit on its side of the books."}
          error={show("detail")}
        />
        <Field label="Description Detail" htmlFor={`${id}-desc`} error={descErr} errorId={`${id}-desc-err`} hint="Optional." hintId={`${id}-desc-hint`}>
          <Textarea
            id={`${id}-desc`}
            value={form.description}
            onValueChange={(v) => set("description", v)}
            placeholder={DESCRIPTION_PLACEHOLDER}
            rows={4}
            maxLength={ACCOUNT_DESCRIPTION_MAX + 20}
            invalid={!!descErr}
            aria-invalid={!!descErr || undefined}
            aria-describedby={descErr ? `${id}-desc-err` : `${id}-desc-hint`}
          />
        </Field>
      </form>
    </ModalFrame>
  );
}

// ── Edit Account ─────────────────────────────────────────────────────────────

export function EditAccountDialog({
  account,
  today,
  used,
  onClose,
  onDone,
}: {
  account: Account;
  today: DayKey;
  /** The names entries record under. */
  used: ReadonlySet<string>;
  onClose: () => void;
  onDone: (next: Account, before: AccountsStore) => void;
}) {
  const { store, chart, types, save } = useAccounts();
  const [form, setForm] = React.useState<AccountForm>(() => editFormOf(account));
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  if (!store || !chart || !types) return null;

  const errors = accountErrorsOf(form, { chart, types, today, editing: account, used });
  const wrong = Object.keys(errors).length;
  const show = (k: keyof AccountForm) => (tried ? errors[k] : undefined);
  const set = <K extends keyof AccountForm>(k: K, v: AccountForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const lockedName = lockedNameWhy(account, used);
  const keepOn = KEEP_ENABLED[account.name];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setFailed(false);
    if (wrong) return focusFirstWrong(formRef.current);
    const next = editedAccountOf(account, form);
    const before = store;
    if (!save(next, account.name)) return setFailed(true);
    onDone(next, before);
  };

  const nameErr = show("name");
  const codeErr = show("code");
  const descErr = show("description");
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Edit Account"
      size="sm"
      sheet
      footer={<Foot formId={`${id}-form`} label="Update" held={tried && wrong ? heldWords(wrong) : null} heldId={`${id}-held`} onCancel={onClose} />}
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
        {failed && <Banner tone="error">{STORAGE_FULL}</Banner>}
        {lockedName ? (
          <LockedField label="Account Name" value={account.name} hint={lockedName} />
        ) : (
          <Field label="Account Name" htmlFor={`${id}-name`} error={nameErr} errorId={`${id}-name-err`}>
            <TextInput
              id={`${id}-name`}
              size="lg"
              value={form.name}
              onValueChange={(v) => set("name", v)}
              placeholder="Enter Name"
              maxLength={ACCOUNT_NAME_MAX + 10}
              autoComplete="off"
              invalid={!!nameErr}
              aria-invalid={!!nameErr || undefined}
              aria-describedby={nameErr ? `${id}-name-err` : undefined}
            />
          </Field>
        )}
        <Field label="Code" htmlFor={`${id}-code`} error={codeErr} errorId={`${id}-code-err`}>
          <TextInput
            id={`${id}-code`}
            size="lg"
            value={form.code}
            onValueChange={(v) => set("code", v.replace(/\s/g, ""))}
            placeholder="e.g. 1050"
            inputMode="numeric"
            maxLength={8}
            autoComplete="off"
            invalid={!!codeErr}
            aria-invalid={!!codeErr || undefined}
            aria-describedby={codeErr ? `${id}-code-err` : undefined}
          />
        </Field>
        <SelectMenu
          id={`${id}-type`}
          label="Account Type"
          placeholder="Select Account Type"
          value={form.type}
          onChange={(v) => set("type", v)}
          options={typesForAccount(account, types).map((t) => ({ value: t.id, label: t.name }))}
          hint={`${account.detail}: its entries stay on this side of the books.`}
          error={show("type")}
        />
        <Field label="Description Detail (Optional)" htmlFor={`${id}-desc`} error={descErr} errorId={`${id}-desc-err`}>
          <Textarea
            id={`${id}-desc`}
            value={form.description}
            onValueChange={(v) => set("description", v)}
            placeholder={DESCRIPTION_PLACEHOLDER}
            rows={4}
            invalid={!!descErr}
            aria-invalid={!!descErr || undefined}
            aria-describedby={descErr ? `${id}-desc-err` : undefined}
          />
        </Field>
        <EnabledRow checked={keepOn ? true : form.enabled} onChange={(v) => set("enabled", v)} locked={keepOn ? `Always enabled: ${keepOn.charAt(0).toLowerCase()}${keepOn.slice(1)}` : undefined} />
      </form>
    </ModalFrame>
  );
}
