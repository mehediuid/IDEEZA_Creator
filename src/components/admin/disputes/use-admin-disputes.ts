"use client";

// What the admin did on Service Provider › Dispute List, kept in this browser (Prototype only): one
// record under ideeza:admin:disputes — each case's messages and status changes, in order — read through
// useSyncExternalStore so every part of the page, Users › Orders and every open tab see the same thing.
// A write reports whether the browser took it.

import * as React from "react";
import type { DayKey } from "@/lib/blog/date-range";
import { DISPUTES_KEY, casesByOrder, disputesOf, disputesStoreOf, type AdminDisputesStore, type DisputeEvent } from "@/lib/admin/disputes";
import type { OrderCase } from "@/lib/admin/orders";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: AdminDisputesStore } | null = null;

function read(): AdminDisputesStore {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(DISPUTES_KEY);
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
  cache = { raw, store: disputesStoreOf(parsed) };
  return cache.store;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === DISPUTES_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: AdminDisputesStore): boolean {
  try {
    window.localStorage.setItem(DISPUTES_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type AdminDisputesApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminDisputesStore | null;
  /** Add one thing the admin did to a case. */
  addEvent: (id: string, e: DisputeEvent) => boolean;
  /** Put a case's record back as it was (Undo); null or empty takes it back to the sample. */
  setEvents: (id: string, events: readonly DisputeEvent[] | null) => boolean;
};

export function useAdminDisputes(): AdminDisputesApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const addEvent = React.useCallback((id: string, e: DisputeEvent) => {
    const now = read();
    return write({ ...now, events: { ...now.events, [id]: [...(now.events[id] ?? []), e] } });
  }, []);
  const setEvents = React.useCallback((id: string, events: readonly DisputeEvent[] | null) => {
    const now = read();
    const next = { ...now.events };
    if (events && events.length) next[id] = [...events];
    else delete next[id];
    return write({ ...now, events: next });
  }, []);
  return { store, addEvent, setEvents };
}

/** The disputes on delivered orders, for Users › Orders (null until this browser is read). */
export function useOrderCases(today: DayKey | null): ReadonlyMap<string, OrderCase> | null {
  const { store } = useAdminDisputes();
  return React.useMemo(() => (today && store ? casesByOrder(disputesOf(store, today)) : null), [today, store]);
}
