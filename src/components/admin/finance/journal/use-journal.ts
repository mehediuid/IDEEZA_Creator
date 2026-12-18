"use client";

// Finance › Journal's records, kept in this browser (Prototype only), each read through
// useSyncExternalStore so the list, an entry's details, the entry forms, Finance Analytics' Recent
// Journal Entry and every open tab see the same thing (the shape of Reports' record,
// reports/use-admin-reports.ts):
// - ideeza:admin:journal — the hand-made entries (lib/admin/journal.ts), the samples until the admin
//   changes something;
// - ideeza:admin:accounts — accounts added from a form (Chart of Accounts will read them too);
// - ideeza:admin:payers — payers and payees added from a form (Payers & Payees will read them too).
// A write reports whether the browser took it (a full browser refuses).

import * as React from "react";
import { ACCOUNTS_KEY, addedAccountsOf, chartOf, type Account } from "@/lib/admin/accounts";
import { JOURNAL_KEY, journalOf, journalStoreOf, type Entry, type JournalStore, type StoredEntry } from "@/lib/admin/journal";
import { PAYERS_KEY, addedPayersOf, payersOf, type AddedPayer, type Payer } from "@/lib/admin/payers";
import { useToday } from "../../dashboard/period";

type Slot<T> = { key: string; parse: (raw: unknown) => T; cache: { raw: string | null; value: T } | null; listeners: Set<() => void> };

function slot<T>(key: string, parse: (raw: unknown) => T): Slot<T> {
  return { key, parse, cache: null, listeners: new Set() };
}

function readSlot<T>(s: Slot<T>): T {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(s.key);
  } catch {
    raw = null;
  }
  if (s.cache && s.cache.raw === raw) return s.cache.value;
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  s.cache = { raw, value: s.parse(parsed) };
  return s.cache.value;
}

function subscribeSlot<T>(s: Slot<T>, onChange: () => void) {
  s.listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === s.key) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    s.listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function writeSlot<T>(s: Slot<T>, value: unknown): boolean {
  try {
    window.localStorage.setItem(s.key, JSON.stringify(value));
  } catch {
    return false;
  }
  s.listeners.forEach((l) => l());
  return true;
}

function useSlot<T>(s: Slot<T>): T | null {
  return React.useSyncExternalStore(
    React.useCallback((cb) => subscribeSlot(s, cb), [s]),
    () => readSlot(s),
    () => null,
  );
}

/** Today for the samples' dates: the store's parse needs one before the page has read the clock. */
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const JOURNAL = slot<JournalStore>(JOURNAL_KEY, (raw) => journalStoreOf(raw, todayKey()));
const ACCOUNTS = slot<Account[]>(ACCOUNTS_KEY, addedAccountsOf);
const PAYERS = slot<AddedPayer[]>(PAYERS_KEY, addedPayersOf);

export type JournalApi = {
  /** Null until the page has read this browser (the server and the first paint). */
  store: JournalStore | null;
  /** Every entry, newest first (journalOf), or null while loading. */
  entries: Entry[] | null;
  /** Add an entry or change the one with its id. */
  save: (entry: StoredEntry) => boolean;
  /** Save several at once (a reversal: nothing else changes, but one write). */
  saveAll: (entries: readonly StoredEntry[]) => boolean;
  /** Delete a draft. */
  remove: (id: string) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (store: JournalStore) => boolean;
};

export function useJournal(): JournalApi {
  const store = useSlot(JOURNAL);
  const today = useToday();
  const entries = React.useMemo(() => (store && today ? journalOf(store, today) : null), [store, today]);
  const saveAll = React.useCallback((list: readonly StoredEntry[]) => {
    const current = readSlot(JOURNAL);
    const ids = new Set(list.map((e) => e.id));
    const kept = current.entries.filter((e) => !ids.has(e.id));
    return writeSlot(JOURNAL, { v: 1, entries: [...kept, ...list] } satisfies JournalStore);
  }, []);
  const save = React.useCallback((entry: StoredEntry) => saveAll([entry]), [saveAll]);
  const remove = React.useCallback((id: string) => {
    const current = readSlot(JOURNAL);
    return writeSlot(JOURNAL, { v: 1, entries: current.entries.filter((e) => e.id !== id) } satisfies JournalStore);
  }, []);
  const restore = React.useCallback((s: JournalStore) => writeSlot(JOURNAL, s), []);
  return { store, entries, save, saveAll, remove, restore };
}

/** The chart of accounts (IDEEZA's and the added ones) and a way to add one. */
export function useAccounts(): { chart: Account[] | null; add: (a: Account) => boolean } {
  const added = useSlot(ACCOUNTS);
  const chart = React.useMemo(() => (added ? chartOf(added) : null), [added]);
  const add = React.useCallback((a: Account) => writeSlot(ACCOUNTS, [...readSlot(ACCOUNTS), { ...a, added: true }]), []);
  return { chart, add };
}

/** Every payer and payee (the samples and the added ones) and a way to add one. */
export function usePayers(): { payers: Payer[] | null; add: (p: AddedPayer) => boolean } {
  const added = useSlot(PAYERS);
  const today = useToday();
  const payers = React.useMemo(() => (added && today ? payersOf(added, today) : null), [added, today]);
  const add = React.useCallback((p: AddedPayer) => writeSlot(PAYERS, [...readSlot(PAYERS), p]), []);
  return { payers, add };
}
