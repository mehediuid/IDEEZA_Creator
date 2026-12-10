"use client";

// Your printer, connected (owner, 2026-12-10: "Print connects the printer and prints — no file download"):
// the printer this browser is linked to on your network (`ideeza:print:link`) and the prints sent to it
// (`ideeza:print:jobs`), so the Print page can say what is printing and when it is done. In the prototype
// the printer is found on the network by its model and a print runs on its own clock.

import * as React from "react";
import type { PrinterId } from "./profiles";

const LINK_KEY = "ideeza:print:link";
const JOBS_KEY = "ideeza:print:jobs";

export type PrinterLink = {
  printerId: PrinterId;
  name: string;
  address: string;
  at: number;
};

export type PrintJob = {
  id: string;
  projectId: string;
  productId: string;
  title: string;
  printerName: string;
  startedAt: number;
  seconds: number;
  layers: number;
  stoppedAt: number | null;
  /** Each plate's print time and layers, in the order the printer prints them (one plate after another). Older
   *  prints have none: they read as one plate of `layers`. */
  plates?: { seconds: number; layers: number }[];
  /** The filament the print uses, grams. */
  grams?: number;
};

const listeners = new Set<() => void>();
const notify = () => {
  for (const l of listeners) l();
};
function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === LINK_KEY || e.key === JOBS_KEY) onChange();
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
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* kept on screen only */
  }
  notify();
}

let linkCache: { raw: string | null; value: PrinterLink | null } = {
  raw: null,
  value: null,
};
export function usePrinterLink(): [
  PrinterLink | null,
  (next: PrinterLink | null) => void,
] {
  const value = React.useSyncExternalStore(
    subscribe,
    () => {
      const raw = readRaw(LINK_KEY);
      if (raw !== linkCache.raw) {
        let v: PrinterLink | null = null;
        try {
          const o = raw ? JSON.parse(raw) : null;
          v =
            o && typeof o.printerId === "string" && typeof o.name === "string"
              ? (o as PrinterLink)
              : null;
        } catch {
          v = null;
        }
        linkCache = { raw, value: v };
      }
      return linkCache.value;
    },
    () => null,
  );
  return [
    value,
    React.useCallback((next: PrinterLink | null) => write(LINK_KEY, next), []),
  ];
}

let jobsCache: { raw: string | null; value: PrintJob[] } = {
  raw: null,
  value: [],
};
const NO_JOBS: PrintJob[] = [];
function readJobs(): PrintJob[] {
  const raw = readRaw(JOBS_KEY);
  if (raw !== jobsCache.raw) {
    let v: PrintJob[] = [];
    try {
      const o = raw ? JSON.parse(raw) : [];
      v = Array.isArray(o)
        ? o.filter(
            (j) =>
              j && typeof j.id === "string" && typeof j.startedAt === "number",
          )
        : [];
    } catch {
      v = [];
    }
    jobsCache = { raw, value: v };
  }
  return jobsCache.value;
}

export function usePrintJobs(): PrintJob[] {
  return React.useSyncExternalStore(subscribe, readJobs, () => NO_JOBS);
}

export function addPrintJob(job: PrintJob) {
  write(JOBS_KEY, [...readJobs().slice(-19), job]);
}

export function stopPrintJob(id: string, at: number) {
  write(
    JOBS_KEY,
    readJobs().map((j) => (j.id === id ? { ...j, stoppedAt: at } : j)),
  );
}

/** A printer on your network, as the prototype finds it: the model you print on, at a home address. */
export function foundPrinter(printerId: PrinterId, name: string): PrinterLink {
  const n = [...printerId].reduce((a, c) => a + c.charCodeAt(0), 0);
  return {
    printerId,
    name,
    address: `192.168.1.${20 + (n % 200)}`,
    at: Date.now(),
  };
}
