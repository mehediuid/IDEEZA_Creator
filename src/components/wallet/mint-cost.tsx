"use client";

// Cost disclosure and the wallet fact line (P2-MINT-5), shared by the Brief
// form step and LISTING's form.
//
// MintCostRows — what a mint costs now. Sell and Give only; never for Save
// (v1's rule: no money on a save). Lazy: "To pay now · Nothing", the listing
// row (Sell), and who pays the network fee later. Instant: the mint fee, the
// network fee (named for its chain, "test ETH — no real cost"), the listing
// row, a rule, and "Total to pay now" in bold, then the estimate note.
//
// WalletFactLine — the info box beside it: what the wallet will be asked for
// ("You only sign — nothing is charged" / "Nothing is charged until you
// approve in your wallet") and where the wallet stands. Connecting and paying
// happen in the request dialog. Before the mint the maker may change which
// wallet mints and gets paid (owner 2026-12-13: "the wallet can be changed
// before the mint, and while it is a lazy mint"): with a connected wallet the
// line carries "Change wallet", a DS Menu of the demo accounts; after a lazy
// mint the rail's Payout wallet row keeps its own change (P2-MINT-11).
// The balance and the can't-afford warning are read from the wallet AND the
// marketplace (errata 29), so a seller's payouts count.
//
// Both carry TestnetDemoBadge: every demo money surface does.

import * as React from "react";
import { Button, Menu, TestnetDemoBadge } from "@/components/ideeza";
import type { Intent, Network } from "@/lib/brief/types";
import { useMarket } from "@/lib/market/market-store";
import { mintCostRows } from "@/lib/wallet/mint";
import { mintShortfallOf, walletFactLineOf, type MintShortfall } from "@/lib/wallet/request-view";
import type { MintType } from "@/lib/wallet/types";
import { makerId, readWallet, shortAddress, walletSwitchAccount } from "@/lib/wallet/demo-wallet";
import { DEMO_ACCOUNTS } from "@/lib/wallet/identities";
import type { AccountIndex } from "@/lib/wallet/types";
import { useDemoWallet, writeDemoWallet } from "@/lib/wallet/use-demo-wallet";
import { cn } from "@/lib/utils";
import { useWalletClock } from "./wallet-dialog";

const ESTIMATE_NOTE =
  "Estimate at fixed reference rates — live network pricing isn't wired yet. IDZ is IDEEZA's token, paid from your wallet; it is separate from the credits a build uses.";
const GIVE_LAZY_NOTE = "The first time someone takes it, their claim pays the network fee.";
const COPY_NOTE = "Minting records that you made this first — it does not stop someone copying the design.";

export function MintCostRows({
  type,
  network,
  intent,
  listing,
  className,
}: {
  type: MintType;
  network: Network;
  intent: Intent;
  /** Sell only: "Listing (Buy now)" and its amount, e.g. "0.5 ETH". */
  listing?: { label: string; amount: string };
  className?: string;
}) {
  if (intent === "save") return null;
  const rows = mintCostRows(type, network, intent === "sell" ? listing : undefined);
  return (
    <div className={cn("flex flex-col gap-4 rounded-lg bg-bg-surface-raised p-8", className)}>
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-bold uppercase tracking-caps text-text-tertiary">Cost</span>
        <TestnetDemoBadge />
      </div>
      {rows.map((r, i) => {
        if (!r.label && r.note) {
          const note = intent === "give" && type === "lazy" ? GIVE_LAZY_NOTE : r.note;
          return (
            <p key={`note-${i}`} className="text-md leading-relaxed text-text-tertiary">
              {note}
            </p>
          );
        }
        return (
          <React.Fragment key={`${r.label}-${i}`}>
            {/* `--color-border-subtle` is this card's own ground in light
                theme, so the rule steps off it. */}
            {r.bold && <div aria-hidden className="my-2 h-[var(--border-width-1)] bg-[var(--color-border-strong)]" />}
            <div
              className={cn(
                "flex flex-wrap justify-between gap-x-6",
                r.bold ? "text-md font-bold text-text-primary" : "text-md font-medium text-text-secondary",
              )}
            >
              <span>{r.label}</span>
              <span className="tabular-nums">
                {r.value}
                {r.note && <span className="font-regular text-text-tertiary"> {r.note}</span>}
              </span>
            </div>
          </React.Fragment>
        );
      })}
      {type === "instant" && <p className="text-sm leading-relaxed text-text-tertiary">{ESTIMATE_NOTE}</p>}
    </div>
  );
}

/**
 * Whether the maker's current account can pay an instant mint on `network`
 * right now (null: it can, it's lazy, or the wallet isn't read yet). The
 * Brief's firstMissing takes `missing`; a CTA takes it as its description.
 */
export function useMintShortfall(type: MintType, network: Network): MintShortfall | null {
  const wallet = useDemoWallet();
  const { data: market } = useMarket();
  const now = useWalletClock();
  return mintShortfallOf(wallet, type, network, { market, now });
}

export function WalletFactLine({
  type,
  network,
  id,
  className,
  changeable = true,
}: {
  type: MintType;
  network: Network;
  /** For a CTA's aria-describedby. */
  id?: string;
  className?: string;
  /** False once the token is on chain: its wallet is fixed from then on. */
  changeable?: boolean;
}) {
  const wallet = useDemoWallet();
  const { data: market } = useMarket();
  const now = useWalletClock();
  const fact = walletFactLineOf(wallet, { type, network }, { market, now });
  const warning = fact.tone === "warning";
  return (
    <div
      id={id}
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-solid px-7 py-6",
        warning
          ? "border-[var(--color-border-warning)] bg-bg-warning-subtle"
          : "border-[var(--color-border-blue)] bg-bg-info-subtle",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-md font-semibold text-text-primary">{fact.heading}</span>
        <TestnetDemoBadge />
      </div>
      {!wallet ? (
        // Not read yet: a reserved line, never a flash of "No wallet connected" (P2-MINT-1).
        <span aria-hidden className="block h-[20px] w-3/4 rounded-md bg-bg-subtle" />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p className={cn("min-w-0 flex-1 text-md leading-relaxed", warning ? "font-medium text-text-primary" : "text-text-secondary")}>
            {fact.line}
          </p>
          {changeable && wallet.identities[makerId(wallet.account)]?.connected === true && <ChangeWallet account={wallet.account} />}
        </div>
      )}
      <p className="text-md leading-relaxed text-text-secondary">{COPY_NOTE}</p>
    </div>
  );
}

/** "Change wallet": which demo account mints this and is paid for its sales. The switch keeps the
 *  connection (a real wallet's account switch), so the line under it names the new account at once. */
function ChangeWallet({ account }: { account: AccountIndex }) {
  return (
    <Menu
      label="Change wallet"
      align="end"
      items={DEMO_ACCOUNTS.map((a) => ({
        id: `account-${a.index}`,
        label: a.label,
        hint: shortAddress(a.address),
        selected: a.index === account,
        onSelect: () => {
          if (a.index === account) return;
          writeDemoWallet(walletSwitchAccount(readWallet(), a.index as AccountIndex));
        },
      }))}
      trigger={(props) => (
        <Button {...props} type="button" hierarchy="secondary" size="sm">
          Change wallet
        </Button>
      )}
    />
  );
}
