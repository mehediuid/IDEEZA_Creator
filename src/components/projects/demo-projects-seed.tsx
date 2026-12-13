"use client";

// Plants the account's demo projects (lib/demo/demo-projects.ts; owner,
// 2026-11-16: My projects always has data) before any store reads them.
// Mounted in the root layout ahead of the providers: a layout effect runs
// before every store's hydrating effect, so the projects and builds stores
// read the four projects on their first read, and the market and editions
// readers are told to re-read (notifyStores).
//
// Once per account: DEMO_SEED_KEY is part of the account's work, parked and
// restored with it (work-vault.ts), so a new account gets its own four and a
// returning one keeps whatever it did with them. With them come the demo
// creators' purchases of sample listings (demo-purchases.ts; owner, 2026-11-19:
// My projects › Purchased always has every kind). A later seed version only
// tops up what it added (copy tracks a planted project lacks, the sales and
// purchases it lacks while their listings can still take them; version 8 the
// lamp's Innovations share and the clips shared to the Feed, for the profile's
// Timeline — demo-shares.ts). Manufacturing's sample work comes with them (plantDemoManufacturing,
// owner 2026-11-30: never blank). Nothing is
// written over a store that doesn't read (an unreadable list stays as it is),
// and a project already there is never replaced.

import * as React from "react";
import { commerceKey } from "@/lib/commerce/record";
import { BUILDS_KEY } from "@/lib/create/history";
import { notifyStores } from "@/lib/key-store";
import { DEMO_PROJECT_IDS, DEMO_SEED_KEY, DEMO_SEED_VERSION, DEMO_SHOWCASED_V8, demoSeedOf, withDemoSales, withDemoShowcases } from "@/lib/demo/demo-projects";
import { withDemoShares } from "@/lib/demo/demo-shares";
import { FEED_PREFS_KEY } from "@/lib/innovations/feed-prefs";
import { withDemoResales, withDemoSampleSales, withDemoUnits } from "@/lib/demo/demo-purchases";
import { normalizeResales, RESALES_KEY } from "@/lib/market/resales";
import { normalizeUnits, UNITS_KEY } from "@/lib/market/units";
import { ACQUIRED_KEY, acquiredToPlant } from "@/lib/demo/acquired-projects";
import { PROJECTS_KEY } from "@/lib/manual/projects";
import { normalizeSampleSales, PHONE_SAMPLE_SALES_KEY } from "@/lib/market/phone-sample-sales";
import { EDITIONS_KEY, LISTINGS_KEY, SALES_KEY, type EditionTrack, type Sale } from "@/lib/market/types";
import { DEMO_MANUFACTURING_KEY, DEMO_MANUFACTURING_VERSION, demoSeedRecord, rehomeManufacturing, withDemoCheckout, type DemoProjectSource } from "@/lib/demo/demo-manufacturing";
import { topUpSamples } from "@/lib/manufacturing/seed";
import { decodeManufacturing, MANUFACTURING_KEY } from "@/lib/manufacturing/store";
import type { ManufacturingData } from "@/lib/manufacturing/types";
import { MESSAGES_KEY } from "@/lib/messages/types";
import { buildsOf, productsOfProject } from "@/lib/manual/project-read";
import type { ManualProject } from "@/lib/manual/projects";
import type { BuildJob } from "@/lib/create/history";
import { plantDemoApp } from "@/lib/project-app/app-record";

type WithId = { id: string };

