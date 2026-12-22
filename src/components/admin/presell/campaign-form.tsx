"use client";

// Create Presell Campaign (Figma Super Admin V2 › "Presell campagin" 12873:226663 … 12873:228724, the drawer's
// whole form in 10b and 22b), in the panel's own parts: the DS Drawer docked at the right (550 px, a full
// screen on a phone), scrolling, with the Figma's one full-width button at its foot, as Investor › Contact's
// Add investor draws a drawer form (contributors Field + DS TextInput / Textarea / SelectMenu).
// - General: Campaign Name; Blockchain Network (the Active networks) · NFT Collection (the Presell
//   collections on that network); Number of NFTs to be sold (read-only, the collection's Utility Projects,
//   with the Figma's ⓘ) · Max Claimable NFTs per Wallet; NFT Price · Price Token (the network's coin and its
//   tokens); Campaign Start Date · Campaign End Date; Description.
// - NFT Placeholder (a card): NFT Name, Description, Image (one picture, its tile with a trash button).
// - Utility NFT Features (a card): Join to Exclusive Group; Subscription Offer (No / Free / Discounted
//   Subscription Offer); Discounted: Discounted Percentage (%) · Subscription Duration; Free: Subscription
//   Duration (the Figma never drew Free's fields; an offer needs to say how long it lasts).
// The rules are lib/admin/presell.ts campaignProblemsOf: each field says its problem once Create is pressed;
// until then the held button says what is missing first. The first wrong field takes focus.

