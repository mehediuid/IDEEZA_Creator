// The demo projects' manufacturing (owner, 2026-11-30: "every kind of data Manufacturing needs to
// show, there by default, so a new account is never blank — always-visible data to experiment
// with"). The sample record (manufacturing/seed.ts) covers every quote and order state on sample
// projects; this adds work on the account's own four demo projects, so their project and product
// pages show the Manufacturing line too and each stage can be walked from a real project:
// - BLE Data Logger — a draft, not sent yet;
// - Heart Rate Band — a quote request for 100 pcs, also priced at 250, two quotes in and one
//   request withdrawn;
// - Gesture LED Lamp — a quote accepted and checkout not paid yet;
// - Smart Plant Pot — an order in production.
// Every draft is made the way the project's ⋯ Send to manufacturing makes it (from-project.ts, the
// project's own build: its board, parts list, enclosure and picture), and every later step goes
// through the same rules a person's clicks do (send, withdraw, the sample manufacturers' answers,
// Accept & Continue). A project the maker already sent is left alone. Pure; relative imports only.

import { draftFromProject, type ProjectProductLike } from "../manufacturing/from-project";
import { fitOf } from "../manufacturing/fit";
import { quoteIdOf } from "../manufacturing/ids";
import { MANUFACTURERS } from "../manufacturing/manufacturers";
import { DAY_MS, HOUR_MS } from "../manufacturing/money";
import { servicesOf } from "../manufacturing/price";
import { approveParts, createDraft, sendRequest, startCheckout, withdrawQuote, type RequestInput } from "../manufacturing/rules";
import { plantOrder } from "../manufacturing/seed";
import { settle } from "../manufacturing/sim";
import type { Draft, ManufacturingData } from "../manufacturing/types";

/** Planted once per account (parked with its work, like the demo projects' own flag). */
export const DEMO_MANUFACTURING_KEY = "ideeza:manufacturing:demo";

/** A demo project as the project page reads it: its products with the build behind each. */
export type DemoProjectSource = { project: { id: string; name: string; image: string | null }; products: ProjectProductLike[] };

export type DemoStage = "draft" | "quotes" | "checkout" | "order";

/** Which demo project shows which stage (demo-projects.ts ids). */
export const DEMO_MANUFACTURING_STAGES: Readonly<Record<string, DemoStage>> = {
  proj_demo_logger: "draft",
  proj_demo_band: "quotes",
  proj_demo_lamp: "checkout",
  proj_demo_plant: "order",
};

/** The planted order's numbers, under the ones a person's work takes (ids.ts counts up from the top). */
const ORDER_N = 102383;
const ORDER_RFQ = 1031;

/** The project's draft as Send to manufacturing makes it, at `at`, with a stable id; null when
 *  nothing is built. */
function draftOf(src: DemoProjectSource, at: number, quantity: number): Draft | null {
  const r = draftFromProject(src.project, src.products, at);
  if (!r.ok) return null;
  return { ...r.draft, id: `s-mfd-${src.project.id.replace(/^proj_demo_/, "demo-")}`, quantity, sample: true };
}

/** Manufacturers that will quote these parts (a full or partial fit that doesn't decline), best first. */
function quotersOf(d: Draft, services: RequestInput["services"]): string[] {
  return MANUFACTURERS.filter((m) => {
    const f = fitOf(m, d.parts, d.include, services);
    return f.level !== "cant" && !(f.declines?.length);
  }).map((m) => m.id);
}

function requestFor(d: Draft, manufacturerIds: string[], volumes: number[], sentAt: number): RequestInput {
  const services = servicesOf(d.parts, d.include);
  return {
    draftId: d.id,
    services,
    assemblyProcess: services.assembly ? "SMT" : null,
    sides: services.assembly ? "Single-side" : null,
    volumes,
    targetCents: null,
    timeline: { from: sentAt + DAY_MS, to: sentAt + 25 * DAY_MS },
    requirement: "",
    manufacturerIds,
  };
}