function readList(storage: Storage, key: string): unknown[] | null {
  const raw = storage.getItem(key);
  if (raw === null) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

const hasId = (list: unknown[], id: string) => list.some((x) => typeof x === "object" && x !== null && (x as WithId).id === id);

function withMissing<T extends WithId>(list: unknown[], add: readonly T[]): unknown[] {
  return [...list, ...add.filter((x) => !hasId(list, x.id))];
}

/** The planted seed's version: 1 for a planting from before versions, 0 for none. */
function plantedVersion(storage: Storage): number {
  const raw = storage.getItem(DEMO_SEED_KEY);
  if (raw === null) return 0;
  try {
    const v = (JSON.parse(raw) as { v?: unknown }).v;
    return typeof v === "number" ? v : 1;
  } catch {
    return 1;
  }
}

/** The demo creators' purchases of sample listings the account lacks; false when the list doesn't read. */
function plantSamplePurchases(storage: Storage, now: number): boolean {
  const held = readList(storage, PHONE_SAMPLE_SALES_KEY);
  if (!held) return false;
  const sales = normalizeSampleSales(held);
  const next = withDemoSampleSales(sales, now);
  if (next.length === sales.length) return false;
  storage.setItem(PHONE_SAMPLE_SALES_KEY, JSON.stringify(next));
  return true;
}

/** The demo units already made (units.ts) the log lacks, on the copies their sales hold. */
function plantUnits(storage: Storage, now: number): boolean {
  const log = readList(storage, UNITS_KEY);
  const sample = readList(storage, PHONE_SAMPLE_SALES_KEY);
  const own = readList(storage, SALES_KEY);
  if (!log || !sample || !own) return false;
  const held = normalizeUnits(log);
  const next = withDemoUnits(held, normalizeSampleSales(sample), own as Sale[], now);
  if (next.length === held.length) return false;
  storage.setItem(UNITS_KEY, JSON.stringify(next));
  return true;
}

/** The demo creators' copies for sale and sold on (resales.ts) the list lacks, while their sellers hold them. */
function plantResales(storage: Storage, now: number): boolean {
  const list = readList(storage, RESALES_KEY);
  const sample = readList(storage, PHONE_SAMPLE_SALES_KEY);
  const own = readList(storage, SALES_KEY);
  const log = readList(storage, UNITS_KEY);
  const projects = readList(storage, PROJECTS_KEY);
  if (!list || !sample || !own || !log || !projects) return false;
  const held = normalizeResales(list);
  const ownOf = (projectId: string) => {
    const p = projects.find((x) => typeof x === "object" && x !== null && (x as WithId).id === projectId) as { name?: unknown } | undefined;
    const tracks = readList(storage, EDITIONS_KEY(projectId)) as EditionTrack[] | null;
    return p && tracks ? { name: typeof p.name === "string" ? p.name : projectId, tracks } : null;
  };
  const next = withDemoResales(held, normalizeSampleSales(sample), own as Sale[], normalizeUnits(log), now, ownOf);
  if (next.length === held.length && next.every((r, i) => r === held[i])) return false;
  storage.setItem(RESALES_KEY, JSON.stringify(next));
  return true;
}

/** The clips shared to the Feed with words (demo-shares.ts) the phone's Feed prefs lack; nothing when
 *  the stored prefs don't read. */
function plantShares(storage: Storage, now: number): boolean {
  const raw = storage.getItem(FEED_PREFS_KEY);
  let stored: unknown = undefined;
  if (raw !== null) {
    try {
      stored = JSON.parse(raw);
    } catch {
      return false;
    }
  }
  const next = withDemoShares(stored, now);
  if (!next) return false;
  storage.setItem(FEED_PREFS_KEY, JSON.stringify(next));
  return true;
}

/** An older planting gets what a later seed added: copy tracks it lacks, on projects still there whose copies
 *  read; the sales it lacks, while what they sold is still there; the sample purchases. Nothing the maker changed
 *  is replaced. True when it wrote. */
function topUp(storage: Storage, now: number, planted: number): boolean {
  const projects = readList(storage, PROJECTS_KEY);
  if (!projects) return false;
  const seed = demoSeedOf(now);
  let wrote = false;
  try {
    if (planted < 8) {
      // Version 8: the lamp shared on Innovations (unless it is gone or shared already) and the shares.
      const shared = withDemoShowcases(projects, seed.projects, DEMO_SHOWCASED_V8);
      if (shared.some((x, i) => x !== projects[i])) {
        storage.setItem(PROJECTS_KEY, JSON.stringify(shared));
        wrote = true;
      }
      if (plantShares(storage, now)) wrote = true;
    }
    for (const [projectId, tracks] of Object.entries(seed.editions)) {
      if (!hasId(projects, projectId)) continue;
      const held = readList(storage, EDITIONS_KEY(projectId));
      if (!held) continue;
      const next = withMissing(held, tracks);
      if (next.length !== held.length) {
        storage.setItem(EDITIONS_KEY(projectId), JSON.stringify(next));
        wrote = true;
      }
    }
    const sales = readList(storage, SALES_KEY);
    if (sales) {
      const ours = seed.sales.filter((x) => hasId(projects, x.projectId));
      const tracksOf = (projectId: string) => readList(storage, EDITIONS_KEY(projectId)) as EditionTrack[] | null;
      const next = withDemoSales(sales as Sale[], ours, tracksOf);
      if (next.length !== sales.length) {
        storage.setItem(SALES_KEY, JSON.stringify(next));
        wrote = true;
      }
    }
    if (plantSamplePurchases(storage, now)) wrote = true;
    if (plantUnits(storage, now)) wrote = true;
    if (plantResales(storage, now)) wrote = true;
    storage.setItem(DEMO_SEED_KEY, JSON.stringify({ v: DEMO_SEED_VERSION, at: now, ids: DEMO_PROJECT_IDS }));
  } catch {
    return false;
  }
  return wrote;
}

/** True when it planted or topped them up now. */
export function plantDemoProjects(storage: Storage, now: number): boolean {
  const planted = plantedVersion(storage);
  if (planted >= DEMO_SEED_VERSION) return false;
  if (planted > 0) return topUp(storage, now, planted);
  const lists = [PROJECTS_KEY, BUILDS_KEY, LISTINGS_KEY, SALES_KEY].map((k) => readList(storage, k));
  const [projects, builds, listings, sales] = lists;
  if (!projects || !builds || !listings || !sales) return false;
  const seed = demoSeedOf(now);
  try {
    storage.setItem(PROJECTS_KEY, JSON.stringify(withMissing(projects, seed.projects)));
    storage.setItem(BUILDS_KEY, JSON.stringify(withMissing(builds, seed.builds)));
    storage.setItem(LISTINGS_KEY, JSON.stringify(withMissing(listings, seed.listings)));
    storage.setItem(SALES_KEY, JSON.stringify(withMissing(sales, seed.sales)));
    for (const [projectId, tracks] of Object.entries(seed.editions)) {
      if (storage.getItem(EDITIONS_KEY(projectId)) === null) storage.setItem(EDITIONS_KEY(projectId), JSON.stringify(tracks));
    }
    for (const p of seed.projects) {
      if (p.mint && storage.getItem(commerceKey(p.id)) === null) {
        storage.setItem(commerceKey(p.id), JSON.stringify({ v: 1, mint: p.mint, ownerConfirmedAt: p.ownerConfirmedAt }));
      }
    }
    plantSamplePurchases(storage, now);
    plantUnits(storage, now);
    plantResales(storage, now);
    plantShares(storage, now);
    storage.setItem(DEMO_SEED_KEY, JSON.stringify({ v: DEMO_SEED_VERSION, at: now, ids: DEMO_PROJECT_IDS }));
  } catch {
    // Storage full or blocked: the account simply has no demo projects this time.
    return false;
  }
  return true;
}

/** A project for every sample Main NFT bought and not made before (acquired-projects.ts): the buyer's own,
 *  browsed like any project. Runs on every start, after the demo planting, ahead of the stores. */
export function plantAcquired(storage: Storage): boolean {
  const projects = readList(storage, PROJECTS_KEY);
  const builds = readList(storage, BUILDS_KEY);
  const sales = readList(storage, PHONE_SAMPLE_SALES_KEY);
  if (!projects || !builds || !sales) return false;
  let made: string[] = [];
  try {
    const raw: unknown = JSON.parse(storage.getItem(ACQUIRED_KEY) ?? "[]");
    made = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    made = [];
  }
  const add = acquiredToPlant(normalizeSampleSales(sales), new Set(made));
  if (!add.length) return false;
  try {
    storage.setItem(PROJECTS_KEY, JSON.stringify(withMissing(projects, add.map((a) => a.project))));
    storage.setItem(BUILDS_KEY, JSON.stringify(withMissing(builds, add.flatMap((a) => a.builds))));
    for (const { project } of add) {
      if (project.mint && storage.getItem(commerceKey(project.id)) === null) {
        storage.setItem(commerceKey(project.id), JSON.stringify({ v: 1, mint: project.mint, ownerConfirmedAt: project.ownerConfirmedAt }));
      }
    }
    storage.setItem(ACQUIRED_KEY, JSON.stringify([...made, ...add.map((a) => a.project.id)]));
  } catch {
    return false;
  }
  return true;
}

/** The rfq conversations (Messages) about a draft and manufacturer the record no longer has a
 *  request between: taken out, with their entries, after rehoming (their cards would have nothing
 *  to draw, and their title would name a project that is gone). */
function dropOrphanRfqThreads(storage: Storage, data: ManufacturingData): void {
  const raw = storage.getItem(MESSAGES_KEY);
  if (raw === null) return;
  let m: { conversations?: unknown; entries?: unknown } | null = null;
  try {
    m = JSON.parse(raw) as { conversations?: unknown; entries?: unknown };
  } catch {
    return;
  }
  if (!m || !Array.isArray(m.conversations)) return;
  const asked = new Set(data.requests.flatMap((r) => r.manufacturerIds.map((m) => `${r.draftId}|${m}`)));
  const orphan = new Set(
    m.conversations
      .filter((c): c is { id: string; subject: { kind?: unknown; draftId?: unknown; manufacturerId?: unknown } } => typeof c === "object" && c !== null && typeof (c as WithId).id === "string")
      .filter((c) => c.subject?.kind === "rfq" && !asked.has(`${String(c.subject.draftId)}|${String(c.subject.manufacturerId)}`))
      .map((c) => c.id),
  );
  if (!orphan.size) return;
  const conversations = m.conversations.filter((c) => !orphan.has((c as WithId).id));
  const entries = Array.isArray(m.entries) ? m.entries.filter((e) => !(typeof e === "object" && e !== null && orphan.has((e as { conversationId?: string }).conversationId ?? ""))) : m.entries;
  storage.setItem(MESSAGES_KEY, JSON.stringify({ ...m, conversations, entries }));
}

function plantedManufacturing(storage: Storage): number {
  const raw = storage.getItem(DEMO_MANUFACTURING_KEY);
  if (raw === null) return 0;
  try {
    const v = (JSON.parse(raw) as { v?: unknown }).v;
    return typeof v === "number" ? v : 1;
  } catch {
    return 1;
  }
}

/**
 * Manufacturing's sample work at the account's start (owner, 2026-11-30: never blank, every kind of
 * data there to try — and on the account's own projects, so My projects and Manufacturing match):
 * the sample record with every slot on a demo project (demo-manufacturing.ts), made from their
 * builds, plus a checkout left unpaid. A record from before (version 1 or a visit before this) gets
 * its sample work rehomed: samples on made-up projects out, these in; the maker's own work stays,
 * and Messages drops the conversations about drafts that went. Once per version; a record that
 * doesn't read is left alone. True when it wrote.
 */
export function plantDemoManufacturing(storage: Storage, now: number): boolean {
  if (plantedManufacturing(storage) >= DEMO_MANUFACTURING_VERSION) return false;
  const raw = storage.getItem(MANUFACTURING_KEY);
  const existing = raw === null ? null : decodeManufacturing(raw);
  const projects = readList(storage, PROJECTS_KEY);
  const builds = readList(storage, BUILDS_KEY);
  if ((raw !== null && !existing) || !projects || !builds) return false;
  const sources: Record<string, DemoProjectSource> = {};
  for (const id of DEMO_PROJECT_IDS) {
    const p = projects.find((x) => typeof x === "object" && x !== null && (x as WithId).id === id) as ManualProject | undefined;
    if (!p) continue;
    const products = productsOfProject(p, buildsOf(p, builds as BuildJob[]))
      .filter((x) => x.dropped === null)
      .map((x) => ({ id: x.id, name: x.name, job: x.built?.ref.job ?? null, bp: x.built?.product ?? null }));
    sources[id] = { project: { id: p.id, name: p.name, image: null }, products };
  }
  try {
    const fresh = demoSeedRecord(sources, now);
    const merged = existing ? rehomeManufacturing(topUpSamples(existing).data, fresh) : fresh;
    const next = withDemoCheckout(merged, sources, now);
    storage.setItem(MANUFACTURING_KEY, JSON.stringify(next));
    if (existing) dropOrphanRfqThreads(storage, next);
    storage.setItem(DEMO_MANUFACTURING_KEY, JSON.stringify({ v: DEMO_MANUFACTURING_VERSION, at: now }));
  } catch {
    return false;
  }
  return true;
}

export function DemoProjectsSeed() {
  React.useLayoutEffect(() => {
    let storage: Storage;
    try {
      storage = window.localStorage;
    } catch {
      return;
    }
    const now = Date.now();
    const planted = plantDemoProjects(storage, now);
    const acquired = plantAcquired(storage);
    const manufacturing = plantDemoManufacturing(storage, now);
    // The Smart Plant Pot's built sample app (gap item 3, Prototype only), once per account.
    const app = plantDemoApp(storage, now, (id) => hasId(readList(storage, PROJECTS_KEY) ?? [], id));
    if (planted || acquired || manufacturing || app) notifyStores();
  }, []);
  return null;
}
