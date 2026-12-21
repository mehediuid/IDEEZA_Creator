"use client";

// "Deposit Reward" (Figma Super Admin V2 › Stake 12969:98849, its Token list 98998, filled 99148), from a
// contract's ⋮ › Deposit Reward $IDZ: the reward a contract pays its stakers out of, put in from IDEEZA's
// wallet. In the panel's own parts: DS ModalFrame (a sheet on a phone), SelectMenu + TextInput, Cancel ·
// Deposit on the right.
// - Token: IDZ first, then the network's own coin and its ERC-20 tokens (the Figma's list, from Blockchain
//   Network). Deposit Amount: a whole number above 0; in IDZ no more than IDEEZA's wallet holds on the
//   contract's network ("Current Balance", lib/admin/token-dashboard.ts treasuryOf).
// - Deposit acts on the chain: without a connected wallet it opens "Connect a Wallet" first, then deposits.
//   The deposit is kept in this browser's Stake record and said in a toast with Undo (by the caller).

import * as React from "react";
import { Banner, Button, ModalFrame, SelectMenu, TextInput } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import type { ChainNetwork } from "@/lib/admin/chains";
import type { AdminStakeContract, RewardDeposit } from "@/lib/admin/stake-admin";
import { idzWords, txOf } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { ConnectWalletDialog } from "../connect-wallet";
import { useTokenWallet } from "../use-token-stores";
import { HELD, TAP, rewardTokensOf, tokenWords } from "./stake-parts";

export function depositProblemOf(token: string, amount: string, balance: number | null): { token?: string; amount?: string } {
  const e: { token?: string; amount?: string } = {};
  if (!token) e.token = "Pick the token to deposit.";
  const a = amount
    .replace(/\$?IDZ/gi, "")
    .replace(/,/g, "")
    .trim();
  if (!a) e.amount = "Type how many tokens to deposit.";
  else if (!/^\d+$/.test(a) || Number(a) <= 0) e.amount = "A whole number of tokens above 0.";
  else if (token === "IDZ" && balance !== null && Number(a) > balance) e.amount = `IDEEZA's wallet holds ${idzWords(balance)} on this network.`;
  return e;
}

export function DepositDialog({
  c,
  network,
  balance,
  onDeposit,
  onClose,
}: {
  c: AdminStakeContract;
  network: ChainNetwork | null;
  /** IDEEZA's IDZ on the contract's network; null while it's read. */
  balance: number | null;
  /** False when the browser refused the write. */
  onDeposit: (d: RewardDeposit) => boolean;
  onClose: () => void;
}) {
  const wallet = useTokenWallet();
  const [token, setToken] = React.useState("IDZ");
  const [amount, setAmount] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const id = React.useId();
  const problems = depositProblemOf(token, amount, balance);
  const first = problems.token ?? problems.amount ?? null;

  const deposit = () => {
    const at = Date.now();
    const n = Number(
      amount
        .replace(/\$?IDZ/gi, "")
        .replace(/,/g, "")
        .trim(),
    );
    if (!onDeposit({ id: `dep-${c.id}-${at}`, contractId: c.id, token, amount: n, at, tx: txOf(`reward-deposit:${c.id}:${at}`) })) setFailed(true);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (first) {
      window.requestAnimationFrame(() => document.getElementById(problems.token ? `${id}-token` : `${id}-amount`)?.focus());
      return;
    }
    if (wallet.connected !== true) {
      setConnecting(true);
      return;
    }
    deposit();
  };

  const balanceLine =
    token === "IDZ"
      ? balance === null
        ? "Reading IDEEZA's balance…"
        : `Current Balance: ${idzWords(balance)} on ${network?.name ?? "this network"}`
      : undefined;
  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        covered={connecting}
        title="Deposit Reward"
        description={`Into ${c.name}${network ? ` on ${network.name}` : ""}. Stakers' rewards are paid from it.`}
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
                Deposit
              </Button>
            </div>
            {first && (
              <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
                {tried ? "Fix the fields marked above to deposit." : first}
              </span>
            )}
          </div>
        }
      >
        <form id={`${id}-form`} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the deposit wasn&rsquo;t kept.</Banner>}
          <SelectMenu
            id={`${id}-token`}
            label="Token"
            placeholder="Select Token"
            value={token || null}
            onChange={setToken}
            options={rewardTokensOf(network)}
            error={tried ? problems.token : undefined}
          />
          <Field
            label="Deposit Amount"
            htmlFor={`${id}-amount`}
            error={tried ? problems.amount : undefined}
            errorId={`${id}-amount-err`}
            hint={balanceLine}
            hintId={`${id}-amount-hint`}
          >
            <TextInput
              id={`${id}-amount`}
              size="lg"
              inputMode="numeric"
              value={amount}
              onValueChange={setAmount}
              placeholder={`eg. 1000 ${tokenWords(token || "IDZ")}`}
              autoComplete="off"
              invalid={tried && !!problems.amount}
              aria-invalid={(tried && !!problems.amount) || undefined}
              aria-describedby={tried && problems.amount ? `${id}-amount-err` : balanceLine ? `${id}-amount-hint` : undefined}
            />
          </Field>
        </form>
      </ModalFrame>
      <ConnectWalletDialog
        open={connecting}
        onClose={() => setConnecting(false)}
        onConnected={deposit}
        action="Depositing a reward acts on the blockchain: connect the wallet that holds IDEEZA's $IDZ."
      />
    </>
  );
}