function stageOf(data: ManufacturingData, stage: DemoStage, src: DemoProjectSource, now: number): ManufacturingData {
  if (stage === "draft") {
    const d = draftOf(src, now - DAY_MS, 25);
    const r = d && createDraft(data, d, now - DAY_MS);
    return r && r.ok ? r.data : data;
  }
  if (stage === "quotes") {
    const sentAt = now - 2 * DAY_MS;
    const d = draftOf(src, sentAt - DAY_MS, 100);
    if (!d) return data;
    const made = createDraft(data, d, sentAt - DAY_MS);
    if (!made.ok) return data;
    const services = servicesOf(d.parts, d.include);
    const picks = quotersOf(d, services).slice(0, 3);
    if (picks.length < 2) return made.data;
    const sent = sendRequest(made.data, requestFor(d, picks, [100, 250], sentAt), sentAt);
    if (!sent.ok) return made.data;
    let next = sent.data;
    // The third one asked is withdrawn before it answers.
    if (picks.length === 3) {
      const w = withdrawQuote(next, quoteIdOf(sent.requestId, 2), sentAt + 1000);
      if (w.ok) next = w.data;
    }
    return settle(next, sentAt + HOUR_MS).data;
  }
  if (stage === "checkout") {
    const sentAt = now - 6 * DAY_MS;
    const d = draftOf(src, sentAt - DAY_MS, 50);
    if (!d) return data;
    const made = createDraft(data, d, sentAt - DAY_MS);
    if (!made.ok) return data;
    const picks = quotersOf(d, servicesOf(d.parts, d.include)).slice(0, 1);
    if (!picks.length) return made.data;
    const sent = sendRequest(made.data, requestFor(d, picks, [50], sentAt), sentAt);
    if (!sent.ok) return made.data;
    let next = settle(sent.data, sentAt + HOUR_MS).data;
    const quoteId = quoteIdOf(sent.requestId, 0);
    // Its suggested parts (if any) were accepted, then Accept & Continue was pressed yesterday.
    const parts = approveParts(next, quoteId, sentAt + 2 * HOUR_MS);
    if (parts.ok) next = parts.data;
    const started = startCheckout(next, quoteId, 50, now - DAY_MS);
    return started.ok ? started.data : next;
  }
  // order: paid five days ago, in production now.
  const shipTo = data.addresses.find((a) => a.isDefault) ?? data.addresses[0];
  if (!shipTo || data.orders.some((o) => o.id === `ORD-${ORDER_N}`) || data.requests.some((r) => r.id === `RFQ-${ORDER_RFQ}`)) return data;
  const d = draftOf(src, now - 9 * DAY_MS, 100);
  if (!d) return data;
  const mfrId = quotersOf(d, servicesOf(d.parts, d.include))[0];
  if (!mfrId) return data;
  const planted = plantOrder(
    { n: ORDER_N, rfq: ORDER_RFQ, name: d.projectName, image: d.image ?? "", mfrId, parts: d.parts, volume: 100, paidAgoDays: 5, steps: [0, -4, -2, 1, 3, 4, 7], methodId: "dhl-standard", from: d },
    shipTo,
    now,
  );
  return {
    ...data,
    drafts: [planted.draft, ...data.drafts],
    requests: [planted.request, ...data.requests],
    quotes: [planted.quote, ...data.quotes],
    orders: [planted.order, ...data.orders],
  };
}

/**
 * The demo projects' manufacturing added to `data`: each demo project in `sources` gets its stage,
 * unless a draft already names it (the maker sent it themselves). Pure.
 */
export function withDemoProjectWork(data: ManufacturingData, sources: Readonly<Record<string, DemoProjectSource>>, now: number): ManufacturingData {
  let next = data;
  for (const [projectId, stage] of Object.entries(DEMO_MANUFACTURING_STAGES)) {
    const src = sources[projectId];
    if (!src || next.drafts.some((d) => d.projectId === projectId)) continue;
    next = stageOf(next, stage, src, now);
  }
  return next;
}
