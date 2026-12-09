// Update NFT (the dev team's gap list, 2026-12-06, item 1: "On the old page the owner could send the
// project's latest details to the NFT and follow the request — waiting, cancel, rejected with a
// reason"). The Main NFT carries the project's details as they were when it got them: the name, the
// description, the cover and the products (`ListingMetadata`, the same shape a listing stamps). When
// the project changes after that, Earn › Sell's Main NFT panel says the NFT is out of date and offers
// Update NFT: a request to IDEEZA, which checks the new details and then puts them on the NFT.
//
// What the NFT holds now is the newest of:
// - a baseline, written once the first time the panel reads a minted project with nothing else (the
//   details as they were then, dated the mint);
// - each Main listing's metadata — listing and relisting stamp it, so a relist is an update too;
// - each request IDEEZA took (sent + `NFT_REVIEW_MS`, neither cancelled nor turned down).
// A request is `waiting` until IDEEZA's check ends; the owner can cancel it until then. The demo's
// IDEEZA takes every request after `NFT_REVIEW_MS`; "Turn it down" (Prototype only) shows the
// rejected state with its reason. Nothing is charged and no wallet is asked: the old page asked none.
//
// Relative imports only, so node:test loads the compiled module.

import { parseStored, readStoredKey, writeStoredKey, type WriteResult } from "../key-store";
import { metadataDiff } from "./listing";
import type { Listing, ListingMetadata } from "./types";

export const NFT_UPDATES_KEY = "ideeza:market:nft-updates";
/** The demo's IDEEZA check: how long a request waits before the NFT is updated. */
export const NFT_REVIEW_MS = 20_000;
/** The reason the demo's "Turn it down" gives, naming the first thing the request changes. */
export function sampleRejectReason(changes: readonly string[]): string {
  const first = changes[0] ?? "";
  if (!first.startsWith("the ")) return "The new details don't follow IDEEZA's listing rules. Check them, then send them again.";
  return `${first[0].toUpperCase()}${first.slice(1)} doesn't follow IDEEZA's listing rules. Change it, then send it again.`;
}

export type NftUpdateRequest = {
  id: string;
  projectId: string;
  at: number;
  /** The details sent. */
  details: ListingMetadata;
  /** What they change on the NFT, in `metadataDiff`'s words. */
  changes: string[];
  cancelledAt?: number;
  rejected?: { at: number; reason: string };
};

export type NftBaseline = { projectId: string; details: ListingMetadata };

export type NftUpdatesStore = { version: 1; requests: NftUpdateRequest[]; baselines: NftBaseline[] };

export const EMPTY_NFT_UPDATES: NftUpdatesStore = { version: 1, requests: [], baselines: [] };

export type NftRequestState = "waiting" | "updated" | "cancelled" | "rejected";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === "string";

function sanitizeDetails(raw: unknown): ListingMetadata | null {
  if (!isObj(raw) || !isStr(raw.name) || !isStr(raw.description) || !isNum(raw.at) || !Array.isArray(raw.products)) return null;
  const products = raw.products
    .filter((p): p is { id: string; name: string } => isObj(p) && isStr(p.id) && isStr(p.name))
    .map(({ id, name }) => ({ id, name }));
  return { name: raw.name, description: raw.description, products, cover: (raw.cover ?? null) as ListingMetadata["cover"], at: raw.at };
}

function sanitizeRequest(raw: unknown): NftUpdateRequest | null {
  if (!isObj(raw) || !isStr(raw.id) || !isStr(raw.projectId) || !isNum(raw.at)) return null;
  const details = sanitizeDetails(raw.details);
  if (!details) return null;
  const out: NftUpdateRequest = {
    id: raw.id,
    projectId: raw.projectId,
    at: raw.at,
    details,
    changes: Array.isArray(raw.changes) ? raw.changes.filter(isStr) : [],
  };
  if (isNum(raw.cancelledAt)) out.cancelledAt = raw.cancelledAt;
  if (isObj(raw.rejected) && isNum(raw.rejected.at) && isStr(raw.rejected.reason)) out.rejected = { at: raw.rejected.at, reason: raw.rejected.reason };
  return out;
}

export function decodeNftUpdates(raw: string | null): NftUpdatesStore {
  const { value } = parseStored(raw);
  if (!isObj(value)) return EMPTY_NFT_UPDATES;
  const requests = Array.isArray(value.requests) ? value.requests.map(sanitizeRequest).filter((r): r is NftUpdateRequest => r !== null) : [];
  const baselines = Array.isArray(value.baselines)
    ? value.baselines
        .map((b) => (isObj(b) && isStr(b.projectId) ? { projectId: b.projectId, details: sanitizeDetails(b.details) } : null))
        .filter((b): b is NftBaseline => b !== null && b.details !== null)
    : [];
  return { version: 1, requests, baselines };
}

export function readNftUpdates(): NftUpdatesStore {
  return decodeNftUpdates(readStoredKey(NFT_UPDATES_KEY));
}

