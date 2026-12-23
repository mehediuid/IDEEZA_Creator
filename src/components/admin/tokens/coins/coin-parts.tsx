"use client";

// Tokens › $IDZ Token: the parts the list and Token Details share.
// - useCoinBook: the coins, the networks, the default coin and the ICO campaigns that sell each coin, read
//   from this browser (null until read).
// - useCoinActions: the row's ⋮ in the Figma's order (View Details · Mint Token · Delete · Make as Default),
//   each that can't act now greyed with why (lib/admin/tokens.ts deleteHoldOf; a coin already default or
//   on an inactive network can't be made default), the Delete confirm ("Delete IDEEZA Coin?", its words
//   fixed, danger), Mint Tokens, and every change said in a toast with Undo.
// - CoinName: the coin's picture beside its name (the Figma's thumbnail).

import * as React from "react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { ConfirmDialog, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { icoCampaignsOf, type IcoCampaign } from "@/lib/admin/ico";
import type { ChainNetwork } from "@/lib/admin/chains";
import { coinsOf, defaultCoinIdOf, deleteHoldOf, networkOfCoin, withDefault, withoutCoin, type CoinsStore, type IdzCoin } from "@/lib/admin/tokens";
import { useNetworks } from "../../chain/use-chain-stores";
import { adminHref } from "../../nav";
import { useCoins, useIco } from "../use-token-stores";
import { MintDialog } from "./mint-dialog";

export const COINS_HREF = adminHref("tokens/idz-token");
export const coinHref = (id: string) => `${COINS_HREF}/${encodeURIComponent(id)}`;
export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read. */
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export type CoinBook = {
  store: CoinsStore;
  coins: IdzCoin[];
  networks: ChainNetwork[];
  defaultId: string | null;
  campaigns: IcoCampaign[];
};

export function useCoinBook(): CoinBook | null {
  const { store } = useCoins();
  const { rows: networks } = useNetworks();
  const ico = useIco().store;
  return React.useMemo(() => {
    if (!store || !networks || !ico) return null;
    return { store, coins: coinsOf(store), networks, defaultId: defaultCoinIdOf(store), campaigns: icoCampaignsOf(ico) };
  }, [store, networks, ico]);
}

/** "Base Sepolia (Testnet)", or that its network is gone. */
export const chainNameOf = (c: IdzCoin, networks: readonly ChainNetwork[]) => networkOfCoin(c, networks)?.name ?? "A deleted network";

/** The ICO campaign that sells a coin, if one does. */
export const soldByOf = (c: IdzCoin, campaigns: readonly IcoCampaign[]) => campaigns.find((x) => x.coinId === c.id)?.name ?? null;

/** Why a coin can't be made the default now, or null. */
export function defaultHoldOf(c: IdzCoin, book: CoinBook): string | null {
  if (book.defaultId === c.id) return "This is the default coin already.";
  const n = networkOfCoin(c, book.networks);
  if (!n) return "Its network is gone from Blockchain Network, so it can't be the default.";
  if (n.status !== "active") return `${n.name} is inactive on Blockchain Network, so its coin can't be the default.`;
  return null;
}

/** "IDZ on Base Sepolia (Testnet)": how a toast names a coin. */
export const coinWords = (c: IdzCoin, networks: readonly ChainNetwork[]) => `${c.name} (${c.symbol}) on ${chainNameOf(c, networks)}`;

export function useCoinActions(book: CoinBook | null) {
  const toast = usePostToast();
  const { update, restore } = useCoins();
  const [deleting, setDeleting] = React.useState<IdzCoin | null>(null);
  const [minting, setMinting] = React.useState<IdzCoin | null>(null);

  const change = React.useCallback(
    (fn: (s: CoinsStore) => CoinsStore, words: string) => {
      if (!book) return;
      const before = book.store;
      if (!update(fn)) {
        toast("This browser's storage is full, so the change wasn't kept.");
        return;
      }
      toast(words, () => {
        restore(before);
      });
    },
    [book, update, restore, toast],
  );

  const menuOf = React.useCallback(
    (c: IdzCoin): MenuItem[] => {
      if (!book) return [];
      const delHold = deleteHoldOf(c, book.store, soldByOf(c, book.campaigns));
      const defHold = defaultHoldOf(c, book);
      return [
        { id: "details", label: "View Details", href: coinHref(c.id) },
        { id: "mint", label: "Mint Token", onSelect: () => setMinting(c) },
        { id: "delete", label: "Delete", danger: !delHold, disabled: !!delHold, hint: delHold ?? undefined, onSelect: () => setDeleting(c) },
        {
          id: "default",
          label: "Make as Default",
          disabled: !!defHold,
          hint: defHold ?? undefined,
          onSelect: () => change((s) => withDefault(s, c.id), `${coinWords(c, book.networks)} is the default coin now.`),
        },
      ];
    },
    [book, change],
  );

  const dialogs = (
    <>
      <ConfirmDialog
        open={!!deleting}
        title="Delete IDEEZA Coin?"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting && book) change((s) => withoutCoin(s, deleting.id), `${coinWords(deleting, book.networks)} is deleted.`);
          setDeleting(null);
        }}
      >
        Are you sure you want to delete {deleting ? <strong className="font-semibold text-text-primary">{deleting.name}</strong> : "this IDEEZA coin"}
        {deleting && book ? ` on ${chainNameOf(deleting, book.networks)}` : ""} from your list? It and its minting history leave the IDEEZA coin list.
      </ConfirmDialog>
      {minting && <MintDialog coin={minting} onClose={() => setMinting(null)} />}
    </>
  );

  return { menuOf, dialogs, openMint: setMinting };
}

/** The coin's picture beside its name. */
export function CoinName({ c, isDefault }: { c: IdzCoin; isDefault?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-4">
      <CoinPicture c={c} size={32} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{c.name}</span>
        {isDefault && <span className="sr-only">, the default coin</span>}
      </span>
    </span>
  );
}

export function CoinPicture({ c, size }: { c: IdzCoin; size: 32 | 160 }) {
  const box = size === 32 ? "size-[32px] rounded-md" : "size-[160px] rounded-xl";
  return c.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={c.image} alt="" className={`${box} shrink-0 border border-solid border-border-subtle bg-bg-subtle object-cover`} />
  ) : (
    <span aria-hidden className={`${box} shrink-0 bg-bg-subtle`} />
  );
}
