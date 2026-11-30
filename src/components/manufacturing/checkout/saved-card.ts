"use client";

// The saved card Make Payment opens on (F15, CO-06): the sample test card (F45: a valid date) until
// a card is paid with "Remember me" ticked (CO-07), then that one. Only the brand, the last four
// digits and the expiry are kept — never the number or the CVV. The key is the account's own
// (`ideeza:` keys park with the account, account/work-vault.ts). Test mode: nothing is charged.

import * as React from "react";
import { TEST_CARD } from "@/lib/manufacturing/catalog";

export type SavedCard = { brand: string; last4: string; expiry: string };

const KEY = "ideeza:manufacturing:card";
const DEFAULT: SavedCard = { brand: TEST_CARD.brand, last4: TEST_CARD.last4, expiry: TEST_CARD.expiry };
const listeners = new Set<() => void>();

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function decode(raw: string | null): SavedCard {
  if (!raw) return DEFAULT;
  try {
    const v = JSON.parse(raw) as Partial<SavedCard>;
    if (typeof v.brand === "string" && typeof v.last4 === "string" && /^\d{4}$/.test(v.last4) && typeof v.expiry === "string") return { brand: v.brand, last4: v.last4, expiry: v.expiry };
  } catch {
    /* an unreadable value reads as the sample card */
  }
  return DEFAULT;
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === KEY) onChange();
  };
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSavedCard(): SavedCard {
  const raw = React.useSyncExternalStore(subscribe, readRaw, () => null);
  return React.useMemo(() => decode(raw), [raw]);
}

/** "Remember me": the card paid with becomes the saved one. False when the browser refused. */
export function rememberCard(card: SavedCard): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(card));
  } catch {
    return false;
  }
  for (const l of listeners) l();
  return true;
}

/** "******** 5436". */
export const maskedOf = (c: SavedCard): string => `******** ${c.last4}`;