export function writeNftUpdates(next: NftUpdatesStore): WriteResult {
  return writeStoredKey(NFT_UPDATES_KEY, next);
}

/** When IDEEZA's check of `r` ends. */
export const updatedAtOf = (r: NftUpdateRequest): number => r.at + NFT_REVIEW_MS;

export function requestStateOf(r: NftUpdateRequest, now: number): NftRequestState {
  if (r.cancelledAt !== undefined) return "cancelled";
  if (r.rejected) return "rejected";
  return now >= updatedAtOf(r) ? "updated" : "waiting";
}

/** What the NFT holds now and since when, or null when nothing says (the panel writes a baseline). */
export function nftHoldsOf(
  projectId: string,
  store: NftUpdatesStore,
  listings: readonly Listing[],
  now: number,
): { details: ListingMetadata; at: number; via: "mint" | "listing" | "update" } | null {
  const candidates: { details: ListingMetadata; at: number; via: "mint" | "listing" | "update" }[] = [];
  const base = store.baselines.find((b) => b.projectId === projectId);
  if (base) candidates.push({ details: base.details, at: base.details.at, via: "mint" });
  for (const l of listings) {
    if (l.projectId === projectId && l.slot === "main") candidates.push({ details: l.metadata, at: l.metadata.at, via: "listing" });
  }
  for (const r of store.requests) {
    if (r.projectId === projectId && requestStateOf(r, now) === "updated") candidates.push({ details: r.details, at: updatedAtOf(r), via: "update" });
  }
  if (!candidates.length) return null;
  return candidates.reduce((a, b) => (b.at > a.at ? b : a));
}

export type NftDetailsView =
  /** The NFT shows the project as it is. */
  | { kind: "upToDate"; since: number; via: "mint" | "listing" | "update" }
  /** The project changed since; `rejected` is the last request when IDEEZA turned it down. */
  | { kind: "changed"; changes: string[]; since: number; rejected: NftUpdateRequest | null }
  /** A request is with IDEEZA. */
  | { kind: "waiting"; request: NftUpdateRequest }
  /** The Main listing is paused for the change: relisting sends the new details. */
  | { kind: "relist"; changes: string[] };

/** The panel's state. `paused`: the Main listing is paused (its Relist sends the details). */
export function nftDetailsViewOf(f: {
  projectId: string;
  current: ListingMetadata;
  store: NftUpdatesStore;
  listings: readonly Listing[];
  paused: boolean;
  now: number;
}): NftDetailsView | null {
  const mine = f.store.requests.filter((r) => r.projectId === f.projectId).sort((a, b) => b.at - a.at);
  const waiting = mine.find((r) => requestStateOf(r, f.now) === "waiting");
  if (waiting) return { kind: "waiting", request: waiting };
  const holds = nftHoldsOf(f.projectId, f.store, f.listings, f.now);
  if (!holds) return null;
  const changes = metadataDiff(holds.details, f.current);
  if (!changes.length) return { kind: "upToDate", since: holds.at, via: holds.via };
  if (f.paused) return { kind: "relist", changes };
  const last = mine[0];
  const rejected = last && requestStateOf(last, f.now) === "rejected" && (last.rejected?.at ?? 0) > holds.at ? last : null;
  return { kind: "changed", changes, since: holds.at, rejected };
}

// ───────────────────────── writes ─────────────────────────

/** The first read of a minted project with nothing to compare against: the NFT holds `details`. */
export function withBaseline(store: NftUpdatesStore, projectId: string, details: ListingMetadata): NftUpdatesStore {
  if (store.baselines.some((b) => b.projectId === projectId)) return store;
  return { ...store, baselines: [...store.baselines, { projectId, details }] };
}

/** Sends the project's details to IDEEZA. One waiting request per project: a new one replaces it. */
export function withRequest(store: NftUpdatesStore, req: NftUpdateRequest, now: number): NftUpdatesStore {
  const kept = store.requests.filter((r) => !(r.projectId === req.projectId && requestStateOf(r, now) === "waiting"));
  return { ...store, requests: [...kept, req] };
}

/** Cancel request: only while it waits. */
export function withCancelled(store: NftUpdatesStore, id: string, now: number): NftUpdatesStore {
  return {
    ...store,
    requests: store.requests.map((r) => (r.id === id && requestStateOf(r, now) === "waiting" ? { ...r, cancelledAt: now } : r)),
  };
}

/** IDEEZA turns it down (the demo's "Turn it down"): only while it waits. */
export function withRejected(store: NftUpdatesStore, id: string, now: number, reason?: string): NftUpdatesStore {
  return {
    ...store,
    requests: store.requests.map((r) =>
      r.id === id && requestStateOf(r, now) === "waiting" ? { ...r, rejected: { at: now, reason: reason ?? sampleRejectReason(r.changes) } } : r,
    ),
  };
}

/** "the name, the cover and 1 product added". */
export function changesText(changes: readonly string[]): string {
  if (changes.length <= 1) return changes[0] ?? "";
  return `${changes.slice(0, -1).join(", ")} and ${changes[changes.length - 1]}`;
}
