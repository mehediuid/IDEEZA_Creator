"use client";

// What the admin did on Service Provider › Service Providers, kept in this browser (Prototype only): one
// record under ideeza:admin:providers, read through useSyncExternalStore so every part of the page and
// every open tab see the same thing. A write reports whether the browser took it.

import * as React from "react";
import { STORE_KEY, storeOf, type AdminProvidersStore, type ProviderChange, type ProviderInvite } from "@/lib/admin/service-providers";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: AdminProvidersStore } | null = null;

function read(): AdminProvidersStore {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORE_KEY);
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
  cache = { raw, store: storeOf(parsed) };
  return cache.store;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: AdminProvidersStore): boolean {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type AdminProvidersApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminProvidersStore | null;
  /** Write one provider's change; null takes it back to how the samples have it. */
  setChange: (id: string, change: ProviderChange | null) => boolean;
  addInvite: (invite: ProviderInvite) => boolean;
};

export function useAdminProviders(): AdminProvidersApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const setChange = React.useCallback((id: string, change: ProviderChange | null) => {
    const now = read();
    const changes = { ...now.changes };
    if (change) changes[id] = change;
    else delete changes[id];
    return write({ ...now, changes });
  }, []);
  const addInvite = React.useCallback((invite: ProviderInvite) => {
    const now = read();
    return write({ ...now, invites: [...now.invites, invite] });
  }, []);
  return { store, setChange, addInvite };
}
