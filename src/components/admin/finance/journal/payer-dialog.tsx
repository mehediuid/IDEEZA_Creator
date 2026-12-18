"use client";

// Add new payer / payee (Figma Super Admin V2 › Add New Journal Entry › "Add New Payer", JE-10), opened
// from a people field's "Add new payer" (Counterparty, Received From) or "Add new payee" (an Expense
// entry's Payee). The Figma's four parts, each under its heading:
// - Basic info: Name, Opening Balance, Opening Date.
// - Contacts: Email, Telephone · Mobile, Website · Company Name, Others (two to a row from a 480 px
//   dialog). The Figma's placeholders said "Enter email address" for Telephone and "Enter mobile
//   address" for Mobile; here they ask for a phone number.
// - Address: Country (the panel's country list), State or Province, City or Town (written, not picked:
//   there is no list of every country's states), Postal Code, Street.
// - Others: Notes and one Attachment (Service Provider › Documents' files).
// Cancel · Add payer / Add payee, held with its reason until a name is written; the errors show after
// the first try. The new one is kept in this browser (Prototype only) and the field that opened the
// dialog picks it.

import * as React from "react";
import { Banner, Button, ModalFrame, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { AttachmentField } from "@/components/manufacturing/orders/attachment-field";
import { Field } from "@/components/projects/details/contributors/parts";
import { COUNTRIES } from "@/lib/account/countries";
import { FILE_BYTES_MAX } from "@/lib/admin/journal";
import { PAYER_NAME_MAX, PAYER_NOTES_MAX, emptyPayerForm, payerErrorsOf, payerOf, type PayerForm, type PayerKind } from "@/lib/admin/payers";
import { cn } from "@/lib/utils";
import { DOC_ACCEPT, docFileOf } from "../../documents/doc-files";
import { usePayers } from "./use-journal";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
const H3 = "m-0 text-md font-semibold leading-md text-text-primary";
/** Two fields side by side from a 480 px dialog, one under the other below it. */
const PAIR = "grid grid-cols-1 gap-8 [@container(min-width:480px)]:grid-cols-2";
const COUNTRY_OPTIONS: SelectOption[] = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));
/** What the Journal's attachments take (Service Provider › Documents' kinds). */
export const JOURNAL_FILE_TYPES = ["pdf", "docx", "xlsx", "jpg", "png"] as const;

/** A picked file to keep, or why it can't be added (20 MB, the entry forms' limit). */
export async function readJournalFile(file: File) {
  if (file.size > FILE_BYTES_MAX) return `${file.name} is bigger than 20 MB.`;
  return docFileOf(file);
}

const newPayerId = () => `pa-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

export function AddPayerDialog({ open, kind, onClose, onAdded }: { open: boolean; kind: PayerKind; onClose: () => void; onAdded: (name: string) => void }) {
  // A fresh form each time it opens (the body below mounts with it).
  if (!open) return null;
  return <PayerDialogBody kind={kind} onClose={onClose} onAdded={onAdded} />;
}

type TextKey = "name" | "openingBalance" | "email" | "telephone" | "mobile" | "website" | "company" | "others" | "state" | "city" | "postalCode" | "street";

function PayerDialogBody({ kind, onClose, onAdded }: { kind: PayerKind; onClose: () => void; onAdded: (name: string) => void }) {
  const { payers, add } = usePayers();
  const [form, setForm] = React.useState<PayerForm>(() => emptyPayerForm(kind));
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [fileProblem, setFileProblem] = React.useState<string | null>(null);
  const id = React.useId();
  const formRef = React.useRef<HTMLFormElement>(null);
  const errors = payerErrorsOf(form, payers ?? []);
  const ok = !Object.keys(errors).length;
  const show = (k: keyof PayerForm) => (tried ? errors[k] : undefined);
  const set = <K extends keyof PayerForm>(k: K, v: PayerForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const word = kind === "payer" ? "payer" : "payee";
  // Before a try, the button waits only for a name, and says so.
  const held = !form.name.trim() ? `Write the ${word}’s name to add them.` : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (held) return;
    setTried(true);
    if (!ok) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const payer = payerOf(form, newPayerId(), Date.now());
    if (!add(payer)) {
      setFailed(true);
      return;
    }
    onAdded(payer.name);
  };

  const text = (key: TextKey, label: string, props: React.ComponentProps<typeof TextInput>) => {
    const err = show(key);
    return (
      <Field label={label} htmlFor={`${id}-${key}`} error={err} errorId={`${id}-${key}-err`}>
        <TextInput
          id={`${id}-${key}`}
          size="lg"
          value={form[key]}
          onValueChange={(v) => set(key, v)}
          autoComplete="off"
          invalid={!!err}
          aria-invalid={!!err || undefined}
          aria-describedby={err ? `${id}-${key}-err` : undefined}
          {...props}
        />
      </Field>
    );
  };

  const dateErr = show("openingDate");
  const notesErr = show("notes");

  return (
    <ModalFrame
      open
      onClose={onClose}
      title={kind === "payer" ? "Add new payer" : "Add new payee"}
      size="md"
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
              {kind === "payer" ? "Add payer" : "Add payee"}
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
        {failed && <Banner tone="error">{`This browser’s storage is full, so the ${word} wasn’t added. Take out the attachment and try again.`}</Banner>}

        <section className="flex flex-col gap-8">
          <h3 className={H3}>Basic info</h3>
          {text("name", "Name", { placeholder: `Enter ${word} name`, maxLength: PAYER_NAME_MAX + 10 })}
          <div className={PAIR}>
            {text("openingBalance", "Opening Balance", { placeholder: "e.g. 1,250.00", inputMode: "decimal" })}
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
          </div>
        </section>

        <section className="flex flex-col gap-8">
          <h3 className={H3}>Contacts</h3>
          <div className={PAIR}>
            {text("email", "Email", { type: "email", placeholder: "e.g. name@company.com", maxLength: 200 })}
            {text("telephone", "Telephone", { type: "tel", placeholder: "e.g. +44 20 7946 0958", maxLength: 40 })}
          </div>
          <div className={PAIR}>
            {text("mobile", "Mobile", { type: "tel", placeholder: "e.g. +880 1712 345678", maxLength: 40 })}
            {text("website", "Website", { placeholder: "e.g. company.com", maxLength: 200 })}
          </div>
          <div className={PAIR}>
            {text("company", "Company Name", { placeholder: "Enter company", maxLength: 200 })}
            {text("others", "Others", { placeholder: "Other links", maxLength: 200 })}
          </div>
        </section>

        <section className="flex flex-col gap-8">
          <h3 className={H3}>Address</h3>
          <SelectMenu id={`${id}-country`} label="Country" placeholder="Select country" value={form.country} onChange={(v) => set("country", v)} options={COUNTRY_OPTIONS} />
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
          <Field
            label="Notes"
            htmlFor={`${id}-notes`}
            error={notesErr}
            errorId={`${id}-notes-err`}
            hint={`Up to ${PAYER_NOTES_MAX} characters.`}
            hintId={`${id}-notes-hint`}
          >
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
