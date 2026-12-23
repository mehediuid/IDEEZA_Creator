"use client";

// Add / Edit Counterparty (Figma Super Admin V2 › Payers & Payees — Redesign: Add Counterparty
// 16220:39473, Validation error 16250:64686, Country 16244:60379, Date-picker 16244:60567, Edit
// 16244:60755). One form for a payer, a payee or both (the handoff's §12: it replaces the separate payer
// and payee popups), so Finance › Journal's "Add new payer" / "Add new payee" opens it too, with that
// role ticked (journal/payer-dialog.tsx).
//
// The Figma's four parts, each under its heading:
// - Basic info: Name *, Role (Payer · Payee, either or both, "A counterparty can be both a payer and a
//   payee."), Opening Balance (migration), Opening Date (the panel's date field: the browser's own
//   calendar, as the Journal's dates).
// - Contacts: Email · Telephone, Mobile · Website, Company Name · Others (two to a row from a 400 px
//   dialog). The Figma's Mobile placeholder said "Enter mobile address": here a number.
// - Address: Country (the panel's country list), State or Province and City or Town (written, not
//   picked: there is no list of every country's states and towns), Postal Code, Street.
// - Others: Notes and one Attachment (Service Provider › Documents' files).
// Cancel · Add Now (or Save Changes, waiting with its reason until something changes). An empty name
// shows the Figma's "Name is required" on the first try; the other checks show after it too. An added
// one the Journal's entries already name keeps its name (their transactions stay with it). Kept in this
// browser (Prototype only).

import * as React from "react";
import { Banner, Button, Checkbox, ModalFrame, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { AttachmentField } from "@/components/manufacturing/orders/attachment-field";
import { Field } from "@/components/projects/details/contributors/parts";
import { COUNTRIES } from "@/lib/account/countries";
import { FILE_BYTES_MAX } from "@/lib/admin/journal";
import {
  PAYER_NAME_MAX,
  PAYER_NOTES_MAX,
  emptyPayerForm,
  kindOfRoles,
  payerErrorsOf,
  payerFormOf,
  payerOf,
  type AddedPayer,
  type PayerForm,
  type PayerKind,
  type PayerRoles,
} from "@/lib/admin/payers";
import { cn } from "@/lib/utils";
import { DOC_ACCEPT, docFileOf } from "../../documents/doc-files";
import { usePayers } from "../journal/use-journal";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
const H3 = "m-0 text-md font-semibold leading-md text-text-primary";
/** Two fields side by side from a 400 px form (the Figma's 444 px column), one under the other below it. */
const PAIR = "grid grid-cols-1 gap-8 [@container(min-width:400px)]:grid-cols-2";
const COUNTRY_OPTIONS: SelectOption[] = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));
/** What the Journal's attachments take (Service Provider › Documents' kinds). */
export const JOURNAL_FILE_TYPES = ["pdf", "docx", "xlsx", "jpg", "png"] as const;

/** A picked file to keep, or why it can't be added (20 MB, the entry forms' limit). */
export async function readJournalFile(file: File) {
  if (file.size > FILE_BYTES_MAX) return `${file.name} is bigger than 20 MB.`;
  return docFileOf(file);
}

