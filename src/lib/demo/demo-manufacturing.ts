// Manufacturing's sample work on the account's own projects (owner, 2026-11-30: "every kind of data
// there by default, a new account never blank" — then: "Manufacturing's data and My projects' data
// don't match; how do I know from My projects which one is in manufacturing?"). Every sample slot of
// the record (manufacturing/seed.ts) sits on one of the four demo projects in My projects, made from
// the project's own build the way its ⋯ Send to manufacturing makes a draft (from-project.ts): its
// board, parts list, enclosure, files and picture. The bought copy's draft (Air Quality Room
// Sensor, Copy #7 of 50) is a purchase My projects › Purchased holds already.
// - BLE Data Logger — a draft not sent yet; an order cancel requested; one cancelled.
// - Heart Rate Band — RFQ-1042 in every quote state; a refund requested; one refunded.
// - Gesture LED Lamp — a paid order not started; one shipped; one disputed; a quote accepted with
//   checkout not paid yet.
// - Smart Plant Pot — an order in production (with the manufacturer's question); one delivered;
//   one completed with a review.
// The checkout goes through the same rules a person's clicks do (send, the sample manufacturer's
// answer, Accept & Continue). Pure; relative imports only.

import { draftFromProject, type ProjectProductLike } from "../manufacturing/from-project";
import { fitOf } from "../manufacturing/fit";
import { quoteIdOf } from "../manufacturing/ids";
import { MANUFACTURERS } from "../manufacturing/manufacturers";
import { DAY_MS, HOUR_MS } from "../manufacturing/money";
import { servicesOf } from "../manufacturing/price";
import { approveParts, createDraft, sendRequest, startCheckout, type RequestInput } from "../manufacturing/rules";
import { seedData } from "../manufacturing/seed";
import { settle } from "../manufacturing/sim";
import type { Draft, ManufacturingData } from "../manufacturing/types";

/** Planted once per account (parked with its work, like the demo projects' own flag); `v` 2 = on
 *  the account's projects, 3 = Messages drops every conversation no request is behind any more,
 *  4 = the sample dispute runs as the Figma's Dispute Details (IDEEZA's case manager, dispute.ts),
 *  5 = its words read right with or without a name on the account, 6 = the decision date counts
 *  from the case's opening, as the page's "Decision expected by" does, 7 = the case runs in turns
 *  (agree / disagree, at most 3 rounds, then the lawyer; dispute.ts), 8 = its words read right with
 *  or without a name. */
export const DEMO_MANUFACTURING_KEY = "ideeza:manufacturing:demo";
export const DEMO_MANUFACTURING_VERSION = 8;

/** A project as the project page reads it: its products with the build behind each. */
export type DemoProjectSource = { project: { id: string; name: string; image: string | null }; products: ProjectProductLike[] };

const LOGGER = "proj_demo_logger";
const BAND = "proj_demo_band";
const LAMP = "proj_demo_lamp";
const PLANT = "proj_demo_plant";

/** Which project each sample slot sits on: the draft, the quote request, each order by number. */
export const DEMO_HOMES: { drone: string; hub: string; orders: Readonly<Record<number, string>>; checkout: string } = {
  drone: LOGGER,
  hub: BAND,
  orders: {
    102393: LAMP, // accepted (paid, not started)
    102392: PLANT, // in production, the manufacturer's question
    102391: LAMP, // shipped
    102390: PLANT, // delivered
    102389: BAND, // refund requested
    102388: LAMP, // disputed
    102384: LOGGER, // cancel requested
    102387: PLANT, // completed, reviewed
    102386: BAND, // refunded
    102385: LOGGER, // cancelled
  },
  checkout: LAMP,
};

/** The project's draft as Send to manufacturing makes it, at `at`; null when nothing is built. */
function draftOf(src: DemoProjectSource | undefined, at: number): Draft | null {
  if (!src) return null;
  const r = draftFromProject(src.project, src.products, at);
  return r.ok ? { ...r.draft, sample: true } : null;
}

/** Manufacturers that will quote these parts (a full or partial fit that doesn't decline), best first. */
function quotersOf(d: Draft, services: RequestInput["services"]): string[] {
  return MANUFACTURERS.filter((m) => {
    const f = fitOf(m, d.parts, d.include, services);
    return f.level !== "cant" && !f.declines?.length;
  }).map((m) => m.id);
}

/** A quote accepted yesterday with checkout not paid (Accept & Continue, UX study U43), on its
 *  project; added after any merge so its request number follows the record's own. Once. */
