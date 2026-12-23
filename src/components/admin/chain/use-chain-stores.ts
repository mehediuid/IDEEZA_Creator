"use client";

// The records Blockchain Network, Collections, Utility Project and Campaign keep in this browser
// (Prototype only), each read through useSyncExternalStore so a list, a details page, a form and every
// open tab see the same thing (the shape of Finance › Journal's records, finance/journal/use-journal.ts):
// - ideeza:admin:networks — networks added, edited, made inactive or deleted (lib/admin/chains.ts);
// - ideeza:admin:collections — collections added, edited or deleted;
// - ideeza:admin:utility-projects — Utility Projects added, edited or deleted (lib/admin/presell.ts);
// - ideeza:admin:campaigns — campaigns created, canceled or revealed.
// A write reports whether the browser took it (a full browser refuses).

import * as React from "react";
import { COLLECTIONS_KEY, NETWORKS_KEY, collectionsOf, collectionsStoreOf, networksOf, networksStoreOf, offTimesOf, type AdminCollection, type ChainNetwork, type CollectionsStore, type NetworksStore } from "@/lib/admin/chains";
import { CAMPAIGNS_KEY, UTILITY_KEY, campaignsOf, campaignsStoreOf, utilityOf, utilityStoreOf, type Campaign, type CampaignsStore, type UtilityProject, type UtilityStore } from "@/lib/admin/presell";

import { tellPresale } from "../tokens/tell-presale";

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
  if (s.key === NETWORKS_KEY) tellPresale();
  return true;
}

function useSlot<T>(s: Slot<T>): T | null {
  return React.useSyncExternalStore(
    React.useCallback((cb) => subscribeSlot(s, cb), [s]),
    () => readSlot(s),
    () => null,
  );
}

export type StoreApi<S, R> = {
  /** Null until the page has read this browser. */
  store: S | null;
  /** Every row (the samples as the admin left them, and the ones added), or null. */
  rows: R[] | null;
  /** Change the record from what this browser holds now; false when the browser's storage is full. */
  update: (change: (s: S) => S) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (s: S) => boolean;
};

function useStore<S, R>(s: Slot<S>, rowsOf: (store: S) => R[]): StoreApi<S, R> {
  const store = useSlot(s);
  const rows = React.useMemo(() => (store ? rowsOf(store) : null), [store, rowsOf]);
  const update = React.useCallback((change: (x: S) => S) => writeSlot(s, change(readSlot(s))), [s]);
  const restore = React.useCallback((x: S) => writeSlot(s, x), [s]);
  return { store, rows, update, restore };
}

const NETWORKS = slot<NetworksStore>(NETWORKS_KEY, networksStoreOf);
const COLLECTIONS = slot<CollectionsStore>(COLLECTIONS_KEY, collectionsStoreOf);
const UTILITY = slot<UtilityStore>(UTILITY_KEY, utilityStoreOf);
const CAMPAIGNS = slot<CampaignsStore>(CAMPAIGNS_KEY, campaignsStoreOf);

export const useNetworks = (): StoreApi<NetworksStore, ChainNetwork> => useStore(NETWORKS, networksOf);
export const useCollections = (): StoreApi<CollectionsStore, AdminCollection> => useStore(COLLECTIONS, collectionsOf);
export const useUtility = (): StoreApi<UtilityStore, UtilityProject> => useStore(UTILITY, utilityOf);
/** The campaigns as the networks have them: nothing is claimed in one while its network is Inactive. */
export function useCampaigns(): StoreApi<CampaignsStore, Campaign> {
  const api = useStore(CAMPAIGNS, campaignsOf);
  const networks = useNetworks().rows;
  const rows = React.useMemo(() => {
    const offs = networks ? offTimesOf(networks) : {};
    return api.rows?.map((c) => (offs[c.networkId] ? { ...c, networkOffs: offs[c.networkId] } : c)) ?? null;
  }, [api.rows, networks]);
  return { ...api, rows };
}

const subscribeMinute = (cb: () => void) => {
  const t = window.setInterval(cb, 60000);
  return () => window.clearInterval(t);
};
const minuteNow = () => Math.floor(Date.now() / 60000) * 60000;
/** Now, to the minute: campaign statuses and claims follow the clock; null until the page has read it. */
export function useNow(): number | null {
  return React.useSyncExternalStore(subscribeMinute, minuteNow, () => null);
}
