"use client";

// Create New Campaign / Edit Campaign (Figma Super Admin V2 › ICO / Campaign Creation 12851:81169: the empty
// form 73:23098, its Blockchain and ICO Token lists, the End Date / Lockup Period calendars and time pickers,
// the filled form 12850:105232 and Edit 12850:106771), in the panel's own parts: a DS ModalFrame (a sheet on
// a phone) with contributors Field + DS TextInput / SelectMenu and the CheckRow tick, as the Figma's popup.
// - Campaign Name; Select Blockchain (Blockchain Network's rows; an inactive one greyed with why); Select
//   ICO Token (the chosen network's IDZ coins from $IDZ Token: the Figma's list also held "ETH" and a
//   network's name, which aren't tokens IDEEZA sells); End Date and Lockup Period, each a day and a time
//   (the browser's own date and time pickers in place of the Figma's calendar and its 6 : 12 AM wheel; the
//   Lockup Period is the moment buyers can claim, as drawn); Max Token to be sold under the campaign;
//   Purchase Enabled. Cancel · Deploy Campaign (Update when editing).
// - Edit keeps the Blockchain and the token (the contract is deployed there): both shown, locked, with why.
// - The rules are lib/admin/ico.ts icoProblemsOf: each field says its problem once Deploy is pressed; until
//   then the held button says what is missing first. The first wrong field takes focus.
// - Deploying (and updating) acts on the chain: with no wallet connected, "Connect a Wallet" comes first and
//   the deploy goes on once it is.

import * as React from "react";
import { Banner, Button, ModalFrame, SelectMenu, TextInput, type SelectOption } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { Field } from "@/components/projects/details/contributors/parts";
import type { ChainNetwork } from "@/lib/admin/chains";
import { EMPTY_ICO_DRAFT, ICO_NAME_MAX, draftOfIco, icoOfDraft, icoProblemsOf, type IcoCampaign, type IcoDraft } from "@/lib/admin/ico";
import { momentOfFields, type IdzCoin } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { ConnectWalletDialog } from "../connect-wallet";
import { useTokenWallet } from "../use-token-stores";
import { HELD, TAP, stampNow } from "./ico-parts";

type Key = keyof IcoDraft;
/** The fields in the form's order: the first with a problem is the one the held button names and focus finds. */
const ORDER: readonly Key[] = ["name", "networkId", "coinId", "endDay", "endTime", "lockDay", "lockTime", "maxSale"];
const PAIR = "grid grid-cols-1 gap-4 [@container(min-width:400px)]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";