export function withDemoCheckout(data: ManufacturingData, sources: Readonly<Record<string, DemoProjectSource>>, now: number): ManufacturingData {
  if (data.drafts.some((d) => d.id === "s-mfd-checkout")) return data;
  const src = sources[DEMO_HOMES.checkout];
  const sentAt = now - 6 * DAY_MS;
  const made = draftOf(src, sentAt - DAY_MS);
  if (!made) return data;
  const d: Draft = { ...made, id: "s-mfd-checkout", quantity: 50 };
  const created = createDraft(data, d, sentAt - DAY_MS);
  if (!created.ok) return data;
  const services = servicesOf(d.parts, d.include);
  const picks = quotersOf(d, services).slice(0, 1);
  if (!picks.length) return created.data;
  const input: RequestInput = {
    draftId: d.id,
    services,
    assemblyProcess: services.assembly ? "SMT" : null,
    sides: services.assembly ? "Single-side" : null,
    volumes: [50],
    targetCents: null,
    timeline: { from: sentAt + DAY_MS, to: sentAt + 25 * DAY_MS },
    requirement: "",
    manufacturerIds: picks,
  };
  const sent = sendRequest(created.data, input, sentAt);
  if (!sent.ok) return created.data;
  let next = settle(sent.data, sentAt + HOUR_MS).data;
  const quoteId = quoteIdOf(sent.requestId, 0);
  const parts = approveParts(next, quoteId, sentAt + 2 * HOUR_MS);
  if (parts.ok) next = parts.data;
  const started = startCheckout(next, quoteId, 50, now - DAY_MS);
  return started.ok ? started.data : next;
}

/** The sample record on the account's projects (`sources` by project id), without the checkout
 *  (withDemoCheckout). A slot whose project isn't there keeps the sample's own made-up project. Pure. */
export function demoSeedRecord(sources: Readonly<Record<string, DemoProjectSource>>, now: number): ManufacturingData {
  const made = new Map<string, Draft | null>();
  const draftFor = (projectId: string, at: number): Draft | null => {
    if (!made.has(projectId)) made.set(projectId, draftOf(sources[projectId], at));
    return made.get(projectId) ?? null;
  };
  const data = seedData(now, (slot, n) => {
    const projectId = slot === "drone" ? DEMO_HOMES.drone : slot === "hub" ? DEMO_HOMES.hub : n !== undefined ? DEMO_HOMES.orders[n] : undefined;
    return projectId ? draftFor(projectId, now - 60 * DAY_MS) : null;
  });
  return data;
}

/**
 * An older record brought onto the account's projects: the sample work that isn't (drafts planted
 * as samples, not a bought copy's, with everything sent from them) is taken out unless one of the
 * maker's own orders hangs on it, and `fresh`'s work is put in where its ids are free. The maker's
 * own drafts, requests, quotes, orders and addresses stay as they are. Pure.
 */
export function rehomeManufacturing(existing: ManufacturingData, fresh: ManufacturingData): ManufacturingData {
  const ownOrderOn = new Set(existing.orders.filter((o) => !o.sample).map((o) => o.draftId));
  const gone = new Set(existing.drafts.filter((d) => d.sample && !d.copy && !ownOrderOn.has(d.id)).map((d) => d.id));
  const goneRequests = new Set(existing.requests.filter((r) => gone.has(r.draftId)).map((r) => r.id));
  // A bought copy's sample draft stays, under the name My projects gives the purchase and the
  // copy's real key (the first sample had a made-up one).
  const freshOf = new Map(fresh.drafts.map((d) => [d.id, d]));
  const kept: ManufacturingData = {
    ...existing,
    drafts: existing.drafts
      .filter((d) => !gone.has(d.id))
      .map((d) => {
        const f = d.sample && d.copy ? freshOf.get(d.id) : undefined;
        return f?.copy ? { ...d, projectName: f.projectName, copy: f.copy } : d;
      }),
    requests: existing.requests.filter((r) => !goneRequests.has(r.id)),
    quotes: existing.quotes.filter((q) => !goneRequests.has(q.requestId)),
    orders: existing.orders.filter((o) => !gone.has(o.draftId)),
  };
  const add = <T extends { id: string }>(have: T[], more: readonly T[]) => [...have, ...more.filter((x) => !have.some((h) => h.id === x.id))];
  return {
    ...kept,
    drafts: add(kept.drafts, fresh.drafts),
    requests: add(kept.requests, fresh.requests),
    quotes: add(kept.quotes, fresh.quotes),
    orders: add(kept.orders, fresh.orders),
    addresses: kept.addresses.length ? kept.addresses : fresh.addresses,
  };
}
