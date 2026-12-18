"use client";

// The Documents pages' two dialogs (Service Provider › Documents, and Investor › Documents with an
// investor's name and type in the provider's place: `DocWords`), in the panel's own parts:
// - Send New Documents (the Figma's five frames): the Invite user dialog's form — contributors Field +
//   DS TextInput for the name and email, DS SelectMenu for the type and the owner — and the Dispute
//   Center's attachment tiles for the documents (its ✕ in the Figma's bin's place, its Add file slot in
//   the Figma's Choose File row). Cancel · Send documents at the foot, Send held with its reason. An email
//   of one of the sample providers fills in their type (and their name, when it is empty).
// - The documents sent (no Figma frame: a row opens it, as every other list in the panel): the provider,
//   the facts the row shows, and every file — a picture's thumbnail, a file's kind, its size, Download
//   when this browser kept it — then Send more documents at the foot.

import * as React from "react";
import { Download04Icon, File02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Banner, Button, ModalFrame, SelectMenu, TextInput, buttonVariants } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { AttachmentField } from "@/components/manufacturing/orders/attachment-field";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  EMAIL_MAX,
  FILE_TYPES,
  FILES_MAX,
  KINDS,
  KIND_WORD,
  NAME_MAX,
  OWNERS,
  OWNER_WORD,
  extOf,
  filesWords,
  momentWords,
  providerByEmail,
  sendErrors,
  sizeWords,
  type DocFile,
  type DocumentSend,
  type Owner,
  type ProviderKind,
  type SendForm,
} from "@/lib/admin/documents";
import { cn } from "@/lib/utils";
import { DOC_ACCEPT, KEEP_BYTES_MAX, docFileOf } from "./doc-files";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read (the Invite user dialog's). */
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

const OWNER_OPTIONS = OWNERS.map((o) => ({ value: o, label: OWNER_WORD[o] }));

/** Who a Documents page sends to, in its words. */
export type DocWords<K extends string> = {
  /** "Service provider name". */
  nameLabel: string;
  /** "Service provider type". */
  kindLabel: string;
  kinds: readonly K[];
  kindWord: (k: K) => string;
  /** Someone the panel knows by this email: their name and type. */
  byEmail: (email: string) => { name: string; kind: K } | null;
};

/** Service Provider › Documents' words. */
export const PROVIDER_WORDS: DocWords<ProviderKind> = {
  nameLabel: "Service provider name",
  kindLabel: "Service provider type",
  kinds: KINDS,
  kindWord: (k) => KIND_WORD[k],
  byEmail: (email) => providerByEmail(email),
};

// ── Send New Documents ───────────────────────────────────────────────────────

export function SendDocumentsDialog<K extends string = ProviderKind>({
  initial,
  onSend,
  onClose,
  words = PROVIDER_WORDS as unknown as DocWords<K>,
}: {
  initial: SendForm<K>;
  /** False when the browser refused the write: the dialog stays open and says so. */
  onSend: (form: SendForm<K>) => boolean;
  onClose: () => void;
  words?: DocWords<K>;
}) {
  const [form, setForm] = React.useState<SendForm<K>>(initial);
  const [touched, setTouched] = React.useState<Partial<Record<keyof SendForm<K>, boolean>>>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [fileRefused, setFileRefused] = React.useState<string | null>(null);
  const id = React.useId();
  const errors = sendErrors(form);
  const ok = Object.keys(errors).length === 0;
  const shown = (k: keyof SendForm<K>) => (tried || touched[k] ? errors[k as keyof typeof errors] : undefined);
  const set = <F extends keyof SendForm<K>>(k: F, v: SendForm<K>[F]) => setForm((f) => ({ ...f, [k]: v }));
  const touch = (k: keyof SendForm<K>) => setTouched((t) => ({ ...t, [k]: true }));
  // A held Send says why, unless the reason already sits at its field.
  const firstMissing = !ok ? (Object.entries(errors).find(([k]) => !shown(k as keyof SendForm<K>))?.[1] ?? null) : null;
  const filesError = fileRefused ?? shown("files");

  /** Someone the panel knows by this email: their type, and their name when it is empty. */
  const fillFromEmail = () => {
    touch("email");
    const p = words.byEmail(form.email);
    if (p) setForm((f) => ({ ...f, kind: f.kind ?? p.kind, name: f.name.trim() ? f.name : p.name }));
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) return;
    if (!onSend(form)) setFailed(true);
  };

  return (
    <ModalFrame open onClose={onClose} title="Send New Documents" size="sm" sheet>
      <form id={`${id}-form`} onSubmit={send} noValidate className="flex flex-col gap-8">
        {failed && (
          <Banner tone="error">
            This browser&rsquo;s storage is full, so the documents weren&rsquo;t sent. Take out a big file or two and send again.
          </Banner>
        )}
        <Field label={words.nameLabel} htmlFor={`${id}-name`} error={shown("name")} errorId={`${id}-name-err`}>
          <TextInput
            id={`${id}-name`}
            size="lg"
            value={form.name}
            onValueChange={(v) => set("name", v)}
            onBlur={() => touch("name")}
            placeholder="Type their name"
            maxLength={NAME_MAX}
            autoComplete="off"
            invalid={!!shown("name")}
            aria-invalid={!!shown("name") || undefined}
            aria-describedby={shown("name") ? `${id}-name-err` : undefined}
          />
        </Field>
        <Field label="E-mail" htmlFor={`${id}-email`} error={shown("email")} errorId={`${id}-email-err`}>
          <TextInput
            id={`${id}-email`}
            size="lg"
            type="email"
            value={form.email}
            onValueChange={(v) => set("email", v)}
            onBlur={fillFromEmail}
            placeholder="e.g. name@example.com"
            maxLength={EMAIL_MAX}
            autoComplete="off"
            invalid={!!shown("email")}
            aria-invalid={!!shown("email") || undefined}
            aria-describedby={shown("email") ? `${id}-email-err` : undefined}
          />
        </Field>
        <SelectMenu<K>
          id={`${id}-kind`}
          label={words.kindLabel}
          placeholder="Pick their type"
          value={form.kind}
          onChange={(v) => {
            set("kind", v);
            touch("kind");
          }}
          options={words.kinds.map((k) => ({ value: k, label: words.kindWord(k) }))}
          error={shown("kind")}
        />
        <SelectMenu<Owner>
          id={`${id}-owner`}
          label="Owner"
          placeholder="Pick the owner"
          value={form.owner}
          onChange={(v) => {
            set("owner", v);
            touch("owner");
          }}
          options={OWNER_OPTIONS}
          error={shown("owner")}
          hint="Who these documents belong to on the admin team."
        />
        <div className="flex flex-col gap-2">
          <AttachmentField
            label="Upload documents"
            fieldLabel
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
            describedBy={filesError ? `${id}-files-err` : `${id}-files-hint`}
          />
          {filesError ? (
            <span id={`${id}-files-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {filesError}
            </span>
          ) : (
            <span id={`${id}-files-hint`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
              {`Up to ${FILES_MAX} files, 25 MB each.`}
            </span>
          )}
        </div>
        <div className="flex flex-col items-end gap-3">
          <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!ok || undefined}
              aria-describedby={firstMissing ? `${id}-reason` : undefined}
            >
              Send documents
            </Button>
          </div>
          {firstMissing && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {firstMissing}
            </span>
          )}
        </div>
      </form>
    </ModalFrame>
  );
}

// ── The documents sent ───────────────────────────────────────────────────────

const isPicture = (f: DocFile) => /^image\//.test(f.type) || /\.(png|jpe?g)$/i.test(f.name);

export function FileRow({ f, sample }: { f: DocFile; sample: boolean }) {
  const picture = !!f.url && isPicture(f);
  return (
    <li className="flex items-center gap-5 py-4">
      <span className="flex size-[48px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle text-text-secondary">
        {picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={f.url} alt="" className="size-full object-cover" />
        ) : (
          <Icon icon={File02Icon} size={20} />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-md leading-md text-text-primary [overflow-wrap:anywhere]">{f.name}</span>
        <span className="text-sm leading-sm text-text-secondary">
          {`${extOf(f.name)} · ${sizeWords(f.size)}`}
          {!f.url && !sample && f.size > KEEP_BYTES_MAX ? " · Too big to keep in this browser, so it can't open here" : ""}
        </span>
      </span>
      {f.url && (
        <a href={f.url} download={f.name} aria-label={`Download ${f.name}`} className={buttonVariants({ hierarchy: "ghost", size: "sm", className: cn("shrink-0", TAP) })}>
          <Icon icon={Download04Icon} size={16} />
          Download
        </a>
      )}
    </li>
  );
}

export function DocumentDetails<K extends string = ProviderKind>({
  s,
  onSendMore,
  onClose,
  words = PROVIDER_WORDS as unknown as DocWords<K>,
}: {
  s: DocumentSend<K>;
  onSendMore: () => void;
  onClose: () => void;
  words?: DocWords<K>;
}) {
  const m = momentWords(s.at);
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Documents sent"
      size="sm"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onSendMore}>
            Send more documents
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-10">
        <div className="flex items-center gap-5">
          <Avatar size="lg" initials={s.initials} color={s.color} />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-xl font-semibold leading-xl text-text-primary [overflow-wrap:anywhere]">{s.name}</span>
            <span className="text-md leading-md text-text-secondary">{words.kindWord(s.kind)}</span>
          </div>
        </div>

        <Facts
          rows={[
            ["E-mail", <span key="e" className="[overflow-wrap:anywhere]">{s.email}</span>],
            [words.kindLabel, words.kindWord(s.kind)],
            ["Owner", OWNER_WORD[s.owner]],
            ["Sent", `${m.day} at ${m.time}`],
            ["Attachment", filesWords(s)],
          ]}
        />

        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Files</h3>
            {s.sample && <Badge tone="neutral">Sample files</Badge>}
          </div>
          {s.sample && <p className="m-0 text-sm leading-sm text-text-secondary">A sample send: its files have a name and a size, and nothing in them to open.</p>}
          <ul role="list" className="m-0 flex list-none flex-col divide-y divide-solid divide-border-subtle p-0">
            {s.files.map((f, i) => (
              <FileRow key={`${f.name}-${i}`} f={f} sample={s.sample} />
            ))}
          </ul>
        </section>
      </div>
    </ModalFrame>
  );
}
