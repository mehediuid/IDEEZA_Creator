"use client";

// What the admin added, changed and deleted on Investor › Contact, kept in this browser (Prototype only):
// one record under ideeza:admin:investors, read through useSyncExternalStore so every part of the page and
// every open tab see the same thing. A write reports whether the browser took it (a full browser, or files
// too big for it, refuse).

import * as React from "react";
import { CONTACTS_KEY, contactsStoreOf, type InvestorContactsStore } from "@/lib/admin/investor-contacts";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: InvestorContactsStore } | null = null;

function read(): InvestorContactsStore {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(CONTACTS_KEY);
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
  cache = { raw, store: contactsStoreOf(parsed) };
  return cache.store;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONTACTS_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: InvestorContactsStore): boolean {
  try {
    window.localStorage.setItem(CONTACTS_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type InvestorContactsApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: InvestorContactsStore | null;
  /** Writes what `change` makes of the freshest copy. */
  update: (change: (now: InvestorContactsStore) => InvestorContactsStore) => boolean;
};

export function useInvestorContacts(): InvestorContactsApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const update = React.useCallback((change: (now: InvestorContactsStore) => InvestorContactsStore) => write(change(read())), []);
  return { store, update };
}