export function CampaignFormDialog({
  editing,
  rows,
  sold,
  networks,
  coins,
  now,
  onSave,
  onClose,
}: {
  /** The campaign being edited, or null for a new one. */
  editing: IcoCampaign | null;
  rows: readonly IcoCampaign[];
  /** What the edited campaign has sold already (its Max token sale can't go under it). */
  sold: number;
  networks: readonly ChainNetwork[];
  coins: readonly IdzCoin[];
  now: number;
  /** False when the browser refused the write: the dialog stays open and says so. */
  onSave: (c: IcoCampaign) => boolean;
  onClose: () => void;
}) {
  const [d, setD] = React.useState<IcoDraft>(() => (editing ? draftOfIco(editing) : EMPTY_ICO_DRAFT));
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const wallet = useTokenWallet();
  const id = React.useId();

  const coinOk = (coinId: string, networkId: string) => coins.find((c) => c.id === coinId)?.networkId === networkId;
  const problems = icoProblemsOf(d, { rows, editing, sold, now, coinOk, momentOf: momentOfFields });
  const first = ORDER.find((k) => problems[k]) ?? null;
  const show = (k: Key) => (tried ? problems[k] : undefined);
  const set = <K extends Key>(k: K, v: IcoDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const fieldId = (k: Key) => `${id}-${k}`;

  const networkOptions: SelectOption[] = networks.map((n) => ({
    value: n.id,
    label: n.name,
    disabled: n.status !== "active" && n.id !== editing?.networkId,
    sub: n.status !== "active" ? "Inactive on Blockchain Network" : undefined,
  }));
  const onNetwork = coins.filter((c) => c.networkId === d.networkId);
  const coinOptions: SelectOption[] = onNetwork.map((c) => ({ value: c.id, label: `$${c.symbol}`, sub: c.name }));
  // A deployed campaign whose coin left $IDZ Token still names what it sells.
  if (editing && !coinOptions.some((o) => o.value === editing.coinId)) coinOptions.push({ value: editing.coinId, label: "$IDZ" });

  const pickNetwork = (networkId: string) =>
    setD((x) => {
      const keep = coins.some((c) => c.id === x.coinId && c.networkId === networkId);
      const only = coins.filter((c) => c.networkId === networkId);
      // One IDZ coin on the network: picked for you (it is the only token a campaign can sell there).
      return { ...x, networkId, coinId: keep ? x.coinId : only.length === 1 ? only[0].id : "" };
    });

  const deploy = () => {
    if (!onSave(icoOfDraft(d, editing, stampNow(), momentOfFields))) setFailed(true);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (first) {
      window.requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
      return;
    }
    if (!wallet.connected) {
      setConnecting(true);
      return;
    }
    deploy();
  };

  const moment = (day: "endDay" | "lockDay", time: "endTime" | "lockTime", label: string, timeLabel: string) => {
    const err = show(day) ?? show(time);
    const errId = `${fieldId(day)}-err`;
    return (
      <Field label={label} htmlFor={fieldId(day)} error={err} errorId={errId}>
        <div className={PAIR}>
          <TextInput
            id={fieldId(day)}
            size="lg"
            type="date"
            value={d[day]}
            onValueChange={(v) => set(day, /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "")}
            invalid={!!show(day)}
            aria-invalid={!!show(day) || undefined}
            aria-describedby={err ? errId : undefined}
          />
          <TextInput
            id={fieldId(time)}
            size="lg"
            type="time"
            aria-label={timeLabel}
            value={d[time]}
            onValueChange={(v) => set(time, /^\d{2}:\d{2}$/.test(v) ? v : "")}
            invalid={!!show(time)}
            aria-invalid={!!show(time) || undefined}
            aria-describedby={err ? errId : undefined}
          />
        </div>
      </Field>
    );
  };

  const action = editing ? "Update" : "Deploy Campaign";
  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        covered={connecting}
        title={editing ? "Edit Campaign" : "Create New Campaign"}
        size="sm"
        sheet
        footer={
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-6">
              <Button type="button" hierarchy="secondary" size="lg" className={TAP} onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                form={`${id}-form`}
                hierarchy="primary"
                size="lg"
                className={cn(TAP, HELD)}
                aria-disabled={!!first || undefined}
                aria-describedby={first ? `${id}-reason` : undefined}
              >
                {action}
              </Button>
            </div>
            {first && (
              <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
                {tried ? `Fix the fields marked above to ${editing ? "update" : "deploy"} the campaign.` : problems[first]}
              </span>
            )}
          </div>
        }
      >
        <form id={`${id}-form`} onSubmit={submit} noValidate className="relative flex flex-col gap-8 [container-type:inline-size]">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the campaign wasn&rsquo;t saved. Free some space and try again.</Banner>}
          <Field label="Campaign Name" htmlFor={fieldId("name")} error={show("name")} errorId={`${fieldId("name")}-err`}>
            <TextInput
              id={fieldId("name")}
              size="lg"
              value={d.name}
              onValueChange={(v) => set("name", v)}
              placeholder="Type a name"
              maxLength={ICO_NAME_MAX}
              autoComplete="off"
              invalid={!!show("name")}
              aria-invalid={!!show("name") || undefined}
              aria-describedby={show("name") ? `${fieldId("name")}-err` : undefined}
            />
          </Field>
          <SelectMenu
            id={fieldId("networkId")}
            label="Select Blockchain"
            placeholder="Select blockchain"
            value={d.networkId || null}
            onChange={pickNetwork}
            options={networkOptions}
            disabled={!!editing}
            hint={editing ? "The contract is deployed on this blockchain, so it stays." : undefined}
            error={show("networkId")}
          />
          <SelectMenu
            id={fieldId("coinId")}
            label="Select ICO Token"
            placeholder="Select ICO Token"
            value={d.coinId || null}
            onChange={(v) => set("coinId", v)}
            options={coinOptions}
            disabled={!!editing || !d.networkId || coinOptions.length === 0}
            hint={
              editing
                ? "The contract sells this token, so it stays."
                : !d.networkId
                  ? "Choose the blockchain first."
                  : coinOptions.length === 0
                    ? "This blockchain has no $IDZ yet. Add it on $IDZ Token first."
                    : undefined
            }
            error={show("coinId")}
          />
          {moment("endDay", "endTime", "End Date", "End time")}
          {moment("lockDay", "lockTime", "Lockup Period", "Lockup time")}
          <Field label="Max Token to be sold under the campaign" htmlFor={fieldId("maxSale")} error={show("maxSale")} errorId={`${fieldId("maxSale")}-err`}>
            <TextInput
              id={fieldId("maxSale")}
              size="lg"
              inputMode="numeric"
              value={d.maxSale}
              onValueChange={(v) => set("maxSale", v)}
              placeholder="Enter Token Max amount"
              suffix="$IDZ"
              autoComplete="off"
              invalid={!!show("maxSale")}
              aria-invalid={!!show("maxSale") || undefined}
              aria-describedby={show("maxSale") ? `${fieldId("maxSale")}-err` : undefined}
            />
          </Field>
          <CheckRow checked={d.purchaseEnabled} onChange={(v) => set("purchaseEnabled", v)} label="Purchase Enabled" />
        </form>
      </ModalFrame>
      <ConnectWalletDialog
        open={connecting}
        onClose={() => setConnecting(false)}
        onConnected={deploy}
        action={
          editing
            ? "To update the campaign's contract, connect the wallet that deployed it."
            : "To deploy the campaign's contract, connect the wallet that holds IDEEZA's $IDZ."
        }
      />
    </>
  );
}
