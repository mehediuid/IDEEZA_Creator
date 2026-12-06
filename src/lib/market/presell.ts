// Presell campaigns (dev team's gap list, item 17): a project put up for sale in a presell campaign
// is sold as a Utility NFT, so it is locked — nobody can change its details, products, media or
// NFTs — until the buyer claims it, or the campaign closes without a sale.
//
// The prototype has no presell campaign of its own yet: the records here are demo records, written
// by the project's ⋯ menu ("Put in a presell campaign", Prototype only). One record per project.
// - A project is locked only while its record is "open" and the campaign has not closed (`endsAt`).
// - "claimed" (the buyer claimed it) and "closed" (the campaign closed without a sale) unlock it.
// - The lock reaches every write through commerce's presell guard (lib/commerce/presell-guard.ts),
//   registered at the app root; the banners read `presellLockOf` and the words below.
//
// Relative imports only, so node:test loads it.

import * as React from "react";
import { parseStored, readStoredKey, useStoredKey, writeStoredKey, type WriteResult } from "../key-store";
import { formatDate } from "../manual/public";

export const PRESELL_KEY = "ideeza:market:presell";

/** The demo's campaign name and length (Prototype only). */
export const DEMO_PRESELL_CAMPAIGN = "Presell Round 1";
export const DEMO_PRESELL_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;

export type PresellState = "open" | "claimed" | "closed";
export type PresellRecord = {
  projectId: string;
  /** The campaign's name. */
  campaign: string;
  /** When the project went into the campaign. */
  since: number;
  /** When the campaign closes. */
  endsAt: number;
  state: PresellState;
};
export type PresellStore = { version: 1; records: PresellRecord[] };

/** The lock while it holds: the campaign and when it closes. */
export type PresellLock = { campaign: string; since: number; endsAt: number };

const EMPTY: PresellStore = { version: 1, records: [] };
const STATES: readonly PresellState[] = ["open", "claimed", "closed"];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function sanitize(raw: unknown): PresellRecord | null {
  if (!isObj(raw)) return null;
  const { projectId, campaign, since, endsAt, state } = raw;
  if (typeof projectId !== "string" || !projectId) return null;
  if (typeof campaign !== "string" || !campaign.trim()) return null;
  if (typeof since !== "number" || typeof endsAt !== "number" || !Number.isFinite(since) || !Number.isFinite(endsAt)) return null;
  if (!STATES.includes(state as PresellState)) return null;
  return { projectId, campaign, since, endsAt, state: state as PresellState };
}

export function decodePresell(raw: string | null): PresellStore {
  const { value } = parseStored(raw);
  if (!isObj(value) || !Array.isArray(value.records)) return EMPTY;
  return { version: 1, records: value.records.map(sanitize).filter((r): r is PresellRecord => r !== null) };
}

export function readPresell(): PresellStore {
  return decodePresell(readStoredKey(PRESELL_KEY));
}

let cached: { raw: string | null; store: PresellStore } | null = null;

/** The store as it is now, the same object while the key is unchanged — the guards' snapshot
 *  (useSyncExternalStore needs a stable value). */
export function readPresellNow(): PresellStore {
  const raw = readStoredKey(PRESELL_KEY);
  if (cached && cached.raw === raw) return cached.store;
  cached = { raw, store: decodePresell(raw) };
  return cached.store;
}

export function writePresell(next: PresellStore): WriteResult {
  return writeStoredKey(PRESELL_KEY, next);
}

/** The store, live across tabs. */
export function usePresell(): { hydrated: boolean; store: PresellStore } {
  const { hydrated, raw } = useStoredKey(PRESELL_KEY);
  const store = React.useMemo(() => decodePresell(raw), [raw]);
  return { hydrated, store };
}

// ─────────────────────────── the lock ───────────────────────────

/** The project's record, or null. */
export function presellOf(store: PresellStore, projectId: string): PresellRecord | null {
  return store.records.find((r) => r.projectId === projectId) ?? null;
}

/** The lock on the project at `now`: its record is open and the campaign hasn't closed. */
export function presellLockOf(store: PresellStore, projectId: string, now: number): PresellLock | null {
  const r = presellOf(store, projectId);
  if (!r || r.state !== "open" || now >= r.endsAt) return null;
  return { campaign: r.campaign, since: r.since, endsAt: r.endsAt };
}

/** Puts the project in a campaign (replacing its earlier record): open from `now` for `days`. */
export function startPresell(
  store: PresellStore,
  projectId: string,
  now: number,
  campaign: string = DEMO_PRESELL_CAMPAIGN,
  days: number = DEMO_PRESELL_DAYS,
): PresellStore {
  const record: PresellRecord = { projectId, campaign, since: now, endsAt: now + days * DAY, state: "open" };
  return { version: 1, records: [...store.records.filter((r) => r.projectId !== projectId), record] };
}

/** The ⋯ menu's switch (Prototype only), read fresh at the press: in a campaign when it isn't
 *  locked, out when it is. */
export function togglePresell(projectId: string, now: number = Date.now()): WriteResult {
  const store = readPresell();
  return writePresell(presellLockOf(store, projectId, now) ? endPresell(store, projectId) : startPresell(store, projectId, now));
}

/** Ends the project's open campaign: "closed" (no sale) or "claimed" (the buyer claimed it). */
export function endPresell(store: PresellStore, projectId: string, state: Exclude<PresellState, "open"> = "closed"): PresellStore {
  return {
    version: 1,
    records: store.records.map((r) => (r.projectId === projectId && r.state === "open" ? { ...r, state } : r)),
  };
}

// ─────────────────────────── the words ───────────────────────────

/** Why a write is refused, under the control that asked: one sentence. */
export function presellLockLine(lock: PresellLock): string {
  return `In the presell campaign ${lock.campaign} until ${formatDate(lock.endsAt)}, so nobody can change it.`;
}

/** Why something that isn't a write still waits (Send to manufacturing): one sentence. */
export function presellWaitLine(lock: PresellLock): string {
  return `In the presell campaign ${lock.campaign} until ${formatDate(lock.endsAt)}.`;
}

/** A copy tile's line on Earn › Sell while the campaign locks it (starts "Locked", the tile's chip). */
export function presellTileLine(lock: PresellLock): string {
  return `Locked · in the presell campaign until ${formatDate(lock.endsAt)}`;
}

/** The owner's banner on the project, product and Earn pages. */
export function presellOwnerBanner(lock: PresellLock): { title: string; message: string } {
  return {
    title: `Locked: in campaign ${lock.campaign}`,
    message: `This project is sold as a Utility NFT, so nobody can change its details, products, media or NFTs until the buyer claims it or the campaign closes on ${formatDate(lock.endsAt)}.`,
  };
}

/** The buyer's banner on Explore marketplace's pages of the project. */
export function presellBuyerBanner(lock: PresellLock): { title: string; message: string } {
  return {
    title: `In a presell campaign: ${lock.campaign}`,
    message: `It is sold as a Utility NFT until ${formatDate(lock.endsAt)}. Its details can't change until then.`,
  };
}

/** The ⋯ menu's Prototype-only item: what it says, for the project as it stands at `now`. */
export function presellMenuLabel(locked: boolean): string {
  return locked ? "Take out of the presell campaign" : "Put in a presell campaign";
}
