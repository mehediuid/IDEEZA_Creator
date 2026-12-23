"use client";

// What the admin did on Investor › News & Update, kept in this browser (Prototype only): one record
// under ideeza:admin:news — posts written or edited here, approvals and rejections, deletions — read
// through useSyncExternalStore so every part of the page and every open tab see the same thing. A
// write reports whether the browser took it (a full browser refuses).

import * as React from "react";
import { STORE_KEY, storeOf, type AdminNewsStore, type Decision, type NewsRecord } from "@/lib/admin/investor-news";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: AdminNewsStore } | null = null;

function read(): AdminNewsStore {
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

function write(next: AdminNewsStore): boolean {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type AdminNewsApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminNewsStore | null;
  /** Keeps a post written or edited here (replacing the one with its id). */
  save: (record: NewsRecord) => boolean;
  decide: (d: Decision) => boolean;
  /** Takes back the last word on a post (Undo). */
  undecide: (id: string, at: number) => boolean;
  remove: (id: string) => boolean;
  restore: (id: string) => boolean;
};

export function useAdminNews(): AdminNewsApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const save = React.useCallback((record: NewsRecord) => {
    const now = read();
    return write({ ...now, saved: [...now.saved.filter((r) => r.id !== record.id), record] });
  }, []);
  const decide = React.useCallback((d: Decision) => {
    const now = read();
    return write({ ...now, decisions: [...now.decisions, d] });
  }, []);
  const undecide = React.useCallback((id: string, at: number) => {
    const now = read();
    return write({ ...now, decisions: now.decisions.filter((d) => !(d.id === id && d.at === at)) });
  }, []);
  const remove = React.useCallback((id: string) => {
    const now = read();
    return write({ ...now, deleted: [...now.deleted.filter((d) => d !== id), id] });
  }, []);
  const restore = React.useCallback((id: string) => {
    const now = read();
    return write({ ...now, deleted: now.deleted.filter((d) => d !== id) });
  }, []);
  return { store, save, decide, undecide, remove, restore };
}
