"use client";

// "Create New Stake Config" (Figma Super Admin V2 › Stake 12969:101837 … 100423, Grace Period 100253) and
// "Edit Stake Config" (102394), in the panel's own parts: a DS ModalFrame (a sheet on a phone), contributors
// Field + DS TextInput / Textarea / SelectMenu, CheckRow ticks, Cancel · the action on the right.
// - Create, in the Figma's order: Config Name, Description; what comes from the contract, shown not typed:
//   Blockchain, Stake Contract (short, with copy), Wallet Address (the admin's connected wallet, or Connect
//   Wallet), Stake Token; then Reward Token (IDZ, the network's coin, its ERC-20 tokens), APR (Annual
//   Percentage Rate), Reward Interval and Lockup Period (a number and a unit each), Grace Period only while
//   Auto Renewal is ticked, Active Stake Config. Units Year · Month · Week · Day · Hour · Minute.
//   The rules are lib/admin/stake-admin.ts configProblemsOf; Create Stake Config stays held with the first
//   thing missing under it. Creating acts on the chain: without a connected wallet "Connect a Wallet" first.
// - Edit: Config Name and Description only (the Figma's), Update. A creator-side config says creators keep
//   seeing the option as it was (its options are fixed in the creator side's code; Prototype only).

import * as React from "react";
import { Banner, Button, ModalFrame, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { Field } from "@/components/projects/details/contributors/parts";
import type { ChainNetwork } from "@/lib/admin/chains";
import {
  EMPTY_CONFIG_DRAFT,
  TIME_UNITS,
  configOfDraft,
  configProblemsOf,
  unitWord,
  type AdminStakeContract,
  type ConfigDraft,
  type StakeConfig,
  type TimeUnit,
} from "@/lib/admin/stake-admin";
import { cn } from "@/lib/utils";
import { ConnectWalletDialog, WalletLine } from "../connect-wallet";
import { useTokenWallet } from "../use-token-stores";
import { CopyText, HELD, TAP, rewardTokensOf, tokenWords } from "./stake-parts";

const UNIT_OPTIONS: SelectOption<TimeUnit>[] = TIME_UNITS.map((u) => ({ value: u, label: unitWord(u) }));
const ORDER: readonly (keyof ConfigDraft)[] = ["name", "description", "rewardToken", "apr", "intervalN", "lockN", "graceN"];
/** Shown, not typed: the field's box without a control. */
const SHOWN =
  "flex min-h-[40px] items-center justify-between gap-4 rounded-lg border border-solid border-border-subtle bg-bg-subtle px-6 py-3 text-md leading-md text-text-primary";

export const CREATOR_CONFIG_LINE =
  "Creators keep seeing this option as it was: its name, terms and Active state live in the creator side's own code (Prototype only).";

export function ConfigDialog({
  contract,
  network,
  editing,
  siblings,
  onSave,
  onClose,
}: {
  contract: AdminStakeContract;
  network: ChainNetwork | null;
  editing: StakeConfig | null;
  /** The contract's configs (a name is used once a contract). */
  siblings: readonly StakeConfig[];
  /** False when the browser refused the write. */
  onSave: (c: StakeConfig) => boolean;
  onClose: () => void;
}) {
  const wallet = useTokenWallet();
  const [d, setD] = React.useState<ConfigDraft>(editing ? { ...EMPTY_CONFIG_DRAFT, name: editing.name, description: editing.description } : EMPTY_CONFIG_DRAFT);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  /** "Connect a Wallet" is open: from the Wallet Address row ("row"), or from Create ("save", then it creates). */
  const [connecting, setConnecting] = React.useState<"row" | "save" | null>(null);
  const id = React.useId();
  const problems = configProblemsOf(d, siblings, editing?.id ?? null);
  const first = ORDER.find((k) => problems[k]) ?? null;
  const show = (k: keyof ConfigDraft) => (tried ? problems[k] : undefined);
  const set = <K extends keyof ConfigDraft>(k: K, v: ConfigDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const fieldId = (k: keyof ConfigDraft) => `${id}-${k}`;

  const save = () => {
    if (!onSave(configOfDraft(d, contract.id, editing, Date.now()))) setFailed(true);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (first) {
      window.requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
      return;
    }
    if (!editing && wallet.connected !== true) {
      setConnecting("save");
      return;
    }
    save();
  };

  const span = (label: string, n: "intervalN" | "lockN" | "graceN", unit: "intervalUnit" | "lockUnit" | "graceUnit") => {
    const err = show(n);
    return (
      <div role="group" aria-labelledby={`${fieldId(n)}-label`} className="flex flex-col gap-2">
        <span id={`${fieldId(n)}-label`} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
          {label}
        </span>
        <div className="grid grid-cols-2 gap-6">
          <TextInput
            id={fieldId(n)}
            size="lg"
            inputMode="numeric"
            value={d[n]}
            onValueChange={(v) => set(n, v)}
            placeholder="eg. 2"
            aria-label={`${label}, how many`}
            invalid={!!err}
            aria-invalid={!!err || undefined}
            aria-describedby={err ? `${fieldId(n)}-err` : undefined}
          />
          <SelectMenu<TimeUnit>
            ariaLabel={`${label}, unit`}
            placeholder="Select a unit"
            value={d[unit] || null}
            onChange={(v) => set(unit, v)}
            options={UNIT_OPTIONS}
          />
        </div>
        {err && (
          <span id={`${fieldId(n)}-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
            {err}
          </span>
        )}
      </div>
    );
  };

  const action = editing ? "Update" : "Create Stake Config";
  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        covered={!!connecting}
        title={editing ? "Edit Stake Config" : "Create New Stake Config"}
        description={editing ? `In ${contract.name}.` : undefined}
        size="sm"
        sheet
        footer={
          <div className="flex w-full flex-col items-end gap-3">
            <div className="flex flex-wrap items-center justify-end gap-6">
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                form={`${id}-form`}
                hierarchy="primary"
                size="md"
                className={cn(TAP, HELD)}
                aria-disabled={!!first || undefined}
                aria-describedby={first ? `${id}-reason` : undefined}
              >
                {action}
              </Button>
            </div>
            {first && (
              <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
                {tried ? `Fix the fields marked above to ${editing ? "update" : "create"} the config.` : problems[first]}
              </span>
            )}
          </div>
        }
      >
        <form id={`${id}-form`} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the config wasn&rsquo;t saved.</Banner>}
          {editing?.creator && <Banner tone="info">{CREATOR_CONFIG_LINE}</Banner>}
          <Field label="Config Name" htmlFor={fieldId("name")} error={show("name")} errorId={`${fieldId("name")}-err`}>
            <TextInput
              id={fieldId("name")}
              size="lg"
              value={d.name}
              onValueChange={(v) => set("name", v)}
              placeholder="Type Config Name"
              maxLength={60}
              autoComplete="off"
              invalid={!!show("name")}
              aria-invalid={!!show("name") || undefined}
              aria-describedby={show("name") ? `${fieldId("name")}-err` : undefined}
            />
          </Field>
          <Field label="Description" htmlFor={fieldId("description")} error={show("description")} errorId={`${fieldId("description")}-err`}>
            <Textarea
              id={fieldId("description")}
              value={d.description}
              onValueChange={(v) => set("description", v)}
              placeholder="Enter config description"
              maxLength={300}
              rows={4}
              invalid={!!show("description")}
            />
          </Field>
          {!editing && (
            <>
              <Field label="Blockchain">
                <div className={SHOWN}>{network?.name ?? "—"}</div>
              </Field>
              <Field label="Stake Contract">
                <div className={SHOWN}>
                  <CopyText value={contract.address} what="Contract address" />
                </div>
              </Field>
              <Field label="Wallet Address">
                <div className={SHOWN}>
                  <WalletLine onConnect={() => setConnecting("row")} />
                </div>
              </Field>
              <Field label="Stake Token">
                <div className={SHOWN}>{tokenWords(contract.stakeToken)}</div>
              </Field>
              <SelectMenu
                id={fieldId("rewardToken")}
                label="Reward Token"
                placeholder="Select Token"
                value={d.rewardToken || null}
                onChange={(v) => set("rewardToken", v)}
                options={rewardTokensOf(network)}
                error={show("rewardToken")}
              />
              <Field label="APR (Annual Percentage Rate)" htmlFor={fieldId("apr")} error={show("apr")} errorId={`${fieldId("apr")}-err`}>
                <TextInput
                  id={fieldId("apr")}
                  size="lg"
                  inputMode="decimal"
                  value={d.apr}
                  onValueChange={(v) => set("apr", v)}
                  placeholder="eg. 10%"
                  autoComplete="off"
                  invalid={!!show("apr")}
                  aria-invalid={!!show("apr") || undefined}
                  aria-describedby={show("apr") ? `${fieldId("apr")}-err` : undefined}
                />
              </Field>
              {span("Reward Interval", "intervalN", "intervalUnit")}
              {span("Lockup Period", "lockN", "lockUnit")}
              {d.autoRenewal && span("Grace Period", "graceN", "graceUnit")}
              <div className="flex flex-col gap-1">
                <CheckRow
                  checked={d.autoRenewal}
                  onChange={(v) => setD((x) => ({ ...x, autoRenewal: v, graceN: v ? x.graceN : "", graceUnit: v ? x.graceUnit : "" }))}
                  label="Auto Renewal (tick it to renew a stake by itself when its lockup ends)"
                />
                <CheckRow checked={d.active} onChange={(v) => set("active", v)} label="Active Stake Config" />
              </div>
            </>
          )}
        </form>
      </ModalFrame>
      <ConnectWalletDialog
        open={!!connecting}
        onClose={() => setConnecting(null)}
        onConnected={connecting === "save" ? save : undefined}
        action="Creating a stake config acts on the blockchain: connect the wallet that holds IDEEZA's $IDZ."
      />
    </>
  );
}
