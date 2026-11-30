// The freelance record (`ideeza:freelance`), live. It is the signed-in account's own work, so it
// parks and returns with the account (account/work-vault.ts). A first read plants the sample work
// (seed.ts) once; every read lands the sample freelancers' planned moves (sim.ts) and wakes itself
// when the next one is due. Writes go through `changeFreelance`, which re-reads the key first so two
// tabs never overwrite each other's change.
//
// Relative imports only.

import * as React from "react";
import { parseStored, readStoredKey, storedUnreadable, useStoredKey, writeStoredKey, type WriteResult } from "../key-store";
import { escrowNoteOf, releaseNoteOf, withFee } from "./money";
import { seedData } from "./seed";
import { nextEventAt, settle } from "./sim";
import type { FreelanceData, Payment } from "./types";
import type { Change } from "./rules";

export const FREELANCE_KEY = "ideeza:freelance";

const EMPTY: FreelanceData = { version: 1, seeded: 0, jobs: [], proposals: [], orders: [], payments: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const rows = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => isObj(x) && typeof x.id === "string") : [];

export function readable(v: unknown): v is FreelanceData {
  return isObj(v) && v.version === 1 && Array.isArray(v.jobs) && Array.isArray(v.orders);
}

/** A row written while the 10% came out of the freelancer's payout, as the fee-on-top rule writes it
 *  (owner 2026-11-26): an escrow row is the escrow and the fee that left your wallet, a release row
 *  pays the freelancer in full. Weekly hourly rows are written again by sim.ts on every read. */
function feeOnTop(p: Payment): Payment {
  if (p.type === "escrow" && p.note === "Held in escrow until you approve") return { ...p, note: escrowNoteOf(p.amount), amount: withFee(p.amount) };
  if (p.type === "release" && typeof p.note === "string" && p.note.endsWith("after 10% fee")) return { ...p, note: releaseNoteOf(p.amount) };
  return p;
}

/** The stored record, shape-checked: rows without an id are dropped, lists default to empty. */
export function decodeFreelance(raw: string | null): FreelanceData | null {
  const { value } = parseStored(raw);
  if (!readable(value)) return null;
  return {
    version: 1,
    seeded: typeof value.seeded === "number" ? value.seeded : 0,
    jobs: rows(value.jobs).map((j) => ({ offers: [], attachments: [], milestones: [], skills: [], ...j })) as unknown as FreelanceData["jobs"],
    proposals: rows(value.proposals).map((p) => ({ attachments: [], milestones: [], ...p })) as unknown as FreelanceData["proposals"],
    orders: rows(value.orders).map((o) => ({ steps: [], requests: [], attachments: [], ...o })) as unknown as FreelanceData["orders"],
    payments: (rows(value.payments) as unknown as FreelanceData["payments"]).map(feeOnTop),
  };
}

/** The record now, planting the sample work if the key is empty (an event, never a render). */
export function readFreelance(now: number): FreelanceData {
  const raw = readStoredKey(FREELANCE_KEY);
  if (raw === null) return seedData(now);
  return decodeFreelance(raw) ?? EMPTY;
}

/**
 * Applies one change from rules.ts to the freshest copy and saves it. The sample freelancers'
 * moves due by `now` land first, so a change never acts on a stale state. A key that holds
 * something unreadable is left alone (key-store's rule).
 */
export function changeFreelance(fn: (data: FreelanceData) => Change, now = Date.now()): Change & { write?: WriteResult } {
  if (storedUnreadable(FREELANCE_KEY, readable)) return { ok: false, reason: "Your freelance data can't be read in this browser, so nothing was changed." };
  const current = settle(readFreelance(now), now).data;
  const result = fn(current);
  if (!result.ok) return result;
  const write = writeStoredKey(FREELANCE_KEY, result.data);
  if (!write.ok) return { ok: false, reason: "This browser couldn't save it (storage is full or blocked)." };
  return { ...result, write };
}

/**
 * The record, live, with `now` (re-read on every change and whenever a planned move is due).
 * `hydrated` is false until the browser's copy is read and the sample work is planted.
 */
export function useFreelance(): { hydrated: boolean; data: FreelanceData; now: number } {
  const { hydrated, raw } = useStoredKey(FREELANCE_KEY);
  const [now, setNow] = React.useState(() => Date.now());
  // A change to the record moves the clock on too (in a callback, so no render cascades).
  React.useEffect(() => {
    const t = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(t);
  }, [raw]);

  const decoded = React.useMemo(() => (hydrated ? decodeFreelance(raw) : null), [hydrated, raw]);

  // First visit: plant the sample work once.
  React.useEffect(() => {
    if (hydrated && raw === null) writeStoredKey(FREELANCE_KEY, seedData(Date.now()));
  }, [hydrated, raw]);

  const settled = React.useMemo(() => (decoded && now ? settle(decoded, now) : null), [decoded, now]);

  // Land due moves in storage (re-read first, so a write from elsewhere isn't lost).
  React.useEffect(() => {
    if (settled?.changed) changeFreelance((d) => ({ ok: true, data: d }));
  }, [settled]);

  // Wake when the next planned move is due.
  React.useEffect(() => {
    if (!decoded || !now) return;
    const at = nextEventAt(decoded, now);
    if (at === null) return;
    const t = window.setTimeout(() => setNow(Date.now()), Math.min(2_147_000_000, Math.max(200, at - Date.now() + 60)));
    return () => window.clearTimeout(t);
  }, [decoded, now]);

  return { hydrated: !!settled, data: settled?.data ?? EMPTY, now };
}
