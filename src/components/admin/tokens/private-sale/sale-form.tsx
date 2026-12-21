"use client";

// Input Private Sale / Edit Private Sale (Figma Super Admin V2 › Private Sale: Add New Private Sale 186:34953,
// its coin list 186:35675, filled 186:35260, Edit Private Sale 6426:308213), in the panel's form parts
// (contributors Field, DS TextInput, DS SelectMenu), every Figma field in its order:
// Name · Email Address · Phone Number · Attachment · Wallet Address · Token Amount · Value (the coin and the
// amount paid in it, side by side).
// - Attachment is the signed agreement: "Choose File" and the file's name, one file (pdf, jpg, png, up to
//   10 MB). A picture is kept shrunk, a small pdf whole; a bigger pdf by its name and size only (no file
//   server in the prototype).
// - The wallet is an 0x address (the tokens go out on Base Sepolia); the Figma's "3CYL…" looks like a
//   Bitcoin address, which can't hold IDZ.
// - Value pays in Bitcoin, Ethereum, Tether or USD Coin; the Figma's "IDZ" (paying for IDZ in IDZ) is left
//   out.
// - Token Amount says what is left in the Private Sale share of the supply; an edited sale can't go below
//   what was already released.
// - The Figma has only the full-width button; the panel's Cancel sits beside it, the button on the right,
//   held (with why) until every field is right.

import * as React from "react";
import { Cancel01Icon, Upload04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, IconButton, ModalFrame, SelectMenu, TextInput } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { asDataUrl, shrink } from "@/components/manufacturing/orders/dispute-files";
import {
  SALE_COINS,
  SALE_FILE_MAX,
  availableOf,
  draftOfSale,
  EMPTY_SALE_DRAFT,
  saleProblemsOf,
  type PrivateSale,
  type SaleDraft,
  type SaleFile,
} from "@/lib/admin/private-sale";
import { countWords } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { HELD, TAP } from "../../presell/presell-parts";

const ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
/** A pdf kept whole up to this size (this browser's storage holds the record). */
const KEEP_BYTES_MAX = 1_000_000;
const COIN_OPTIONS = SALE_COINS.map((c) => ({ value: c.symbol, label: c.name }));

/** A picked file as the agreement, or why it can't be. */
async function saleFileOf(file: File): Promise<SaleFile | string> {
  const isImage = /^image\/(png|jpe?g)$/.test(file.type) || /\.(png|jpe?g)$/i.test(file.name);
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isImage && !isPdf) return `${file.name} isn't a pdf, jpg or png.`;
  if (file.size > SALE_FILE_MAX) return `${file.name} is over 10 MB.`;
  if (isImage) {
    const url = await shrink(file);
    return url ? { name: file.name, size: file.size, type: "image/jpeg", dataUrl: url } : `${file.name} couldn't be read as a picture.`;
  }
  const url = file.size <= KEEP_BYTES_MAX ? await asDataUrl(file) : undefined;
  return { name: file.name, size: file.size, type: "application/pdf", dataUrl: url ?? null };
}

const sizeWords = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

