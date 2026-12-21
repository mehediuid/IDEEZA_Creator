"use client";

// "Create New Stake Contract" (Figma Super Admin V2 › Stake 12969:99297 … 99764) and its Edit (the Figma's
// row ⋮ › Edit draws no dialog; it is the same form, its blockchain and token locked once deployed), in the
// panel's own parts: a DS ModalFrame (a sheet on a phone), contributors Field + DS TextInput / Textarea /
// SelectMenu, Cancel · Deploy Contract (Edit: Save) on the right.
// - Contract Name, Description, Blockchain (Blockchain Network's rows; an inactive one greyed with why),
//   Stake Token (that network's IDZ coin from $IDZ Token), Max Token Amount in Contract, Max Token Per
//   Wallet. The rules are lib/admin/stake-admin.ts contractProblemsOf (the staking share of the supply,
//   per wallet ≤ the contract's most, never under what is staked now).
// - Deploy Contract stays held (with the first thing missing under it) until the form is right — the
//   Figma lit it with fields empty. Deploying acts on the chain: without a connected wallet it opens
//   "Connect a Wallet" first, then deploys (no signature screen, as the Figma draws none).
// - A creator-side contract's Edit says its changes stay on this page (Prototype only).

import * as React from "react";
import { Banner, Button, ModalFrame, SelectMenu, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { coinsOf } from "@/lib/admin/tokens";
import {
  EMPTY_CONTRACT_DRAFT,
  contractOfDraft,
  contractProblemsOf,
  draftOfContract,
  type AdminStakeContract,
  type ContractDraft,
} from "@/lib/admin/stake-admin";
import { cn } from "@/lib/utils";
import { useNetworks } from "../../chain/use-chain-stores";
import { ConnectWalletDialog } from "../connect-wallet";
import { useCoins, useTokenWallet } from "../use-token-stores";
import { HELD, TAP } from "./stake-parts";

/** The moment a record is made (read when the button is pressed, never while drawing). */
const stampNow = () => Date.now();
/** "1,000 $IDZ" typed in a field: the number only, for the rules. */
const tokensIn = (t: string) => t.replace(/\$?IDZ/gi, "").trim();
const ORDER: readonly (keyof ContractDraft)[] = ["name", "description", "networkId", "stakeToken", "maxAmount", "maxPerWallet"];

export function ContractDialog({
  editing,
  rows,
  staked,
  onSave,
  onClose,
}: {
  editing: AdminStakeContract | null;
  rows: readonly AdminStakeContract[];
  /** What is staked in the contract now (an Edit can't cap it below that). */
  staked: number;
  /** False when the browser refused the write. */
  onSave: (c: AdminStakeContract) => boolean;
  onClose: () => void;
}) {
  const nets = useNetworks().rows;
  const coins = useCoins().store;
  const wallet = useTokenWallet();
  const [d, setD] = React.useState<ContractDraft>(editing ? draftOfContract(editing) : EMPTY_CONTRACT_DRAFT);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const id = React.useId();

  const clean: ContractDraft = { ...d, maxAmount: tokensIn(d.maxAmount), maxPerWallet: tokensIn(d.maxPerWallet) };
  const problems = contractProblemsOf(clean, rows, editing, staked);
  const first = ORDER.find((k) => problems[k]) ?? null;
  const show = (k: keyof ContractDraft) => (tried ? problems[k] : undefined);
  const set = <K extends keyof ContractDraft>(k: K, v: ContractDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const fieldId = (k: keyof ContractDraft) => `${id}-${k}`;

  const networks = nets ?? [];
  const network = networks.find((n) => n.id === d.networkId) ?? null;
  const networkOptions: SelectOption[] = networks.map((n) => ({
    value: n.id,
    label: n.name,
    sub: n.status === "active" ? `Chain ID ${n.chainId}` : "Inactive on Blockchain Network",
    // A deployed contract keeps its (perhaps now inactive) network shown.
    disabled: n.status !== "active" && n.id !== editing?.networkId,
  }));
  const idz = coins && network ? coinsOf(coins).filter((c) => c.networkId === network.id && c.symbol.toUpperCase() === "IDZ") : [];
  const tokenOptions: SelectOption[] = idz.map((c) => ({ value: c.symbol, label: `$${c.symbol}`, sub: c.name }));
  const tokenHint = editing
    ? "A deployed contract keeps its token."
    : !network
      ? "Pick the blockchain first."
      : idz.length === 0
        ? `${network.name} has no IDZ coin yet. Add one on $IDZ Token.`
        : undefined;

  const pickNetwork = (networkId: string) =>
    setD((x) => {
      const has = coins ? coinsOf(coins).some((c) => c.networkId === networkId && c.symbol.toUpperCase() === "IDZ") : false;
      return { ...x, networkId, stakeToken: has ? "IDZ" : "" };
    });

  const deploy = () => {
    const chainId = network?.chainId ?? editing?.chainId ?? 0;
    if (!onSave(contractOfDraft(clean, editing, chainId, stampNow()))) setFailed(true);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (first) {
      window.requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
      return;
    }
    if (!editing && wallet.connected !== true) {
      setConnecting(true);
      return;
    }
    deploy();
  };

  const text = (k: "name" | "maxAmount" | "maxPerWallet", label: string, props: React.ComponentProps<typeof TextInput>) => {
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

  const action = editing ? "Save" : "Deploy Contract";
  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        covered={connecting}
        title={editing ? "Edit Stake Contract" : "Create New Stake Contract"}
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
                {tried ? `Fix the fields marked above to ${editing ? "save" : "deploy"} the contract.` : problems[first]}
              </span>
            )}
          </div>
        }
      >
        <form id={`${id}-form`} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the contract wasn&rsquo;t saved.</Banner>}
          {editing?.creator && (
            <Banner tone="info">
              Creators see this contract in their wallet. They keep seeing its name and limits as before: only Pause and Block reach them (Prototype only).
            </Banner>
          )}
          {text("name", "Contract Name", { placeholder: "Type Contract Name", maxLength: 60 })}
          <Field label="Description" htmlFor={fieldId("description")} error={show("description")} errorId={`${fieldId("description")}-err`}>
            <Textarea
              id={fieldId("description")}
              value={d.description}
              onValueChange={(v) => set("description", v)}
              placeholder="Enter contract description"
              maxLength={300}
              rows={4}
              invalid={!!show("description")}
            />
          </Field>
          <SelectMenu
            id={fieldId("networkId")}
            label="Blockchain"
            placeholder="Select Blockchain"
            value={d.networkId || null}
            onChange={pickNetwork}
            options={networkOptions}
            disabled={!!editing || !nets}
            hint={editing ? "A deployed contract stays on its blockchain." : undefined}
            error={show("networkId")}
          />
          <SelectMenu
            id={fieldId("stakeToken")}
            label="Stake Token"
            placeholder="Select Token"
            value={d.stakeToken || null}
            onChange={(v) => set("stakeToken", v)}
            options={tokenOptions}
            disabled={!!editing || tokenOptions.length === 0}
            hint={tokenHint}
            error={show("stakeToken")}
          />
          {text("maxAmount", "Max Token Amount in Contract", { inputMode: "numeric", placeholder: "eg. 1000 $IDZ" })}
          {text("maxPerWallet", "Max Token Per Wallet", { inputMode: "numeric", placeholder: "eg. 1000 $IDZ" })}
        </form>
      </ModalFrame>
      <ConnectWalletDialog
        open={connecting}
        onClose={() => setConnecting(false)}
        onConnected={deploy}
        action="Deploying a stake contract acts on the blockchain: connect the wallet that holds IDEEZA's $IDZ."
      />
    </>
  );
}
