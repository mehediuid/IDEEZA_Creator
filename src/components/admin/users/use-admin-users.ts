"use client";

// What the admin did on User Management, kept in this browser (Prototype only): one record under
// ideeza:admin:users, read through useSyncExternalStore so every part of the page and every open tab
// see the same thing. A write reports whether the browser took it (a full browser refuses).

import * as React from "react";
import { STORE_KEY, storeOf, type AdminUsersStore, type Change, type Invite } from "@/lib/admin/user-management";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: AdminUsersStore } | null = null;

function read(): AdminUsersStore {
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

function write(next: AdminUsersStore): boolean {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type AdminUsersApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminUsersStore | null;
  /** Write one row's change; null takes the row back to how the page first had it. */
  setChange: (id: string, change: Change | null) => boolean;
  addInvite: (invite: Invite) => boolean;
};

export function useAdminUsers(): AdminUsersApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const setChange = React.useCallback((id: string, change: Change | null) => {
    const now = read();
    const changes = { ...now.changes };
    if (change) changes[id] = change;
    else delete changes[id];
    return write({ ...now, changes });
  }, []);
  const addInvite = React.useCallback((invite: Invite) => {
    const now = read();
    return write({ ...now, invites: [...now.invites, invite] });
  }, []);
  return { store, setChange, addInvite };
}
