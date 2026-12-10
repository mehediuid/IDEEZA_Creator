"use client";

// Your printer and each product's print settings, kept in this browser (per account, like the rest of your
// work): the printer once for every product (`ideeza:print:printer`), the settings per product
// (`ideeza:print:settings:<project>:<product>`), so the Print panel and the Properties page read the same.

import * as React from "react";
import {
  normalizeSettings,
  OTHER_DEFAULT,
  PRINTERS,
  type OtherPrinter,
  type PrinterId,
  type PrintSettings,
} from "./profiles";

const PRINTER_KEY = "ideeza:print:printer";
const settingsKey = (projectId: string, productId: string) =>
  `ideeza:print:settings:${projectId}:${productId}`;

const listeners = new Set<() => void>();
const notify = () => {
  for (const l of listeners) l();
};

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith("ideeza:print:")) onChange();
  };
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* a full browser keeps the screen's own copy */
  }
  notify();
}

export type PrinterChoice = { id: PrinterId | null; other: OtherPrinter };

function parsePrinter(raw: string | null): PrinterChoice {
  try {
    const v = raw ? JSON.parse(raw) : null;
    const id =
      v && (v.id === "other" || PRINTERS.some((p) => p.id === v.id))
        ? (v.id as PrinterId)
        : null;
    const o = v?.other;
    const ok = (n: unknown, lo: number, hi: number) =>
      typeof n === "number" && n >= lo && n <= hi;
    const other: OtherPrinter =
      o &&
      Array.isArray(o.plate) &&
      o.plate.length === 3 &&
      o.plate.every((n: unknown) => ok(n, 50, 1000)) &&
      ok(o.nozzle, 0.2, 1.2)
        ? { plate: [o.plate[0], o.plate[1], o.plate[2]], nozzle: o.nozzle }
        : OTHER_DEFAULT;
    return { id, other };
  } catch {
    return { id: null, other: OTHER_DEFAULT };
  }
}

let printerCache: { raw: string | null; value: PrinterChoice } = {
  raw: null,
  value: { id: null, other: OTHER_DEFAULT },
};
const NO_PRINTER: PrinterChoice = { id: null, other: OTHER_DEFAULT };

export function usePrinterChoice(): [
  PrinterChoice,
  (next: PrinterChoice) => void,
] {
  const value = React.useSyncExternalStore(
    subscribe,
    () => {
      const raw = readRaw(PRINTER_KEY);
      if (raw !== printerCache.raw)
        printerCache = { raw, value: parsePrinter(raw) };
      return printerCache.value;
    },
    () => NO_PRINTER,
  );
  return [
    value,
    React.useCallback((next: PrinterChoice) => write(PRINTER_KEY, next), []),
  ];
}

const settingsCache = new Map<
  string,
  { raw: string | null; value: PrintSettings }
>();

export function usePrintSettings(
  projectId: string,
  productId: string,
  material: string | null,
): [PrintSettings, (next: PrintSettings) => void, () => void] {
  const key = settingsKey(projectId, productId);
  const fallback = React.useMemo(
    () => normalizeSettings(null, material),
    [material],
  );
  const value = React.useSyncExternalStore(
    subscribe,
    () => {
      const raw = readRaw(key);
      const hit = settingsCache.get(key);
      if (hit && hit.raw === raw) return hit.value;
      const v = raw
        ? (() => {
            try {
              return normalizeSettings(JSON.parse(raw), material);
            } catch {
              return fallback;
            }
          })()
        : fallback;
      settingsCache.set(key, { raw, value: v });
      return v;
    },
    () => fallback,
  );
  const set = React.useCallback(
    (next: PrintSettings) => write(key, next),
    [key],
  );
  const reset = React.useCallback(() => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* nothing kept */
    }
    notify();
  }, [key]);
  return [value, set, reset];
}

const ADVANCED_KEY = "ideeza:print:advanced";

/** Whether the Print page shows every setting (Advanced) or the six a maker sets: kept for every product. */
export function usePrintAdvanced(): [boolean, (on: boolean) => void] {
  const on = React.useSyncExternalStore(
    subscribe,
    () => readRaw(ADVANCED_KEY) === "true",
    () => false,
  );
  return [
    on,
    React.useCallback((next: boolean) => write(ADVANCED_KEY, next), []),
  ];
}
