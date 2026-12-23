"use client";

// Investor › Contact's Add Investor (the Figma's 14608:27600 … 14613:40800), in the panel's own parts: the
// DS Drawer docked at the right (a full screen on a phone), as the Figma draws it, with the Invite user
// dialog's fields (contributors Field + DS TextInput, DS SelectMenu) in the Figma's four parts:
// - General: Investor name, Investor type · Email, Country · Phone, Finder name · Finder fees, City.
// - Investment details: a card per holder (Holder name · Address, ID number · Investment round, Type of
//   share · Amount, Investment date, then Ownership · No. of shares worked out, as greyed fields), "Add
//   another" at the section's head, a holder after the first removable.
// - Crypto investment: the Crypto token investment tick, then Number of tokens · Discount.
// - Document & compliance: the Dispute Center's attachment tiles with Service Provider › Documents' rules.
// Cancel · Add investor (Save changes when editing) at the foot, the button held with its reason.

import * as React from "react";
import { Cancel01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Drawer, IconButton, SelectMenu, TextInput, type SelectOption } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { AttachmentField } from "@/components/manufacturing/orders/attachment-field";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import { COUNTRIES } from "@/lib/account/countries";
import type { DayKey } from "@/lib/blog/date-range";
import {
  DISCOUNT_MAX,
  EMAIL_MAX,
  FILE_TYPES,
  FILES_MAX,
  HOLDERS_MAX,
  INVESTOR_TYPES,
  NAME_MAX,

  SHARE_TYPES,
  SHARE_WORD,
  TEXT_MAX,
  contactErrors,
  countWords,
  firstProblem,
  hasErrors,
  holderFigures,
  type InvestorBook,
  nextHolderForm,
  ownershipWords,
  priceWords,
  roundOf,
  roundOptionsOf,
  type ContactErrors,
  type ContactForm,
  type HolderForm,
  type InvestorType,
  type RoundId,
  type ShareType,
} from "@/lib/admin/investor-contacts";
import { cn } from "@/lib/utils";
import { DOC_ACCEPT, docFileOf } from "../documents/doc-files";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read (the Invite user dialog's). */
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
const H3 = "m-0 text-md font-semibold leading-md text-text-primary";
/** Two fields side by side from a 480 px drawer, one under the other below it. */
const PAIR = "grid grid-cols-1 gap-8 [@container(min-width:480px)]:grid-cols-2";

const TYPE_OPTIONS: SelectOption<InvestorType>[] = INVESTOR_TYPES.map((t) => ({ value: t, label: t }));
const SHARE_OPTIONS: SelectOption<ShareType>[] = SHARE_TYPES.map((t) => ({ value: t, label: SHARE_WORD[t] }));
const COUNTRY_OPTIONS: SelectOption[] = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));

type Touched = Partial<Record<string, boolean>>;

