"use client";

// Tokens › $IDZ Token › "Mint Tokens" (Figma's Coin Minting flow 11322:14487: the popup without a wallet
// 11322:14708 and with one 11322:15835, "Connect a Wallet" 11322:14950 / 11322:15540, and the two results
// 11322:16085 / 11322:16313), opened from a row's Mint Token and from Token Details' Mint Token.
// - In the grey box: without a wallet, "Wallet Address" with Connect Wallet (the shared WalletLine and
//   ConnectWalletDialog); with one, "Current Balance" = IDEEZA's $IDZ on the coin's network
//   (lib/admin/token-dashboard.ts treasuryOf) and its dollars at the one IDZ price, and the coin's Token
//   Address short with its copy. Then "Mint Token Amount" (the Figma's "Ammount" and its "Enter Purchase
//   amount" fixed) with the problem under it (lib/admin/tokens.ts mintProblemOf: a whole number above 0,
//   no more than the supply left to mint).
// - "Confirm Mint Tokens": without a wallet it opens Connect a Wallet first and carries on once connected.
//   No signature screen (the Figma draws none): the mint happens on Confirm. If the chain can't take it
//   (mintFailureOf: the coin's network is inactive or gone), "Token Minting Unsuccessful" with "Why?"
//   saying the reason; else the mint is written, the toast says so with Undo, and "10,000 $IDZ has been
//   successfully minted." shows the real amount.
// - The foot's "AVAILABLE BALANCE = 100 METIC" and "1 IDZ = .8 META MASK" (a wallet named as a coin) are
//   the network's own coin, which pays the gas, and the one IDZ price.

import * as React from "react";
import { Alert02Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ModalFrame, TextInput, linkVariants } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { usePostToast } from "@/components/innovations/toast";
import { salesOf } from "@/lib/admin/private-sale";
import { vestingsOf } from "@/lib/admin/team-vesting";
import { treasuryOf } from "@/lib/admin/token-dashboard";
import { COIN_IMAGE, IDZ_PRICE, IDZ_SUPPLY, countWords, mintRoomOf, idzWords, mintFailureOf, mintOf, mintProblemOf, networkOfCoin, tokensOfText, usdWords, withMint, type IdzCoin } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { CopyAddress } from "../../chain/chain-parts";
import { useNetworks } from "../../chain/use-chain-stores";
import { useToday } from "../../dashboard/period";
import { ConnectWalletDialog, WalletLine } from "../connect-wallet";
import { useAirdrop, useCoins, useIco, useMinute, useSales, useStake, useTokenWallet, useVesting } from "../use-token-stores";
import { HELD, TAP } from "./coin-parts";

const LABEL = "m-0 text-md font-medium leading-md text-text-secondary";

/** "1 IDZ ≈ $0.025": the one IDZ price, as the creator side rounds it for a line. */
export const IDZ_RATE_WORDS = `1 IDZ ≈ $${IDZ_PRICE.toFixed(3)}`;

type Result = { kind: "done"; amount: number } | { kind: "failed"; why: string } | null;