import * as React from "react";
import { Banner, Button, Drawer, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { InfoTip } from "@/components/projects/editions/create-dialog";
import { Field } from "@/components/projects/details/contributors/parts";
import type { AdminCollection, ChainNetwork } from "@/lib/admin/chains";
import {
  CAMPAIGN_DESCRIPTION_MAX,
  CAMPAIGN_NAME_MAX,
  EMPTY_CAMPAIGN_DRAFT,
  OFFER_KINDS,
  OFFER_MONTHS,
  OFFER_WORD,
  campaignOfDraft,
  campaignProblemsOf,
  monthsWords,
  nftCountOf,
  priceTokensOf,
  todayOf,
  type Campaign,
  type CampaignDraft,
  type CampaignField,
  type SubscriptionOffer,
  type UtilityProject,
} from "@/lib/admin/presell";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { HELD, TAP } from "./presell-parts";
import { PictureField } from "./picture-field";

/** The moment a record is made (read when Save is pressed, never while drawing). */
const stampNow = () => Date.now();

const H3 = "m-0 text-lg font-semibold leading-lg text-text-primary";
/** Two fields side by side from a 480 px drawer, one under the other below it (Add investor's). */
const PAIR = "grid grid-cols-1 gap-8 [@container(min-width:480px)]:grid-cols-2";
const CARD = "flex flex-col gap-8 rounded-xl border border-solid border-border-subtle px-6 py-6";

/** The fields in the form's order: the first with a problem is the one the held button names and focus finds. */
const ORDER: readonly CampaignField[] = ["name", "networkId", "collectionId", "nftCount", "maxPerWallet", "price", "token", "startDay", "endDay", "description", "nftName", "offer", "pct", "months"];

const OFFER_OPTIONS: SelectOption<SubscriptionOffer["kind"]>[] = OFFER_KINDS.map((k) => ({ value: k, label: OFFER_WORD[k] }));
const MONTH_OPTIONS: SelectOption[] = OFFER_MONTHS.map((m) => ({ value: String(m), label: monthsWords(m) }));

export const NFT_COUNT_TIP = "This number is the Utility Projects in the selected NFT collection, one NFT each.";

export function CampaignFormDrawer({
  networks,
  collections,
  utility,
  campaigns,
  now,
  covered,
  onSave,
  onClose,
}: {
  networks: readonly ChainNetwork[];
  collections: readonly AdminCollection[];
  utility: readonly UtilityProject[];
  campaigns: readonly Campaign[];
  now: number;
  covered?: boolean;
  /** False when the browser refused the write: the drawer stays open and says so. */
  onSave: (c: Campaign) => boolean;
  onClose: () => void;
}) {
  const [d, setD] = React.useState<CampaignDraft>(EMPTY_CAMPAIGN_DRAFT);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const today = todayOf(now);
  const problems = campaignProblemsOf(d, { rows: campaigns, utility, collections, today, now });
  const first = ORDER.find((k) => problems[k]) ?? null;
  const show = (k: CampaignField) => (tried ? problems[k] : undefined);
  const set = <K extends keyof CampaignDraft>(k: K, v: CampaignDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const fieldId = (k: CampaignField) => `${id}-${k === "nftCount" ? "collectionId" : k}`;

  const active = networks.filter((n) => n.status === "active");
  const network = active.find((n) => n.id === d.networkId) ?? null;
  const networkOptions: SelectOption[] = active.map((n) => ({ value: n.id, label: n.name }));
  const collectionOptions: SelectOption[] = collections.filter((c) => c.type === "presell" && c.networkId === d.networkId).map((c) => ({ value: c.id, label: c.name }));
  const tokenOptions: SelectOption[] = priceTokensOf(network);
  const nftCount = d.collectionId ? nftCountOf(d.collectionId, utility) : 0;

  const pickNetwork = (networkId: string) =>
    setD((x) => {
      const n = active.find((y) => y.id === networkId) ?? null;
      const keepCollection = collections.some((c) => c.id === x.collectionId && c.networkId === networkId);
      const keepToken = priceTokensOf(n).some((t) => t.value === x.token);
      return { ...x, networkId, collectionId: keepCollection ? x.collectionId : "", token: keepToken ? x.token : "" };
    });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (first) {
      window.requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
      return;
    }
    if (!onSave(campaignOfDraft(d, utility, stampNow()))) setFailed(true);
  };

  const text = (k: "name" | "maxPerWallet" | "price" | "pct", label: string, props: React.ComponentProps<typeof TextInput>) => {
    const err = show(k);
    return (
      <Field label={label} htmlFor={fieldId(k)} error={err} errorId={`${fieldId(k)}-err`}>
        <TextInput
          id={fieldId(k)}
          size="lg"
          value={d[k]}
          onValueChange={(v) => set(k, v)}
          autoComplete="off"
          invalid={!!err}
          aria-invalid={!!err || undefined}
          aria-describedby={err ? `${fieldId(k)}-err` : undefined}
          {...props}
        />
      </Field>
    );
  };
  const date = (k: "startDay" | "endDay", label: string) => {
    const err = show(k);
    return (
      <Field label={label} htmlFor={fieldId(k)} error={err} errorId={`${fieldId(k)}-err`}>
        <TextInput
          id={fieldId(k)}
          size="lg"
          type="date"
          value={d[k]}
          min={k === "endDay" && d.startDay ? d.startDay : today}
          onValueChange={(v) => set(k, (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "") as DayKey | "")}
          invalid={!!err}
          aria-invalid={!!err || undefined}
          aria-describedby={err ? `${fieldId(k)}-err` : undefined}
        />
      </Field>
    );
  };
  const duration = (
    <SelectMenu
      id={fieldId("months")}
      label="Subscription Duration"
      placeholder="Select Duration"
      value={d.months === null ? null : String(d.months)}
      onChange={(v) => set("months", Number(v))}
      options={MONTH_OPTIONS}
      error={show("months")}
    />
  );

  return (
    <Drawer
      open
      onClose={onClose}
      covered={covered}
      title="Create Presell Campaign"
      footer={
        <div className="flex flex-col gap-3">
          <Button
            type="submit"
            form={`${id}-form`}
            hierarchy="primary"
            size="lg"
            className={cn("w-full", TAP, HELD)}
            aria-disabled={!!first || undefined}
            aria-describedby={first ? `${id}-reason` : undefined}
          >
            Create Presell Campaign
          </Button>
          {first && (
            <span id={`${id}-reason`} className="text-center text-sm leading-sm text-text-secondary">
              {tried ? "Fix the fields marked above to create the campaign." : problems[first]}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={save} noValidate className="relative flex flex-col gap-12 [container-type:inline-size]">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the campaign wasn&rsquo;t saved. Take out a picture or two and try again.</Banner>}

        <section className="flex flex-col gap-8">
          <h3 className={H3}>General</h3>
          {text("name", "Campaign Name", { placeholder: "Enter campaign name", maxLength: CAMPAIGN_NAME_MAX })}
          <div className={PAIR}>
            <SelectMenu
              id={fieldId("networkId")}
              label="Blockchain Network"
              placeholder="Select Preferred Blockchain"
              value={d.networkId || null}
              onChange={pickNetwork}
              options={networkOptions}
              error={show("networkId")}
            />
            <SelectMenu
              id={fieldId("collectionId")}
              label="NFT Collection"
              placeholder="Select Collection"
              value={d.collectionId || null}
              onChange={(v) => set("collectionId", v)}
              options={collectionOptions}
              disabled={!network || collectionOptions.length === 0}
              hint={!network ? "Choose the blockchain network first." : collectionOptions.length === 0 ? "This network has no Presell collection yet." : undefined}
              error={show("collectionId")}
            />
          </div>
          <div className={PAIR}>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor={`${id}-count`} className="text-md leading-md text-[color:var(--color-input-label)]">
                  Number of NFTs to be sold
                </label>
                <InfoTip label="What this number is" text={NFT_COUNT_TIP} wrap />
              </div>
              <TextInput id={`${id}-count`} size="lg" value={String(nftCount)} readOnly disabled aria-describedby={show("nftCount") ? `${id}-count-err` : undefined} />
              {show("nftCount") && (
                <span id={`${id}-count-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                  {problems.nftCount}
                </span>
              )}
            </div>
            {text("maxPerWallet", "Max Claimable NFTs per Wallet", { inputMode: "numeric", placeholder: "e.g. 5" })}
          </div>
          <div className={PAIR}>
            {text("price", "NFT Price", { inputMode: "decimal", placeholder: "e.g. 0.001" })}
            <SelectMenu
              id={fieldId("token")}
              label="Price Token"
              placeholder="Select Token"
              value={d.token || null}
              onChange={(v) => set("token", v)}
              options={tokenOptions}
              disabled={!network}
              hint={!network ? "Choose the blockchain network first." : undefined}
              error={show("token")}
            />
          </div>
          <div className={PAIR}>
            {date("startDay", "Campaign Start Date")}
            {date("endDay", "Campaign End Date")}
          </div>
          <Field label="Description" htmlFor={fieldId("description")} error={show("description")} errorId={`${fieldId("description")}-err`}>
            <Textarea
              id={fieldId("description")}
              value={d.description}
              onValueChange={(v) => set("description", v)}
              placeholder="Write campaign description here..."
              maxLength={CAMPAIGN_DESCRIPTION_MAX}
              rows={4}
              invalid={!!show("description")}
            />
          </Field>
        </section>

        <section className="flex flex-col gap-6">
          <h3 className={H3}>NFT Placeholder</h3>
          <div className={CARD}>
            <Field label="NFT Name" htmlFor={fieldId("nftName")} error={show("nftName")} errorId={`${fieldId("nftName")}-err`}>
              <TextInput
                id={fieldId("nftName")}
                size="lg"
                value={d.nftName}
                onValueChange={(v) => set("nftName", v)}
                placeholder="Enter NFT name here"
                maxLength={CAMPAIGN_NAME_MAX}
                invalid={!!show("nftName")}
                aria-invalid={!!show("nftName") || undefined}
                aria-describedby={show("nftName") ? `${fieldId("nftName")}-err` : undefined}
              />
            </Field>
            <Field label="Description" htmlFor={`${id}-nftDescription`}>
              <Textarea
                id={`${id}-nftDescription`}
                value={d.nftDescription}
                onValueChange={(v) => set("nftDescription", v)}
                placeholder="Write NFT description here..."
                maxLength={CAMPAIGN_DESCRIPTION_MAX}
                rows={4}
              />
            </Field>
            <PictureField
              id={`${id}-image`}
              label="Image"
              pictures={d.nftImage ? [d.nftImage] : []}
              max={1}
              onChange={(next) => set("nftImage", next[0] ?? null)}
              nameOf={() => "The placeholder picture"}
              hint="Buyers see this picture until you reveal the campaign."
            />
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <h3 className={H3}>Utility NFT Features</h3>
          <div className={CARD}>
            <CheckRow checked={d.exclusiveGroup} onChange={(v) => set("exclusiveGroup", v)} label="Join to Exclusive Group" />
            <SelectMenu<SubscriptionOffer["kind"]>
              id={fieldId("offer")}
              label="Subscription Offer"
              placeholder="Select Offer"
              value={d.offer || null}
              onChange={(v) => setD((x) => ({ ...x, offer: v, pct: v === "discount" ? x.pct : "", months: v === "none" ? null : x.months }))}
              options={OFFER_OPTIONS}
              error={show("offer")}
            />
            {d.offer === "discount" && (
              <div className={PAIR}>
                {text("pct", "Discounted Percentage (%)", { inputMode: "numeric", placeholder: "e.g. 10%" })}
                {duration}
              </div>
            )}
            {d.offer === "free" && duration}
          </div>
        </section>
      </form>
    </Drawer>
  );
}
