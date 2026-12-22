"use client";

// What the admin did on Finance › Income Sources (notes, archives, refunds), kept in this browser
// (Prototype only): one record under ideeza:admin:income, read through useSyncExternalStore so every
// Income Sources page and every open tab see the same thing. A write reports whether the browser took it.
// The same shape as Orders' record (orders/use-admin-orders.ts).

import * as React from "react";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { INCOME_KEY, incomeStoreOf, isEmptyIncome, shownOf, type IncomeStore, type ShownTx } from "@/lib/admin/income-actions";
import { rowsIn, type IncomeSource, type IncomeTx } from "@/lib/admin/income";

const listeners = new Set<() => void>();
let cache: { raw: string | null; store: IncomeStore } | null = null;

function read(): IncomeStore {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(INCOME_KEY);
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
  cache = { raw, store: incomeStoreOf(parsed) };
  return cache.store;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === INCOME_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: IncomeStore): boolean {
  try {
    if (isEmptyIncome(next)) window.localStorage.removeItem(INCOME_KEY);
    else window.localStorage.setItem(INCOME_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

export type IncomeApi = {
  /** null until the page has read this browser (the server and the first paint). */
  store: IncomeStore | null;
  /** Change the record: `change` gets it as it is now. */
  update: (change: (s: IncomeStore) => IncomeStore) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (s: IncomeStore) => boolean;
};

export function useIncome(): IncomeApi {
  const store = React.useSyncExternalStore(subscribe, read, () => null);
  const update = React.useCallback((change: (s: IncomeStore) => IncomeStore) => write(change(read())), []);
  const restore = React.useCallback((s: IncomeStore) => write(s), []);
  return { store, update, restore };
}

/** The rows of one or more sources in a range, newest first, with the admin's record on them; null while
 *  the page hasn't read this browser. Worked out after the first paint so a long range never blocks it. */
export function useIncomeRows(sources: readonly IncomeSource[], range: DayRange | null, today: DayKey | null, store: IncomeStore | null): ShownTx[] | null {
  const key = sources.join(",");
  const [raw, setRaw] = React.useState<{ id: string; rows: IncomeTx[] } | null>(null);
  const id = range && today ? `${key}|${range.from}|${range.to}|${today}` : null;
  React.useEffect(() => {
    if (!id || !range || !today) return;
    let cancelled = false;
    // A frame later, so the page paints its frame (and the skeleton rows) first.
    const handle = window.setTimeout(() => {
      if (cancelled) return;
      const list = key
        .split(",")
        .flatMap((s) => rowsIn(s as IncomeSource, range, today) as IncomeTx[])
        .sort((a, b) => b.at - a.at);
      setRaw({ id, rows: list });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
    // `id` names the range and today.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return React.useMemo(() => (raw && raw.id === id && store ? raw.rows.map((x) => shownOf(x, store)) : null), [raw, id, store]);
}
