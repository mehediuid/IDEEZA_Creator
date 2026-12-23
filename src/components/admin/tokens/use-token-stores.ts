"use client";

// The records the Tokens pages keep in this browser (Prototype only), each read through
// useSyncExternalStore so a list, a details page, a dialog and every open tab see the same thing (the
// shape of components/admin/chain/use-chain-stores.ts):
// - ideeza:admin:tokens:coins — IDZ coins added, edited, deleted, made default; mints (lib/admin/tokens.ts);
// - ideeza:admin:tokens:ico — ICO campaigns, phases, whitelist wallets, deposits, withdrawals, referral
//   decisions (lib/admin/ico.ts);
// - ideeza:admin:tokens:private-sale — private sales and their releases (lib/admin/private-sale.ts);
// - ideeza:admin:tokens:airdrop — airdrops sent, requests approved, outside contracts (lib/admin/airdrop.ts);
// - ideeza:admin:tokens:stake — stake contracts and configs, reward deposits (lib/admin/stake-admin.ts);
//   a creator-side contract's Pause / Block goes to the creator side's own record (useStakeAdmin);
// - ideeza:admin:tokens:team-vesting — vestings and releases (lib/admin/team-vesting.ts);
// The wallet is this browser's demo wallet (useTokenWallet), the same one the sidebar's wallet button shows.
// A write reports whether the browser took it (a full browser refuses).

import * as React from "react";
import { COINS_KEY, coinsStoreOf, type CoinsStore } from "@/lib/admin/tokens";
import { offTimesOf } from "@/lib/admin/chains";
import { worldOf } from "@/lib/admin/payroll-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { ICO_KEY, icoStoreOf, withNetworkOffs, type IcoStore } from "@/lib/admin/ico";
import { SALE_KEY, saleStoreOf, salesOf, type PrivateSale, type SaleStore } from "@/lib/admin/private-sale";
import { AIRDROP_KEY, airdropStoreOf, type AirdropStore } from "@/lib/admin/airdrop";
import { STAKE_STORE_KEY, stakeStoreOf, withSharedStatus, type StakeStore } from "@/lib/admin/stake-admin";
import { VESTING_KEY, vestingStoreOf, vestingsOf, type Vesting, type VestingStore } from "@/lib/admin/team-vesting";
import { treasuryOf } from "@/lib/admin/token-dashboard";
import { fieldsOf } from "@/lib/admin/tokens";
import { demoAddress, makerId, walletConnect, walletDisconnect } from "@/lib/wallet/demo-wallet";
import { useDemoWallet, writeDemoWallet } from "@/lib/wallet/use-demo-wallet";
import { useStakeAdmin } from "@/lib/wallet/use-earn-stores";
import { useNetworks } from "../chain/use-chain-stores";
import { usePayroll } from "../finance/journal/use-journal";
import { useInvestorContacts } from "../investors/use-investor-contacts";
import { tellPresale } from "./tell-presale";

type Slot<T> = { key: string; parse: (raw: unknown) => T; cache: { raw: string | null; value: T } | null; listeners: Set<() => void> };
const slot = <T,>(key: string, parse: (raw: unknown) => T): Slot<T> => ({ key, parse, cache: null, listeners: new Set() });

function readSlot<T>(s: Slot<T>): T {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(s.key);
  } catch {
    raw = null;
  }
  if (s.cache && s.cache.raw === raw) return s.cache.value;
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  s.cache = { raw, value: s.parse(parsed) };
  return s.cache.value;
}

function subscribeSlot<T>(s: Slot<T>, onChange: () => void) {
  s.listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === s.key) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    s.listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function writeSlot<T>(s: Slot<T>, value: T): boolean {
  try {
    window.localStorage.setItem(s.key, JSON.stringify(value));
  } catch {
    return false;
  }
  s.listeners.forEach((l) => l());
  if (s.key === ICO_KEY) tellPresale();
  return true;
}

export type RecordApi<S> = {
  /** Null until the page has read this browser. */
  store: S | null;
  /** Change the record from what this browser holds now; false when the browser's storage is full. */
  update: (change: (s: S) => S) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (s: S) => boolean;
};

function useRecord<S>(s: Slot<S>): RecordApi<S> {
  const store = React.useSyncExternalStore(
    React.useCallback((cb) => subscribeSlot(s, cb), [s]),
    () => readSlot(s),
    () => null,
  );
  const update = React.useCallback((change: (x: S) => S) => writeSlot(s, change(readSlot(s))), [s]);
  const restore = React.useCallback((x: S) => writeSlot(s, x), [s]);
  return { store, update, restore };
}

const COINS = slot<CoinsStore>(COINS_KEY, coinsStoreOf);
const ICO = slot<IcoStore>(ICO_KEY, icoStoreOf);
const SALES = slot<SaleStore>(SALE_KEY, saleStoreOf);
const AIRDROP = slot<AirdropStore>(AIRDROP_KEY, airdropStoreOf);
const STAKE = slot<StakeStore>(STAKE_STORE_KEY, stakeStoreOf);
const VESTING = slot<VestingStore>(VESTING_KEY, vestingStoreOf);

