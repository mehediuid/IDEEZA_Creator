"use client";

// Tokens › ICO's token popups (Figma Super Admin V2 › ICO: Deposit Tokens 12969:65231, Withdraw Tokens
// 12969:64464), one shape for the three moves a campaign's contract makes with the admin's wallet:
// - Deposit Tokens: IDEEZA's $IDZ from the wallet into the contract (the Figma's grey panel with the
//   Wallet Address and its copy button, Deposit Amount; its button said "Withdraw", now "Deposit"; the
//   caption under it, AVAILABLE BALANCE, is what the wallet holds of this network's $IDZ);
// - Withdraw Tokens (the header's Withdraw Deposited Tokens): the deposited $IDZ nobody bought, back to the
//   wallet (Available Balance is what can come back);
// - Withdraw Tokens on the Withdraw Phase Payment Token page: a phase's payment coins to the wallet (the
//   Figma draws no popup for it; it is this one, in the phase's coin).
// An amount is checked by lib/admin/ico.ts amountProblemOf (up to what there is). The action happens on the
// button (no signature screen is drawn); the page says it in a toast with Undo.

import * as React from "react";
import { Button, ModalFrame, TextInput } from "@/components/ideeza";
import { COIN_IMAGE, countWords } from "@/lib/admin/tokens";
import { amountProblemOf } from "@/lib/admin/ico";
import { cn } from "@/lib/utils";
import { CopyAddress } from "../../chain/chain-parts";
import { TAP } from "./ico-parts";

const PANEL = "flex flex-col gap-6 rounded-xl bg-bg-subtle px-8 py-8";
const LABEL = "text-md leading-md text-text-secondary";

function AmountDialog({
  title,
  head,
  label,
  unit,
  max,
  action,
  foot,
  onSubmit,
  onClose,
}: {
  title: string;
  head: React.ReactNode;
  label: string;
  /** The coin, as the amount's unit ("IDZ", "USDT"). */
  unit: string;
  max: number;
  action: string;
  foot?: React.ReactNode;
  /** False when the browser refused the write: the dialog stays open and says so. */
  onSubmit: (amount: number) => boolean;
  onClose: () => void;
}) {
  const [text, setText] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const problem = amountProblemOf(text, max, `${countWords(max)} ${unit}`);
  const shown = tried ? problem : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) {
      document.getElementById(`${id}-amount`)?.focus();
      return;
    }
    if (!onSubmit(Number(text.replace(/,/g, "").trim()))) setFailed(true);
  };
  return (
    <ModalFrame open onClose={onClose} title={title} size="sm" sheet>
      <form onSubmit={submit} noValidate className="relative flex flex-col gap-8">
        <div className={PANEL}>
          {head}
          <div className="flex flex-col gap-3">
            <label htmlFor={`${id}-amount`} className={LABEL}>
              {label}
            </label>
            <TextInput
              id={`${id}-amount`}
              size="lg"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              onValueChange={setText}
              placeholder="Enter amount"
              suffix={unit}
              leading={
                unit === "IDZ" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={COIN_IMAGE} alt="" className="size-[16px] rounded-full" />
                ) : undefined
              }
              invalid={!!shown}
              aria-invalid={!!shown || undefined}
              aria-describedby={shown ? `${id}-err` : undefined}
            />
            {shown && (
              <span id={`${id}-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                {shown}
              </span>
            )}
          </div>
        </div>
        {failed && (
          <p role="alert" className="m-0 text-sm leading-sm text-text-error">
            This browser&rsquo;s storage is full, so it wasn&rsquo;t kept. Free some space and try again.
          </p>
        )}
        <div className="flex flex-col items-center gap-4">
          <Button type="submit" hierarchy="primary" size="lg" className={cn("w-full", TAP)}>
            {action}
          </Button>
          {foot}
        </div>
      </form>
    </ModalFrame>
  );
}

/** "Available Balance" and the amount, large, in brand ink (the Figma's withdraw popup). */
function Balance({ amount, unit }: { amount: number; unit: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className={LABEL}>Available Balance</span>
      <span className="text-3xl font-semibold leading-3xl tabular-nums text-text-brand">
        {countWords(amount)} {unit}
      </span>
    </div>
  );
}

export function DepositDialog({
  wallet,
  available,
  room,
  onSubmit,
  onClose,
}: {
  wallet: string;
  available: number;
  /** What the contract still takes before it holds the campaign's Max token sale. */
  room: number;
  onSubmit: (amount: number) => boolean;
  onClose: () => void;
}) {
  return (
    <AmountDialog
      title="Deposit Tokens"
      head={
        <div className="flex flex-col gap-2">
          <span className={LABEL}>Wallet Address</span>
          <CopyAddress address={wallet} what="wallet address" />
        </div>
      }
      label="Deposit Amount"
      unit="IDZ"
      max={Math.min(available, room)}
      action="Deposit"
      foot={<span className="text-xs font-medium uppercase leading-xs tracking-wide text-text-secondary">Available balance = {countWords(available)} IDZ</span>}
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}

export function WithdrawDialog({
  unit,
  available,
  onSubmit,
  onClose,
}: {
  unit: string;
  available: number;
  onSubmit: (amount: number) => boolean;
  onClose: () => void;
}) {
  return (
    <AmountDialog
      title="Withdraw Tokens"
      head={<Balance amount={available} unit={unit} />}
      label="Withdraw Tokens"
      unit={unit}
      max={available}
      action="Withdraw"
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}