export function ContactFormDrawer({
  title,
  submitWords,
  initial,
  today,
  draftBook,
  others,
  onSave,
  onClose,
}: {
  title: string;
  submitWords: string;
  initial: ContactForm;
  today: DayKey;
  /** Every share issued once the form as typed is saved, for each holder's ownership. */
  draftBook: (form: ContactForm) => InvestorBook;
  /** Every other contact's email, so one isn't given twice. */
  others: readonly { email: string; name: string }[];
  /** False when the browser refused the write: the drawer stays open and says so. */
  onSave: (form: ContactForm) => boolean;
  onClose: () => void;
}) {
  const [form, setForm] = React.useState<ContactForm>(initial);
  const [touched, setTouched] = React.useState<Touched>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [fileRefused, setFileRefused] = React.useState<string | null>(null);
  const id = React.useId();
  const errors: ContactErrors = contactErrors(form, today, others);
  const book = draftBook(form);
  const ok = !hasErrors(errors);
  const show = (key: string, err: string | undefined) => (tried || touched[key] ? err : undefined);
  const touch = (key: string) => setTouched((t) => ({ ...t, [key]: true }));
  const set = <K extends keyof ContactForm>(k: K, v: ContactForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setHolder = (i: number, patch: Partial<HolderForm>) => setForm((f) => ({ ...f, holders: f.holders.map((h, j) => (j === i ? { ...h, ...patch } : h)) }));
  // Before a try the held button says what is missing first; after it, every field says its own.
  const held = !ok && !tried ? firstProblem(errors) : null;
  const formRef = React.useRef<HTMLFormElement>(null);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) {
      // The first field that says what is wrong takes focus (and comes into view), after the errors render.
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!onSave(form)) setFailed(true);
  };

  /** The text fields of General, each with its error once touched. */
  const text = (key: "name" | "email" | "phone" | "finderName" | "finderFee" | "city", label: string, props: React.ComponentProps<typeof TextInput>) => {
    const err = show(key, errors[key]);
    return (
      <Field label={label} htmlFor={`${id}-${key}`} error={err} errorId={`${id}-${key}-err`}>
        <TextInput
          id={`${id}-${key}`}
          size="lg"
          value={form[key]}
          onValueChange={(v) => set(key, v)}
          onBlur={() => touch(key)}
          autoComplete="off"
          invalid={!!err}
          aria-invalid={!!err || undefined}
          aria-describedby={err ? `${id}-${key}-err` : undefined}
          {...props}
        />
      </Field>
    );
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={title}
      footer={
        <div className="flex flex-col items-end gap-3">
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
              aria-disabled={!ok || undefined}
              aria-describedby={held ? `${id}-reason` : undefined}
            >
              {submitWords}
            </Button>
          </div>
          {held && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {held}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={save} noValidate className="relative flex flex-col gap-12 [container-type:inline-size]">
        {failed && (
          <Banner tone="error">This browser&rsquo;s storage is full, so the investor wasn&rsquo;t saved. Take out a big file or two and save again.</Banner>
        )}

        <section className="flex flex-col gap-8">
          <h3 className={H3}>General</h3>
          {text("name", "Investor name", { placeholder: "e.g. Nadia Rahman", maxLength: NAME_MAX })}
          <div className={PAIR}>
            <SelectMenu<InvestorType>
              id={`${id}-type`}
              label="Investor type"
              placeholder="Pick their type"
              value={form.type}
              onChange={(v) => {
                set("type", v);
                touch("type");
              }}
              options={TYPE_OPTIONS}
              error={show("type", errors.type)}
            />
            {text("email", "Email", { type: "email", placeholder: "e.g. name@example.com", maxLength: EMAIL_MAX })}
          </div>
          <div className={PAIR}>
            <SelectMenu
              id={`${id}-country`}
              label="Country"
              placeholder="Pick their country"
              value={form.country}
              onChange={(v) => {
                set("country", v);
                touch("country");
              }}
              options={COUNTRY_OPTIONS}
              error={show("country", errors.country)}
            />
            {text("phone", "Phone", { type: "tel", placeholder: "e.g. +44 20 7946 0958", maxLength: 24 })}
          </div>
          <div className={PAIR}>
            {text("finderName", "Finder name", { placeholder: "Who found them, if anyone", maxLength: NAME_MAX })}
            {text("finderFee", "Finder fees ($)", { inputMode: "decimal", placeholder: "e.g. 150" })}
          </div>
          {text("city", "City", { placeholder: "e.g. Dhaka", maxLength: TEXT_MAX })}
        </section>

        <section className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className={H3}>Investment details</h3>
            <Button
              type="button"
              hierarchy="secondary"
              size="sm"
              className={cn(TAP, HELD)}
              iconLeading={<Icon icon={PlusSignIcon} size={16} />}
              aria-disabled={form.holders.length >= HOLDERS_MAX || undefined}
              onClick={() => form.holders.length < HOLDERS_MAX && set("holders", [...form.holders, nextHolderForm(today)])}
            >
              Add another
            </Button>
          </div>
          <ol role="list" className="m-0 flex list-none flex-col gap-6 p-0">
            {form.holders.map((h, i) => (
              <HolderFields
                key={i}
                id={`${id}-h${i}`}
                n={i + 1}
                h={h}
                today={today}
                book={book}
                errors={errors.holders?.[i] ?? {}}
                show={(k, err) => show(`h${i}.${k}`, err)}
                touch={(k) => touch(`h${i}.${k}`)}
                onChange={(patch) => setHolder(i, patch)}
                onRemove={i > 0 ? () => set("holders", form.holders.filter((_, j) => j !== i)) : undefined}
              />
            ))}
          </ol>
          {form.holders.length >= HOLDERS_MAX && <p className="m-0 text-sm leading-sm text-text-secondary">{`Up to ${HOLDERS_MAX} holders.`}</p>}
        </section>

        <section className="flex flex-col gap-6">
          <h3 className={H3}>Crypto investment</h3>
          <CheckRow checked={form.crypto} onChange={(v) => set("crypto", v)} label="Crypto token investment" />
          {form.crypto && (
            <div className={PAIR}>
              {(["tokens", "discount"] as const).map((k) => {
                const err = show(k, errors[k]);
                return (
                  <Field
                    key={k}
                    label={k === "tokens" ? "Number of IDZ tokens" : "Discount (%)"}
                    htmlFor={`${id}-${k}`}
                    error={err}
                    errorId={`${id}-${k}-err`}
                    hint={k === "discount" ? `From 0 to ${DISCOUNT_MAX}%.` : undefined}
                  >
                    <TextInput
                      id={`${id}-${k}`}
                      size="lg"
                      inputMode="numeric"
                      value={form[k]}
                      onValueChange={(v) => set(k, v)}
                      onBlur={() => touch(k)}
                      placeholder={k === "tokens" ? "e.g. 1,000" : "e.g. 20"}
                      invalid={!!err}
                      aria-invalid={!!err || undefined}
                      aria-describedby={err ? `${id}-${k}-err` : undefined}
                    />
                  </Field>
                );
              })}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <AttachmentField
            label="Document & compliance"
            files={form.files}
            onFiles={(next) => {
              set("files", next);
              touch("files");
            }}
            onProblem={setFileRefused}
            max={FILES_MAX}
            types={FILE_TYPES}
            accept={DOC_ACCEPT}
            readFile={docFileOf}
            describedBy={`${id}-files-hint`}
          />
          {fileRefused || show("files", errors.files) ? (
            <span id={`${id}-files-hint`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {fileRefused ?? errors.files}
            </span>
          ) : (
            <span id={`${id}-files-hint`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
              {`Passport or NID scans, agreements. Up to ${FILES_MAX} files, 25 MB each.`}
            </span>
          )}
        </section>
      </form>
    </Drawer>
  );
}

// ── A holder ─────────────────────────────────────────────────────────────────

function HolderFields({
  id,
  n,
  h,
  today,
  book,
  errors,
  show,
  touch,
  onChange,
  onRemove,
}: {
  id: string;
  n: number;
  h: HolderForm;
  today: DayKey;
  book: InvestorBook;
  errors: Partial<Record<keyof HolderForm, string>>;
  show: (k: keyof HolderForm, err: string | undefined) => string | undefined;
  touch: (k: keyof HolderForm) => void;
  onChange: (patch: Partial<HolderForm>) => void;
  onRemove?: () => void;
}) {
  const figures = holderFigures(h, today, book);
  const round = h.round ? roundOf(h.round) : null;
  const text = (k: "name" | "address" | "idNumber" | "amount" | "on", label: string, props: React.ComponentProps<typeof TextInput>) => {
    const err = show(k, errors[k]);
    return (
      <Field label={label} htmlFor={`${id}-${k}`} error={err} errorId={`${id}-${k}-err`}>
        <TextInput
          id={`${id}-${k}`}
          size="lg"
          value={h[k]}
          onValueChange={(v) => onChange({ [k]: v })}
          onBlur={() => touch(k)}
          autoComplete="off"
          invalid={!!err}
          aria-invalid={!!err || undefined}
          aria-describedby={err ? `${id}-${k}-err` : undefined}
          {...props}
        />
      </Field>
    );
  };
  return (
    <li className="flex flex-col gap-8 rounded-xl border border-solid border-border-subtle px-6 py-6">
      <div className="flex items-center justify-between gap-4">
        <span className="text-md font-medium leading-md text-text-primary">{`Holder ${n}`}</span>
        {onRemove && <IconButton hierarchy="ghost" size="sm" icon={<Icon icon={Cancel01Icon} size={16} />} aria-label={`Remove holder ${n}`} className={TAP} onClick={onRemove} />}
      </div>
      <div className={PAIR}>
        {text("name", "Holder name", { placeholder: "e.g. Nadia Rahman", maxLength: NAME_MAX })}
        {text("address", "Address", { placeholder: "e.g. Gulshan 2, Dhaka", maxLength: TEXT_MAX })}
      </div>
      <div className={PAIR}>
        {text("idNumber", "ID number (Passport/NID)", { placeholder: "e.g. Passport A12345678", maxLength: 40 })}
        <SelectMenu<RoundId>
          id={`${id}-round`}
          label="Investment round"
          placeholder="Pick the round"
          value={h.round}
          onChange={(v) => {
            onChange({ round: v });
            touch("round");
          }}
          options={roundOptionsOf(today)}
          error={show("round", errors.round)}
        />
      </div>
      <div className={PAIR}>
        <SelectMenu<ShareType>
          id={`${id}-share`}
          label="Type of share"
          placeholder="Pick the type of share"
          value={h.shareType}
          onChange={(v) => {
            onChange({ shareType: v });
            touch("shareType");
          }}
          options={SHARE_OPTIONS}
          error={show("shareType", errors.shareType)}
        />
        {text("amount", "Amount ($)", { inputMode: "decimal", placeholder: "e.g. 18,500" })}
      </div>
      <div className={PAIR}>
        {text("on", "Investment date", { type: "date", max: today, min: round?.from ?? undefined })}
        <div className="hidden [@container(min-width:480px)]:block" aria-hidden />
      </div>
      <div className={PAIR}>
        <LockedField label="Ownership" value={figures ? ownershipWords(figures.ownership) : "—"} hint="Their shares out of every share issued." />
        <LockedField
          label="No. of shares"
          value={figures ? countWords(figures.shares) : "—"}
          hint={round ? `The amount at ${round.name}'s ${priceWords(round.price)} a share.` : "The amount at the round's price a share."}
        />
      </div>
    </li>
  );
}