export const useCoins = () => useRecord(COINS);
/** The ICO record as the networks have it: a campaign on an Inactive network is paused from that moment. */
export function useIco(): RecordApi<IcoStore> {
  const api = useRecord(ICO);
  const networks = useNetworks().rows;
  const store = React.useMemo(() => (api.store && networks ? withNetworkOffs(api.store, offTimesOf(networks)) : null), [api.store, networks]);
  return { ...api, store };
}
export const useSales = () => useRecord(SALES);
export const useAirdrop = () => useRecord(AIRDROP);
/** The Stake record with the creator side's pauses and blocks of its own contracts laid over it. */
export function useStake(): RecordApi<StakeStore> {
  const api = useRecord(STAKE);
  const shared = useStakeAdmin();
  const store = React.useMemo(() => (api.store && shared ? withSharedStatus(api.store, shared) : null), [api.store, shared]);
  return { ...api, store };
}
/** Every private sale, with the investors as Investor › Contact has them now; null until read. */
export function useSaleRows(today: DayKey | null): PrivateSale[] | null {
  const { store } = useRecord(SALES);
  const contacts = useInvestorContacts().store;
  return React.useMemo(() => (store && contacts && today ? salesOf(store, today, contacts) : null), [store, contacts, today]);
}
/** Every vesting, with the people as the payroll has them now; null until read. */
export function useVestingRows(today: DayKey | null): Vesting[] | null {
  const { store } = useRecord(VESTING);
  const payroll = usePayroll().store;
  return React.useMemo(() => (store && payroll && today ? vestingsOf(store, today, worldOf(payroll)) : null), [store, payroll, today]);
}
export const useVesting = () => useRecord(VESTING);

// ── The admin's wallet on these pages ─────────────────────────────────────────

/** The wallet the Tokens pages act from: this browser's demo wallet, the one the sidebar's wallet button
 *  connects (Prototype only: it stands for IDEEZA's own wallet, so its balance on these pages is IDEEZA's
 *  IDZ). `connected` is null until the page has read it. */
export function useTokenWallet(): { connected: boolean | null; address: string | null; connect: () => boolean; disconnect: () => boolean } {
  const wallet = useDemoWallet();
  const id = wallet ? makerId(wallet.account) : null;
  const connected = wallet && id ? wallet.identities[id]?.connected === true : null;
  const connect = React.useCallback(() => (wallet && id ? writeDemoWallet(walletConnect(wallet, id)) : false), [wallet, id]);
  const disconnect = React.useCallback(() => (wallet && id ? writeDemoWallet(walletDisconnect(wallet, id)) : false), [wallet, id]);
  return { connected, address: id ? demoAddress(id) : null, connect, disconnect };
}

// ── IDEEZA's wallet balance ────────────────────────────────────────────────────

/** IDEEZA's IDZ on a network (lib/admin/token-dashboard.ts treasuryOf over every Tokens record this browser
 *  keeps): the "Current Balance" / "AVAILABLE BALANCE" every popup shows and checks. Null until read. */
export function useTreasury(now: number | null): ((networkId: string) => number) | null {
  const coins = useCoins().store;
  const ico = useIco().store;
  const stake = useStake().store;
  const airdrop = useAirdrop().store;
  const today = now === null ? null : fieldsOf(now).day;
  const sales = useSaleRows(today);
  const vestings = useVestingRows(today);
  return React.useMemo(() => {
    if (now === null || !coins || !ico || !stake || !airdrop || !sales || !vestings) return null;
    const ctx = { coins, ico, stake, airdrop, sales, vestings, now };
    const known = new Map<string, number>();
    return (networkId: string) => {
      const had = known.get(networkId);
      if (had !== undefined) return had;
      const n = treasuryOf(networkId, ctx);
      known.set(networkId, n);
      return n;
    };
  }, [now, coins, ico, stake, airdrop, sales, vestings]);
}

// ── The clock ──────────────────────────────────────────────────────────────────

const subscribeSecond = (cb: () => void) => {
  const t = window.setInterval(cb, 1000);
  return () => window.clearInterval(t);
};
const secondNow = () => Math.floor(Date.now() / 1000) * 1000;
const subscribeMinute = (cb: () => void) => {
  const t = window.setInterval(cb, 60000);
  return () => window.clearInterval(t);
};
// The last moment of this minute: something done now (a mint, a release, an approval) is stamped with the
// real time and counts at once, not from the next minute.
const minuteNow = () => Math.floor(Date.now() / 60000) * 60000 + 59_999;
/** Now, to the end of this minute: statuses and figures follow it; null until the page has read it. */
export function useMinute(): number | null {
  return React.useSyncExternalStore(subscribeMinute, minuteNow, () => null);
}
/** Now, to the second, for a countdown; null until the page has read it. */
export function useSecond(): number | null {
  return React.useSyncExternalStore(subscribeSecond, secondNow, () => null);
}
