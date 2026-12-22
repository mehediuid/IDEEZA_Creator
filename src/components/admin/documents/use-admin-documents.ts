"use client";

// What the admin sent from a Documents page, kept in this browser (Prototype only): one record under its
// key — ideeza:admin:documents for Service Provider › Documents, ideeza:admin:investor-documents for
// Investor › Documents — read through useSyncExternalStore so every part of the page and every open tab
// see the same thing. A write reports whether the browser took it (a full browser, or files too big for
// it, refuse).

import * as React from "react";
import { STORE_KEY, storeOf, type AdminDocumentsStore, type ProviderKind, type SentRecord } from "@/lib/admin/documents";

export type AdminDocumentsApi<K extends string = ProviderKind> = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminDocumentsStore<K> | null;
  addSent: (record: SentRecord<K>) => boolean;
};

/** A hook over one key: `parse` keeps what this browser holds to the page's shape. */
export function documentsStore<K extends string>(key: string, parse: (raw: unknown) => AdminDocumentsStore<K>): () => AdminDocumentsApi<K> {
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; store: AdminDocumentsStore<K> } | null = null;

  function read(): AdminDocumentsStore<K> {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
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
    cache = { raw, store: parse(parsed) };
    return cache.store;
  }

  function subscribe(onChange: () => void) {
    listeners.add(onChange);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) onChange();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(onChange);
      window.removeEventListener("storage", onStorage);
    };
  }

  function write(next: AdminDocumentsStore<K>): boolean {
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      return false;
    }
    listeners.forEach((l) => l());
    return true;
  }

  return function useDocuments(): AdminDocumentsApi<K> {
    const store = React.useSyncExternalStore(subscribe, read, () => null);
    const addSent = React.useCallback((record: SentRecord<K>) => {
      const now = read();
      return write({ ...now, sent: [...now.sent, record] });
    }, []);
    return { store, addSent };
  };
}

/** Service Provider › Documents' store. */
export const useAdminDocuments = documentsStore<ProviderKind>(STORE_KEY, (raw) => storeOf(raw));