const newPayerId = () => `pa-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

export type CounterpartyDialogProps = {
  /** The one to edit (Edit Counterparty), or null to add one. */
  editing: AddedPayer | null;
  /** A new one's role, ticked to start with. */
  kind?: PayerKind;
  /** Entries already name the one being edited: its name stays. */
  nameLocked?: boolean;
  /** The Journal keeps its own words ("Add new payer", "Add payer"). */
  title?: string;
  submitLabel?: string;
  onClose: () => void;
  /** Kept: the one as saved. */
  onSaved: (p: AddedPayer) => void;
};

type TextKey = "name" | "openingBalance" | "email" | "telephone" | "mobile" | "website" | "company" | "others" | "state" | "city" | "postalCode" | "street";

/** The dialog; mount it to open it (a fresh form each time). */
export function CounterpartyDialog({ editing, kind = "payer", nameLocked = false, title, submitLabel, onClose, onSaved }: CounterpartyDialogProps) {
  const { all, save } = usePayers();
  const [start] = React.useState<PayerForm>(() => (editing ? payerFormOf(editing) : emptyPayerForm(kind)));
  const [form, setForm] = React.useState<PayerForm>(start);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [fileProblem, setFileProblem] = React.useState<string | null>(null);
  const id = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const errors = payerErrorsOf(form, all ?? [], editing?.id);
  const ok = !Object.keys(errors).length;
  const show = (k: keyof PayerForm) => (tried ? errors[k] : undefined);
  const set = <K extends keyof PayerForm>(k: K, v: PayerForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const changed = JSON.stringify(form) !== JSON.stringify(start);
  // Editing: Save Changes waits for a change, and says so.
  const held = editing && !changed ? "Nothing has changed yet." : null;
  const role = form.roles.payer && form.roles.payee ? null : form.roles.payee ? "payee" : form.roles.payer ? "payer" : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (held) return;
    setTried(true);
    if (!ok) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const payer = payerOf(form, newPayerId(), Date.now(), editing);
    if (!save(payer)) {
      setFailed(true);
      return;
    }
    onSaved(payer);
  };

  const text = (key: TextKey, label: string, props: React.ComponentProps<typeof TextInput>, hint?: string) => {
    const err = show(key);
    const hintId = hint ? `${id}-${key}-hint` : undefined;
    return (
      <Field label={label} htmlFor={`${id}-${key}`} error={err} errorId={`${id}-${key}-err`} hint={hint} hintId={hintId}>
        <TextInput
          id={`${id}-${key}`}
          size="lg"
          value={form[key]}
          onValueChange={(v) => set(key, v)}
          autoComplete="off"
          invalid={!!err}
          aria-invalid={!!err || undefined}
          aria-describedby={err ? `${id}-${key}-err` : hintId}
          {...props}
        />
      </Field>
    );
  };

  const toggleRole = (r: keyof PayerRoles) => setForm((f) => {
    const roles = { ...f.roles, [r]: !f.roles[r] };
    return { ...f, roles, kind: kindOfRoles(roles) };
  });
  const roleErr = show("roles");
  const dateErr = show("openingDate");
  const notesErr = show("notes");
  const openingHint =
    role === "payee" ? "What IDEEZA owed them on the opening date, when they move over from another system." : "What they owed IDEEZA on the opening date, when they move over from another system.";

  return (
    <ModalFrame
      open
      onClose={onClose}
      title={title ?? (editing ? "Edit Counterparty (Payer / Payee)" : "Add Counterparty (Payer / Payee)")}
      size="sm"
      sheet
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={`${id}-form`}
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!held || (tried && !ok) || undefined}
              aria-describedby={held ? `${id}-held` : undefined}
            >
              {submitLabel ?? (editing ? "Save Changes" : "Add Now")}
            </Button>
          </div>
          {held && (
            <span id={`${id}-held`} className="text-right text-sm leading-sm text-text-secondary">
              {held}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={submit} noValidate className="relative flex flex-col gap-12 [container-type:inline-size]">
        {failed && <Banner tone="error">This browser’s storage is full, so it wasn’t saved. Take out the attachment and try again.</Banner>}

        <section className="flex flex-col gap-8">
          <h3 className={H3}>Basic info</h3>
          {text(
            "name",
            "Name *",
            { placeholder: role ? `Enter ${role} name` : "Enter name", maxLength: PAYER_NAME_MAX + 10, disabled: nameLocked, "aria-required": true },
            nameLocked ? "Entries in the Journal already name them, so the name stays." : undefined,
          )}
          <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0" aria-describedby={roleErr ? `${id}-roles-err` : `${id}-roles-hint`}>
            <legend className="mb-2 p-0 text-md leading-md text-[color:var(--color-input-label)]">Role</legend>
            <div className="flex flex-wrap items-center gap-10">
              <RoleCheck checked={form.roles.payer} invalid={!!roleErr} onToggle={() => toggleRole("payer")} label="Payer" />
              <RoleCheck checked={form.roles.payee} invalid={!!roleErr} onToggle={() => toggleRole("payee")} label="Payee" />
            </div>
            {roleErr ? (
              <span id={`${id}-roles-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                {roleErr}
              </span>
            ) : (
              <span id={`${id}-roles-hint`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
                A counterparty can be both a payer and a payee.
              </span>
            )}
          </fieldset>
          {text("openingBalance", "Opening Balance (migration)", { placeholder: "Enter Balance", inputMode: "decimal", prefixText: "$" }, openingHint)}
          <Field label="Opening Date" htmlFor={`${id}-openingDate`} error={dateErr} errorId={`${id}-openingDate-err`}>
            <TextInput
              id={`${id}-openingDate`}
              size="lg"
              type="date"
              value={form.openingDate ?? ""}
              onValueChange={(v) => set("openingDate", /^\d{4}-\d{2}-\d{2}$/.test(v) ? (v as PayerForm["openingDate"]) : null)}
              invalid={!!dateErr}
              aria-invalid={!!dateErr || undefined}
              aria-describedby={dateErr ? `${id}-openingDate-err` : undefined}
            />
          </Field>
        </section>

        <section className="flex flex-col gap-8">
          <h3 className={H3}>Contacts</h3>
          <div className={PAIR}>
            {text("email", "Email", { type: "email", placeholder: "Enter email address", maxLength: 200 })}
            {text("telephone", "Telephone", { type: "tel", placeholder: "Enter telephone", maxLength: 40 })}
          </div>
          <div className={PAIR}>
            {text("mobile", "Mobile", { type: "tel", placeholder: "Enter mobile number", maxLength: 40 })}
            {text("website", "Website", { placeholder: "Enter website link", maxLength: 200 })}
          </div>
          <div className={PAIR}>
            {text("company", "Company Name", { placeholder: "Enter company", maxLength: 200 })}
            {text("others", "Others", { placeholder: "Enter other links", maxLength: 200 })}
          </div>
        </section>

        <section className="flex flex-col gap-8">
          <h3 className={H3}>Address</h3>
          <SelectMenu id={`${id}-country`} label="Country" placeholder="Select Country" value={form.country} onChange={(v) => set("country", v)} options={COUNTRY_OPTIONS} />
          <div className={PAIR}>
            {text("state", "State or Province", { placeholder: "Enter state or province", maxLength: 80 })}
            {text("city", "City or Town", { placeholder: "Enter city or town", maxLength: 80 })}
          </div>
          <div className={PAIR}>
            {text("postalCode", "Postal Code", { placeholder: "Enter postal code", maxLength: 20 })}
            {text("street", "Street", { placeholder: "Enter street address", maxLength: 200 })}
          </div>
        </section>

        <section className="flex flex-col gap-8">
          <h3 className={H3}>Others</h3>
          <Field label="Notes" htmlFor={`${id}-notes`} error={notesErr} errorId={`${id}-notes-err`} hint={`Up to ${PAYER_NOTES_MAX} characters.`} hintId={`${id}-notes-hint`}>
            <Textarea
              id={`${id}-notes`}
              value={form.notes}
              onValueChange={(v) => set("notes", v)}
              placeholder="Enter notes"
              rows={4}
              invalid={!!notesErr}
              aria-invalid={!!notesErr || undefined}
              aria-describedby={notesErr ? `${id}-notes-err` : `${id}-notes-hint`}
            />
          </Field>
          <div className="flex flex-col gap-2">
            <AttachmentField
              label="Attachment"
              fieldLabel
              files={form.files}
              onFiles={(next) => set("files", next)}
              onProblem={setFileProblem}
              max={1}
              types={JOURNAL_FILE_TYPES}
              accept={DOC_ACCEPT}
              readFile={readJournalFile}
              describedBy={`${id}-file-hint`}
            />
            {fileProblem ? (
              <span id={`${id}-file-hint`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                {fileProblem}
              </span>
            ) : (
              <span id={`${id}-file-hint`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
                One file, up to 20 MB.
              </span>
            )}
          </div>
        </section>
      </form>
    </ModalFrame>
  );
}

/** One of the Role boxes: the DS checkbox inside a button (the whole label takes the tap). */
function RoleCheck({ checked, invalid, onToggle, label }: { checked: boolean; invalid: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-invalid={invalid || undefined}
      onClick={onToggle}
      className={cn("flex items-center gap-4 rounded-md p-1 text-left text-md font-medium leading-md text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus", TAP)}
    >
      <Checkbox checked={checked} decorative />
      <span>{label}</span>
    </button>
  );
}
