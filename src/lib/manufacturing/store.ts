// The manufacturing record (`ideeza:manufacturing`), live. It is the signed-in account's own work,
// so it parks and returns with the account (account/work-vault.ts parks every `ideeza:` key). A
// first read plants the sample work (seed.ts) once, and an older record gets the sample work added
// since (seed.ts topUpSamples); every read lands the sample manufacturers' planned moves (sim.ts)
// and wakes itself when the next one is due. Writes go through
// `changeManufacturing`, which re-reads the key first so two tabs never overwrite each other.
//
// The same pattern as Freelance (lib/freelance/store.ts). Relative imports only.

import * as React from "react";
import { parseStored, readStoredKey, storedUnreadable, useStoredKey, writeStoredKey, type WriteResult } from "../key-store";
import { EMPTY_DATA, type Change } from "./rules";
import { seedData, topUpSamples } from "./seed";
import { nextEventAt, settle } from "./sim";
import type { ManufacturingData } from "./types";

export const MANUFACTURING_KEY = "ideeza:manufacturing";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const rows = (v: unknown, key = "id"): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => isObj(x) && typeof x[key] === "string") : [];
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function readable(v: unknown): v is ManufacturingData {
  return isObj(v) && v.version === 1 && Array.isArray(v.drafts) && Array.isArray(v.orders);
}

/** The stored record, shape-checked: rows without an id (or the lists they need) are dropped,
 *  lists default to empty. */
export function decodeManufacturing(raw: string | null): ManufacturingData | null {
  const { value } = parseStored(raw);
  if (!readable(value)) return null;
  const drafts = rows(value.drafts)
    .filter((d) => Array.isArray(d.parts) && isObj(d.include))
    .map((d) => ({ copy: null, ...d, parts: rows(d.parts), files: arr(d.files) })) as unknown as ManufacturingData["drafts"];
  const requests = rows(value.requests)
    .filter((r) => typeof r.draftId === "string" && Array.isArray(r.volumes) && isObj(r.services))
    .map((r) => ({ ...r, parts: rows(r.parts), files: arr(r.files), manufacturerIds: arr(r.manufacturerIds) })) as unknown as ManufacturingData["requests"];
  const quotes = rows(value.quotes)
    .filter((q) => typeof q.requestId === "string" && typeof q.manufacturerId === "string" && typeof q.status === "string")
    .map((q) => ({ ...q, prices: arr(q.prices), events: arr(q.events), substitutes: arr(q.substitutes), included: arr(q.included) })) as unknown as ManufacturingData["quotes"];
  const orders = rows(value.orders)
    .filter((o) => Array.isArray(o.stepAt) && o.stepAt.length === 7 && isObj(o.paid) && isObj(o.shipping))
    .map((o) => ({ ...o, parts: rows(o.parts), summary: arr(o.summary) })) as unknown as ManufacturingData["orders"];
  return {
    version: 1,
    seeded: typeof value.seeded === "number" ? value.seeded : 0,
    drafts,
    requests,
    quotes,
    orders,
    addresses: rows(value.addresses).filter((a) => typeof a.line === "string") as unknown as ManufacturingData["addresses"],
  };
}

/** The record now, planting the sample work if the key is empty (an event, never a render). */
export function readManufacturing(now: number): ManufacturingData {
  const raw = readStoredKey(MANUFACTURING_KEY);
  if (raw === null) return seedData(now);
  const decoded = decodeManufacturing(raw);
  return decoded ? topUpSamples(decoded).data : EMPTY_DATA;
}

/**
 * Applies one change from rules.ts to the freshest copy and saves it. The sample manufacturers'
 * moves due by `now` land first, so a change never acts on a stale state. A key that holds
 * something unreadable is left alone (key-store's rule). The change's own fields (an id, the
 * request or order id) come back with the result.
 */
export function changeManufacturing<C extends Change | { ok: true; data: ManufacturingData } | { ok: false; reason: string }>(
  fn: (data: ManufacturingData) => C,
  now = Date.now(),
): C | { ok: false; reason: string } {
  if (storedUnreadable(MANUFACTURING_KEY, readable)) return { ok: false, reason: "Your manufacturing data can't be read in this browser, so nothing was changed." };
  const current = settle(readManufacturing(now), now).data;
  const result = fn(current);
  if (!result.ok) return result;
  const write: WriteResult = writeStoredKey(MANUFACTURING_KEY, result.data);
  if (!write.ok) return { ok: false, reason: "This browser couldn't save it (storage is full or blocked)." };
  return result;
}

/**
 * The record, live, with `now` (re-read on every change and whenever a planned move is due).
 * `hydrated` is false until the browser's copy is read and the sample work is planted.
 */
export function useManufacturing(): { hydrated: boolean; data: ManufacturingData; now: number } {
  const { hydrated, raw } = useStoredKey(MANUFACTURING_KEY);
  const [now, setNow] = React.useState(() => Date.now());
  // A change to the record moves the clock on too (in a callback, so no render cascades).
  React.useEffect(() => {
    const t = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(t);
  }, [raw]);

  const topped = React.useMemo(() => {
    const d = hydrated ? decodeManufacturing(raw) : null;
    return d ? topUpSamples(d) : null;
  }, [hydrated, raw]);
  const decoded = topped?.data ?? null;

  // An older record: save the sample work added since (read again with it, then written).
  React.useEffect(() => {
    if (topped?.changed) changeManufacturing((d) => ({ ok: true as const, data: d }));
  }, [topped]);

  // First visit: plant the sample work once.
  React.useEffect(() => {
    if (hydrated && raw === null) writeStoredKey(MANUFACTURING_KEY, seedData(Date.now()));
  }, [hydrated, raw]);

  const settled = React.useMemo(() => (decoded && now ? settle(decoded, now) : null), [decoded, now]);

  // Land due moves in storage (re-read first, so a write from elsewhere isn't lost).
  React.useEffect(() => {
    if (settled?.changed) changeManufacturing((d) => ({ ok: true as const, data: d }));
  }, [settled]);

  // Wake when the next planned move is due.
  React.useEffect(() => {
    if (!decoded || !now) return;
    const at = nextEventAt(decoded, now);
    if (at === null) return;
    const t = window.setTimeout(() => setNow(Date.now()), Math.min(2_147_000_000, Math.max(200, at - Date.now() + 60)));
    return () => window.clearTimeout(t);
  }, [decoded, now]);

  return { hydrated: !!settled, data: settled?.data ?? EMPTY_DATA, now };
}
