"use client";

// What the admin changed on Users › Plan & Pricing and Users › AI Credits, kept in this browser
// (Prototype only): one record under ideeza:admin:pricing, read through useSyncExternalStore so both
// pages and every open tab see the same thing. The same shape of hook as Orders' and Projects'.
// `change` hands back the record as it was, so a toast's Undo can put it back with `put`.

import * as React from "react";
import { EMPTY_PRICING, PRICING_KEY, pricingStoreOf, type AdminPricingStore } from "@/lib/admin/pricing";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: AdminPricingStore } | null = null;

function read(): AdminPricingStore {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PRICING_KEY);
  } catch {
    raw = null;
  }
  if (cache && cache.raw === raw) return cache.store;
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  cache = { raw, store: pricingStoreOf(parsed) };
  return cache.store;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === PRICING_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

const isEmpty = (s: AdminPricingStore) =>
  s.order === null && s.popular === undefined && !Object.keys(s.pricing).length && !Object.keys(s.features).length && !Object.keys(s.credits).length;

function write(next: AdminPricingStore): boolean {
  try {
    if (isEmpty(next)) window.localStorage.removeItem(PRICING_KEY);
    else window.localStorage.setItem(PRICING_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type AdminPricingApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminPricingStore | null;
  /** Make a change; the record as it was, for Undo, or null when the browser refused it. */
  change: (fn: (s: AdminPricingStore) => AdminPricingStore) => AdminPricingStore | null;
  /** Put a record back (the toast's Undo). */
  put: (s: AdminPricingStore) => boolean;
};

export function useAdminPricing(): AdminPricingApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const change = React.useCallback((fn: (s: AdminPricingStore) => AdminPricingStore) => {
    const before = read();
    return write(fn(before)) ? before : null;
  }, []);
  const put = React.useCallback((s: AdminPricingStore) => write(s), []);
  return { store, change, put };
}

export { EMPTY_PRICING };
