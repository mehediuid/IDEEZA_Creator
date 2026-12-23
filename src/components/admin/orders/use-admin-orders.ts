"use client";

// What the admin did on Users › Orders, kept in this browser (Prototype only): one record under
// ideeza:admin:orders, read through useSyncExternalStore so the list, an order's page and every open
// tab see the same thing. A write reports whether the browser took it (a full browser refuses).
// The same shape as User Management's record (users/use-admin-users.ts).

import * as React from "react";
import { ORDERS_KEY, ordersStoreOf, type AdminOrdersStore, type OrderChange } from "@/lib/admin/orders";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: AdminOrdersStore } | null = null;

function read(): AdminOrdersStore {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(ORDERS_KEY);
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
  cache = { raw, store: ordersStoreOf(parsed) };
  return cache.store;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === ORDERS_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: AdminOrdersStore): boolean {
  try {
    if (Object.keys(next.changes).length) window.localStorage.setItem(ORDERS_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(ORDERS_KEY);
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type AdminOrdersApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminOrdersStore | null;
  /** Write one order's change; null takes the order back to how the samples have it. */
  setChange: (id: string, change: OrderChange | null) => boolean;
};

export function useAdminOrders(): AdminOrdersApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const setChange = React.useCallback((id: string, change: OrderChange | null) => {
    const now = read();
    const changes = { ...now.changes };
    if (change) changes[id] = change;
    else delete changes[id];
    return write({ ...now, changes });
  }, []);
  return { store, setChange };
}
