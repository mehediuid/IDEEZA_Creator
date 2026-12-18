"use client";

// What the admin did on Users › Reports, kept in this browser (Prototype only): one record under
// ideeza:admin:reports, read through useSyncExternalStore so the list, a report's details and every open
// tab see the same thing. A write reports whether the browser took it (a full browser refuses).
// The same shape as Orders' record (orders/use-admin-orders.ts).

import * as React from "react";
import { REPORTS_KEY, reportsStoreOf, type AdminReportsStore, type CaseState } from "@/lib/admin/reports";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: AdminReportsStore } | null = null;

function read(): AdminReportsStore {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(REPORTS_KEY);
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
  cache = { raw, store: reportsStoreOf(parsed) };
  return cache.store;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === REPORTS_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: AdminReportsStore): boolean {
  try {
    if (Object.keys(next.states).length) window.localStorage.setItem(REPORTS_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(REPORTS_KEY);
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type AdminReportsApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminReportsStore | null;
  /** Write one reported thing's state; null takes it back to how the samples have it. */
  setChange: (id: string, change: CaseState | null) => boolean;
};

export function useAdminReports(): AdminReportsApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const setChange = React.useCallback((id: string, change: CaseState | null) => {
    const now = read();
    const states = { ...now.states };
    if (change) states[id] = change;
    else delete states[id];
    return write({ ...now, states });
  }, []);
  return { store, setChange };
}