export function SaleFormDialog({
  editing,
  rows,
  onSave,
  onClose,
}: {
  editing: PrivateSale | null;
  rows: readonly PrivateSale[];
  /** False when this browser refused the write: the dialog stays open and says so. */
  onSave: (draft: SaleDraft) => boolean;
  onClose: () => void;
}) {
  const [draft, setDraft] = React.useState<SaleDraft>(() => (editing ? draftOfSale(editing) : EMPTY_SALE_DRAFT));
  const [touched, setTouched] = React.useState<Partial<Record<keyof SaleDraft, boolean>>>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [fileRefused, setFileRefused] = React.useState<string | null>(null);
  const [reading, setReading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const id = React.useId();
  const problems = saleProblemsOf(draft, rows, editing);
  const ok = Object.keys(problems).length === 0;
  const shown = (k: keyof SaleDraft) => (tried || touched[k] ? problems[k] : undefined);
  const set = <K extends keyof SaleDraft>(k: K, v: SaleDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const touch = (k: keyof SaleDraft) => setTouched((t) => ({ ...t, [k]: true }));
  const room = availableOf(rows, editing?.id ?? null);
  // A held button says why, unless the reason already sits at its field.
  const firstMissing = !ok ? (Object.entries(problems).find(([k]) => !shown(k as keyof SaleDraft))?.[1] ?? null) : null;

  const pick = async (list: FileList | null) => {
    const file = list?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    setReading(true);
    const read = await saleFileOf(file);
    setReading(false);
    touch("file");
    if (typeof read === "string") {
      setFileRefused(read);
      return;
    }
    setFileRefused(null);
    set("file", read);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) {
      const first = Object.keys(problems)[0];
      document.getElementById(first === "file" ? `${id}-file` : `${id}-${first}`)?.focus();
      return;
    }
    if (!onSave(draft)) setFailed(true);
  };

  const input = (k: "name" | "email" | "phone" | "wallet", label: string, placeholder: string, extra?: Partial<React.ComponentProps<typeof TextInput>>) => (
    <Field label={label} htmlFor={`${id}-${k}`} error={shown(k)} errorId={`${id}-${k}-err`}>
      <TextInput
        id={`${id}-${k}`}
        size="lg"
        value={draft[k]}
        onValueChange={(v) => set(k, v)}
        onBlur={() => touch(k)}
        placeholder={placeholder}
        autoComplete="off"
        invalid={!!shown(k)}
        aria-invalid={!!shown(k) || undefined}
        aria-describedby={shown(k) ? `${id}-${k}-err` : undefined}
        {...extra}
      />
    </Field>
  );

  const fileError = fileRefused ?? shown("file");

  return (
    <ModalFrame open onClose={onClose} title={editing ? "Edit Private Sale" : "Add New Private Sale"} size="sm" sheet>
      <form onSubmit={submit} noValidate className="flex flex-col gap-8">
        {failed && (
          <Banner tone="error">This browser&rsquo;s storage is full, so the private sale wasn&rsquo;t kept. Take the attachment out and try again.</Banner>
        )}
        {input("name", "Name", "Type user name", { maxLength: 80 })}
        {input("email", "Email Address", "Type email address", { type: "email", inputMode: "email" })}
        {input("phone", "Phone Number", "e.g. +880100000000", { type: "tel", inputMode: "tel" })}

        <Field
          label="Attachment"
          labelId={`${id}-file-label`}
          error={fileError}
          errorId={`${id}-file-err`}
          hint="The signed agreement: pdf, jpg or png, up to 10 MB."
          hintId={`${id}-file-hint`}
        >
          {/* The Figma's "Choose File" box and the file's name, one row. */}
          <div
            className={cn(
              "flex min-h-[40px] items-center gap-4 rounded-xl border border-solid pl-2 pr-2",
              fileError ? "border-[color:var(--color-input-border-error)]" : "border-[color:var(--color-input-border)]",
            )}
          >
            <Button
              id={`${id}-file`}
              type="button"
              hierarchy="secondary"
              size="sm"
              className={TAP}
              disabled={reading}
              aria-labelledby={`${id}-file-label ${id}-file`}
              aria-describedby={fileError ? `${id}-file-err` : `${id}-file-hint`}
              onClick={() => fileRef.current?.click()}
            >
              {reading ? "Reading…" : "Choose File"}
            </Button>
            <span className={cn("min-w-0 flex-1 truncate text-md leading-md", draft.file ? "text-text-brand" : "text-text-tertiary")}>
              {draft.file ? `${draft.file.name} · ${sizeWords(draft.file.size)}` : "No file chosen"}
            </span>
            {draft.file ? (
              <IconButton
                type="button"
                hierarchy="ghost"
                size="sm"
                className={TAP}
                icon={<Icon icon={Cancel01Icon} size={16} />}
                aria-label={`Remove ${draft.file.name}`}
                onClick={() => {
                  set("file", null);
                  touch("file");
                }}
              />
            ) : (
              <span aria-hidden className="px-3 text-[color:var(--color-icon-secondary)]">
                <Icon icon={Upload04Icon} size={18} />
              </span>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT}
            aria-label="Choose File"
            tabIndex={-1}
            className="sr-only"
            onChange={(e) => void pick(e.target.files)}
          />
        </Field>

        {input("wallet", "Wallet Address", "e.g. 0x5f27c4e1…a9b256", { className: "font-mono", spellCheck: false })}

        <Field
          label="Token Amount"
          htmlFor={`${id}-tokens`}
          error={shown("tokens")}
          errorId={`${id}-tokens-err`}
          hint={`${countWords(room)} $IDZ left in the Private Sale share.`}
          hintId={`${id}-tokens-hint`}
        >
          <TextInput
            id={`${id}-tokens`}
            size="lg"
            inputMode="numeric"
            value={draft.tokens}
            onValueChange={(v) => set("tokens", v)}
            onBlur={() => touch("tokens")}
            placeholder="e.g. 100"
            suffix="$IDZ"
            invalid={!!shown("tokens")}
            aria-invalid={!!shown("tokens") || undefined}
            aria-describedby={shown("tokens") ? `${id}-tokens-err` : `${id}-tokens-hint`}
          />
        </Field>

        <Field label="Value" labelId={`${id}-value-label`} error={shown("coin") ?? shown("paid")} errorId={`${id}-value-err`}>
          {/* The Figma's joined control: the coin on the left, the amount paid in it on the right. */}
          <div className="flex items-start gap-3">
            <SelectMenu<string>
              id={`${id}-coin`}
              ariaLabel="Value: the coin they paid in"
              placeholder="Coin"
              value={draft.coin || null}
              onChange={(v) => {
                set("coin", v);
                touch("coin");
              }}
              options={COIN_OPTIONS}
              className="w-[144px] shrink-0"
            />
            <TextInput
              id={`${id}-paid`}
              size="lg"
              inputMode="decimal"
              value={draft.paid}
              onValueChange={(v) => set("paid", v)}
              onBlur={() => touch("paid")}
              placeholder="Amount"
              aria-labelledby={`${id}-value-label`}
              invalid={!!shown("paid")}
              aria-invalid={!!shown("paid") || undefined}
              aria-describedby={shown("coin") || shown("paid") ? `${id}-value-err` : undefined}
              containerClassName="min-w-0 flex-1"
            />
          </div>
        </Field>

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
              {editing ? "Update Private Sale" : "Add Private Sale"}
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