export function MintDialog({ coin, onClose }: { coin: IdzCoin; onClose: () => void }) {
  const id = React.useId();
  const toast = usePostToast();
  const today = useToday();
  const now = useMinute();
  const coins = useCoins();
  const ico = useIco().store;
  const stake = useStake().store;
  const airdrop = useAirdrop().store;
  const sales = useSales().store;
  const vesting = useVesting().store;
  const { rows: networks } = useNetworks();
  const wallet = useTokenWallet();

  const [text, setText] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const [full, setFull] = React.useState(false);
  const [result, setResult] = React.useState<Result>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const network = networks ? networkOfCoin(coin, networks) : null;
  const balance = React.useMemo(() => {
    if (!coins.store || !ico || !stake || !airdrop || !sales || !vesting || !today || now === null) return null;
    return treasuryOf(coin.networkId, { coins: coins.store, ico, stake, airdrop, sales: salesOf(sales, today), vestings: vestingsOf(vesting, today), now });
  }, [coin.networkId, coins.store, ico, stake, airdrop, sales, vesting, today, now]);

  const problem = coins.store ? mintProblemOf(text, coin, coins.store) : null;
  // How much more can be minted: IDZ stops at the supply (every coin of it counts), another coin doesn't.
  const left = coins.store ? mintRoomOf(coin, coins.store) : null;
  const room =
    left === null ? undefined : coin.symbol.toUpperCase() !== "IDZ" ? `Whole ${coin.symbol} tokens.` : left > 0 ? `Up to ${countWords(left)} more $IDZ can be minted.` : `All ${countWords(IDZ_SUPPLY)} $IDZ are minted.`;
  const shown = tried ? problem : null;

  /** `connectedNow`: Connect a Wallet has just connected it (this render's wallet doesn't know yet). */
  const confirm = React.useCallback((connectedNow = false) => {
    setTried(true);
    if (!coins.store || !networks) return;
    // A whole number above 0 first; then the wallet; then the chain (an inactive network fails whatever is
    // asked); then the supply left to mint.
    const amount = tokensOfText(text);
    if (amount === null || amount <= 0 || !Number.isInteger(amount)) {
      inputRef.current?.focus();
      return;
    }
    if ((!wallet.connected && !connectedNow) || !wallet.address) {
      setConnecting(true);
      return;
    }
    const why = mintFailureOf(coin, networks);
    if (why) {
      setResult({ kind: "failed", why });
      return;
    }
    if (mintProblemOf(text, coin, coins.store)) {
      inputRef.current?.focus();
      return;
    }
    const before = coins.store;
    if (!coins.update((s) => withMint(s, mintOf(coin, amount, wallet.address as string, Date.now())))) {
      setFull(true);
      return;
    }
    setResult({ kind: "done", amount });
    toast(`${idzWords(amount)} minted on ${network?.name ?? "the coin's network"}.`, () => {
      coins.restore(before);
    });
  }, [coins, networks, text, coin, wallet.connected, wallet.address, network, toast]);

  if (result) return <MintResult result={result} onClose={onClose} />;

  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        covered={connecting}
        title="Mint Tokens"
        description={`${coin.name} (${coin.symbol}) on ${network?.name ?? "a deleted network"}`}
        size="sm"
        sheet
        initialFocus={inputRef}
        footer={
          <div className="flex w-full flex-col gap-6">
            <Button
              type="button"
              hierarchy="primary"
              size="lg"
              className={cn(TAP, HELD, "w-full")}
              aria-disabled={(tried && !!problem) || undefined}
              aria-describedby={shown ? `${id}-amount-err` : undefined}
              onClick={() => confirm()}
            >
              Confirm Mint Tokens
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm font-medium leading-sm text-text-secondary">
              <span>{network ? `Gas is paid in ${network.symbol} on ${network.name}` : "The coin's network is gone"}</span>
              <span className="tabular-nums">{IDZ_RATE_WORDS}</span>
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-8 rounded-xl bg-bg-subtle px-8 py-8">
          {full && <Banner tone="error">This browser&rsquo;s storage is full, so the mint wasn&rsquo;t kept.</Banner>}
          {wallet.connected ? (
            <div className="flex flex-col gap-4">
              <p className={LABEL}>Current Balance</p>
              <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={COIN_IMAGE} alt="" className="size-[32px] shrink-0 rounded-full" />
                <span className="text-3xl font-semibold leading-3xl tabular-nums text-text-brand">{balance === null ? "…" : `${countWords(balance)} IDZ`}</span>
                {balance !== null && <span className="text-md font-semibold leading-md tabular-nums text-text-primary">= {usdWords(balance * IDZ_PRICE)}</span>}
              </p>
              <span className="inline-flex flex-wrap items-center gap-2 self-start rounded-lg bg-bg-surface px-4 py-1 text-sm leading-sm text-text-secondary">
                Token Address:
                <CopyAddress address={coin.contract} what="token address" />
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-4">
              <p className={LABEL}>Wallet Address</p>
              <WalletLine onConnect={() => setConnecting(true)} />
            </div>
          )}
          <Field label="Mint Token Amount" htmlFor={`${id}-amount`} error={shown ?? undefined} errorId={`${id}-amount-err`} hint={room}>
            <TextInput
              ref={inputRef}
              id={`${id}-amount`}
              size="xl"
              inputMode="numeric"
              autoComplete="off"
              value={text}
              onValueChange={setText}
              placeholder="Enter mint amount"
              leading={
                // eslint-disable-next-line @next/next/no-img-element
                <img src={COIN_IMAGE} alt="" className="size-[16px] rounded-full" />
              }
              suffix="$IDZ"
              invalid={!!shown}
              aria-invalid={!!shown || undefined}
              aria-describedby={shown ? `${id}-amount-err` : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  confirm();
                }
              }}
            />
          </Field>
        </div>
      </ModalFrame>
      <ConnectWalletDialog
        open={connecting}
        onClose={() => setConnecting(false)}
        onConnected={() => {
          // Connected from Confirm: the mint carries on.
          if (tried) confirm(true);
        }}
        action="To mint $IDZ, connect the wallet that holds IDEEZA's $IDZ and pays the gas."
      />
    </>
  );
}

/** The Figma's result popups: the green check and the amount minted, or the warning with "Why?". */
function MintResult({ result, onClose }: { result: NonNullable<Result>; onClose: () => void }) {
  const id = React.useId();
  const [why, setWhy] = React.useState(false);
  const done = result.kind === "done";
  return (
    <ModalFrame open onClose={onClose} title={done ? "Tokens minted" : "Token Minting Unsuccessful"} labelledBy={`${id}-title`} size="xs" sheet>
      <div className="flex flex-col items-center gap-6 text-center">
        <span
          aria-hidden
          className={cn(
            "inline-flex size-[64px] items-center justify-center rounded-2xl",
            done ? "bg-[var(--color-bg-success-subtle)] text-[color:var(--color-icon-success)]" : "bg-[var(--color-bg-error-subtle)] text-[color:var(--color-icon-error)]",
          )}
        >
          <Icon icon={done ? CheckmarkCircle02Icon : Alert02Icon} size={32} />
        </span>
        <h2 id={`${id}-title`} className="m-0 text-md font-regular leading-md text-text-primary">
          {done ? `${idzWords(result.amount)} has been successfully minted.` : "Token Minting Unsuccessful"}
        </h2>
        {!done && (
          <>
            {/* The Figma's underlined "Why?": the DS link's look on a button that shows the reason. */}
            <button type="button" className={cn(linkVariants({ color: "brand", size: "md" }), "border-0 bg-transparent p-0 underline", TAP)} aria-expanded={why} onClick={() => setWhy((w) => !w)}>
              Why?
            </button>
            {why && (
              <p role="status" className="m-0 text-md leading-md text-text-secondary">
                {result.why}
              </p>
            )}
          </>
        )}
      </div>
    </ModalFrame>
  );
}
