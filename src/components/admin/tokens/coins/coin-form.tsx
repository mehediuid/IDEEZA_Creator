"use client";

// Tokens › $IDZ Token › "Add New IDEEZA Coin" (Figma 11322:13060, 11322:13311, 11322:13563): the DS Drawer
// docked at the right (a full screen on a phone), as Blockchain Network's Create New Blockchain Network.
// The Figma's fields in its order, with its placeholders made true to each field:
// Name of Coin · Symbol of coin · Blockchain Mint (Blockchain Network's networks; an inactive one greyed
// with "Inactive on Blockchain Network") · External Link · App URL · Platform fee basis points ·
// Description · the gas-fee tick · Image for Coin (jpg, png: one picture, its tile with a trash button, a
// spinner tile while it is read; the Figma's "Image for Collection 1/1" beside two tiles).
// One full-width button, "Create IDEEZA Coin" (the Figma's "Create Ideeza Token" and the "Create Presell
// Campaign" copied from another drawer), held with its reason until every field is right
// (lib/admin/tokens.ts coinProblemsOf); pressed then, every field says its own problem and the first takes
// focus. The contract address is the deploy's (coinOfDraft): the Figma's drawer asks for none.

import * as React from "react";
import { Delete02Icon, Upload04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Drawer, SelectMenu, Spinner, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { Field } from "@/components/projects/details/contributors/parts";
import { shrink } from "@/components/manufacturing/orders/dispute-files";
import type { ChainNetwork } from "@/lib/admin/chains";
import { COIN_DESCRIPTION_MAX, COIN_NAME_MAX, EMPTY_COIN_DRAFT, coinProblemsOf, hasCoinProblems, type CoinDraft, type CoinProblems, type IdzCoin } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { HELD, TAP } from "./coin-parts";

const ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png";
const isPicture = (f: File) => ["image/jpeg", "image/png"].includes(f.type) || /\.(jpe?g|png)$/i.test(f.name);

/** The gas-fee tick, its words fixed ("fee's", "form IDEEZA Wallet"). */
export const TERMS_WORDS = "I know the Terms and conditions and confirm that additional gas fees will be deducted from the IDEEZA Wallet";

type Spec = { key: Exclude<keyof CoinDraft, "terms" | "image" | "networkId" | "description">; label: string; placeholder: string; inputMode?: "url" | "numeric"; hint?: string; max: number };

const TEXT_FIELDS: readonly Spec[] = [
  { key: "name", label: "Name of Coin", placeholder: "Enter coin name", max: COIN_NAME_MAX },
  { key: "symbol", label: "Symbol of coin", placeholder: "Enter symbol, e.g. IDZ", max: 8 },
];
const LINK_FIELDS: readonly Spec[] = [
  { key: "externalLink", label: "External Link", placeholder: "e.g. https://ideeza.com/idz", inputMode: "url", hint: "Where people read about the coin. Optional.", max: 200 },
  { key: "appUrl", label: "App URL", placeholder: "URL of the deployed app, e.g. https://app.ideeza.com", inputMode: "url", max: 200 },
  { key: "fee", label: "Platform fee basis points", placeholder: "e.g. 250", inputMode: "numeric", hint: "100 basis points = 1%. 250 is 2.5%.", max: 5 },
];

/** The fields in the drawer's order (what the held button names first). */
const ORDER: readonly { key: keyof CoinProblems; label: string }[] = [
  { key: "name", label: "Name of Coin" },
  { key: "symbol", label: "Symbol of coin" },
  { key: "networkId", label: "Blockchain Mint" },
  { key: "externalLink", label: "External Link" },
  { key: "appUrl", label: "App URL" },
  { key: "fee", label: "Platform fee basis points" },
  { key: "description", label: "Description" },
  { key: "terms", label: "Terms" },
  { key: "image", label: "Image for Coin" },
];

export function CoinFormDrawer({
  coins,
  networks,
  onSave,
  onClose,
}: {
  coins: readonly IdzCoin[];
  networks: readonly ChainNetwork[];
  /** False when the browser refused the write: the drawer stays open and says so. */
  onSave: (d: CoinDraft) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const [draft, setDraft] = React.useState<CoinDraft>(EMPTY_COIN_DRAFT);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [reading, setReading] = React.useState(false);
  const [refused, setRefused] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const problems = coinProblemsOf(draft, coins, networks);
  const first = ORDER.find((f) => problems[f.key]);
  const ok = !hasCoinProblems(problems) && !reading;
  const reason = reading ? "Wait for the image to be read." : first ? (tried ? "Fix the fields marked above." : `${first.label}: ${problems[first.key]}`) : null;
  const show = (k: keyof CoinProblems) => (tried ? problems[k] : undefined);
  const set = <K extends keyof CoinDraft>(k: K, v: CoinDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const options: SelectOption[] = networks.map((n) => ({
    value: n.id,
    label: n.name,
    sub: n.status === "active" ? `Chain ID ${n.chainId}` : "Inactive on Blockchain Network",
    disabled: n.status !== "active",
  }));

  const pick = async (list: FileList | null) => {
    const file = list?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    setRefused(null);
    if (!isPicture(file)) {
      setRefused(`${file.name} isn't a jpg or png picture.`);
      return;
    }
    setReading(true);
    const url = await shrink(file, 960);
    setReading(false);
    if (!url) {
      setRefused(`${file.name} couldn't be read as a picture.`);
      return;
    }
    set("image", url);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!onSave(draft)) setFailed(true);
  };

  const input = (f: Spec) => {
    const fid = `${id}-${f.key}`;
    const err = show(f.key);
    return (
      <Field key={f.key} label={f.label} htmlFor={fid} error={err} errorId={`${fid}-err`} hint={f.hint}>
        <TextInput
          id={fid}
          size="xl"
          value={draft[f.key]}
          onValueChange={(v) => set(f.key, v)}
          placeholder={f.placeholder}
          inputMode={f.inputMode}
          maxLength={f.max}
          autoComplete="off"
          spellCheck={false}
          invalid={!!err}
          aria-invalid={!!err || undefined}
          aria-describedby={err ? `${fid}-err` : undefined}
        />
      </Field>
    );
  };

  const imageErr = show("image");
  const termsErr = show("terms");

  return (
    <Drawer
      open
      onClose={onClose}
      title="Add New IDEEZA Coin"
      footer={
        <div className="flex w-full flex-col gap-3">
          <Button
            type="submit"
            form={`${id}-form`}
            hierarchy="primary"
            size="xl"
            className={cn(TAP, HELD, "w-full")}
            aria-disabled={!ok || undefined}
            aria-describedby={reason ? `${id}-reason` : undefined}
          >
            Create IDEEZA Coin
          </Button>
          {reason && (
            <span id={`${id}-reason`} className={cn("text-sm leading-sm", tried && first ? "text-[color:var(--color-input-error-text)]" : "text-text-secondary")}>
              {reason}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={save} noValidate className="relative flex flex-col gap-8">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the coin wasn&rsquo;t saved. Choose a smaller image and try again.</Banner>}
        {TEXT_FIELDS.map(input)}
        <SelectMenu
          id={`${id}-network`}
          label="Blockchain Mint"
          placeholder="Select preferred blockchain"
          value={draft.networkId || null}
          onChange={(v) => set("networkId", v)}
          options={options}
          error={show("networkId")}
          hint="The coin's contract is deployed on this network."
        />
        {LINK_FIELDS.map(input)}
        <Field label="Description" htmlFor={`${id}-description`} error={show("description")} errorId={`${id}-description-err`}>
          <Textarea
            id={`${id}-description`}
            rows={5}
            value={draft.description}
            onValueChange={(v) => set("description", v)}
            placeholder="Write the coin's description here"
            maxLength={COIN_DESCRIPTION_MAX}
            invalid={!!show("description")}
            aria-invalid={!!show("description") || undefined}
            aria-describedby={show("description") ? `${id}-description-err` : undefined}
          />
        </Field>

        <div className="flex flex-col gap-2">
          <CheckRow checked={draft.terms} onChange={(v) => set("terms", v)} label={TERMS_WORDS} />
          {termsErr && (
            <span role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {termsErr}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p id={`${id}-image`} className="m-0 flex flex-col text-md leading-md text-[color:var(--color-input-label)]">
              Image for Coin
              <span className="text-sm leading-sm text-text-secondary">(File type: jpg, png)</span>
            </p>
            <Button
              type="button"
              hierarchy="secondary"
              size="md"
              className={cn(TAP, "border-dashed")}
              iconLeading={<Icon icon={Upload04Icon} size={16} />}
              aria-describedby={`${id}-image-note`}
              onClick={() => fileRef.current?.click()}
            >
              {draft.image ? "Choose another image" : "Choose Image"}
            </Button>
          </div>
          {(draft.image || reading) && (
            <div className="relative size-[116px] overflow-hidden rounded-lg border border-solid border-border-subtle bg-bg-subtle">
              {reading ? (
                <span aria-label="Reading the image" className="flex size-full items-center justify-center">
                  <Spinner size={32} />
                </span>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={draft.image as string} alt="The coin's image" className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label="Remove the coin's image"
                    onClick={() => set("image", null)}
                    className="absolute right-2 top-2 inline-flex size-[28px] items-center justify-center rounded-md bg-bg-surface text-text-secondary outline-none hover:text-[color:var(--color-icon-error)] focus-visible:ring-2 focus-visible:ring-border-focus"
                  >
                    <Icon icon={Delete02Icon} size={16} />
                  </button>
                </>
              )}
            </div>
          )}
          <span
            id={`${id}-image-note`}
            role={refused || imageErr ? "alert" : undefined}
            className={cn("text-sm leading-sm", refused || imageErr ? "text-[color:var(--color-input-error-text)]" : "text-[color:var(--color-input-helper)]")}
          >
            {refused ?? imageErr ?? "One picture: it shows beside the coin's name."}
          </span>
          <input ref={fileRef} type="file" accept={ACCEPT} aria-label="Choose Image" tabIndex={-1} className="sr-only" onChange={(e) => void pick(e.target.files)} />
        </div>
      </form>
    </Drawer>
  );
}
