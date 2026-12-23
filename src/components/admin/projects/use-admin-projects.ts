"use client";

// What the admin did on Users › Projects & Products, kept in this browser (Prototype only): one record under
// ideeza:admin:projects, read through useSyncExternalStore so the list, a project or product page and every open
// tab see the same thing. A write reports whether the browser took it (a full browser refuses).
// The same shape as Orders' record (orders/use-admin-orders.ts). A lifted sample restriction is kept as
// null, so it stays lifted.

import * as React from "react";
import { PROJECTS_KEY, projectsStoreOf, type AdminProjectsStore, type Restriction } from "@/lib/admin/projects";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: AdminProjectsStore } | null = null;

function read(): AdminProjectsStore {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PROJECTS_KEY);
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
  cache = { raw, store: projectsStoreOf(parsed) };
  return cache.store;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === PROJECTS_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: AdminProjectsStore): boolean {
  try {
    if (Object.keys(next.restrictions).length) window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(PROJECTS_KEY);
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

/** What a key held before a change, so Undo can put it back: absent (as the samples have it), lifted
 *  (null) or a restriction. */
export type Kept = { had: false } | { had: true; value: Restriction | null };

export type AdminProjectsApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: AdminProjectsStore | null;
  /** Restrict (a restriction) or lift (null) a project, or a product by `productKey`. */
  setRestriction: (key: string, value: Restriction | null) => boolean;
  /** Put a key back as it was (the toast's Undo). */
  restore: (key: string, kept: Kept) => boolean;
  /** What a key holds now, for Undo. */
  keep: (key: string) => Kept;
};

export function useAdminProjects(): AdminProjectsApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const setRestriction = React.useCallback((key: string, value: Restriction | null) => {
    const now = read();
    return write({ ...now, restrictions: { ...now.restrictions, [key]: value } });
  }, []);
  const restore = React.useCallback((key: string, kept: Kept) => {
    const now = read();
    const restrictions = { ...now.restrictions };
    if (kept.had) restrictions[key] = kept.value;
    else delete restrictions[key];
    return write({ ...now, restrictions });
  }, []);
  const keep = React.useCallback((key: string): Kept => {
    const now = read();
    return Object.prototype.hasOwnProperty.call(now.restrictions, key) ? { had: true, value: now.restrictions[key] ?? null } : { had: false };
  }, []);
  return { store, setRestriction, restore, keep };
}
