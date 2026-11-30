// The sample work (A15, X21, Prototype only), planted once per account so every screen and every
// state can be walked from the first visit:
// - Draft: "Complete Drone System" (3 boards, 3 printed parts, as drawn) and "Air Quality Room
//   Sensor" made from a bought copy (Copy #7 of 50 · Business use, 40 units left).
// - Quotes: "Smart Plant Watering Hub", RFQ-1042 to five manufacturers — two Quote Received (one
//   revised once, with 2 substitute parts to review), so Compare quotes shows from the first visit
//   (U15), Declined (with its reason), Expired, Pending.
// - "65W GaN Charger Board": an Accepted quote and its order (ORD-102393, Accepted); the other
//   quote Not chosen.
// - Orders in every status: Accepted, In Progress, Shipped, Delivered, Refund Requested, Disputed
//   (with a thread), Cancel Requested; history: Completed (with a review), Refunded, Cancelled.
// - Two saved addresses, the Figma's the default.
// Every later step of a sample order is planned days ahead, so nothing races on the first visit.
// Pure, relative imports only.

import { QUOTE_VALID_DAYS, SHIPPING_METHODS, couponOf, defaultAssembly, defaultPcbSpec, defaultPrintSpec, defaultStencil, type BuildTimeId } from "./catalog";
import { fitOf } from "./fit";
import { manufacturerOf } from "./manufacturers";
import { DAY_MS, HOUR_MS, MINUTE_MS, usd } from "./money";
import { quotePriceFor, quoteTotalCents, servicesOf, summaryOf, wholeUnits } from "./price";
import { ORDER_QUESTION, sampleSubstitutes } from "./rules";
import { trackingNumberOf } from "./sim";
import { sampleCopyKeyOf } from "../market/units";
import type { Address, BomLine, Draft, DraftPart, FileRef, ManufacturingData, Order, PlacementLine, PrintSpec, Quote, QuoteEvent, QuoteRequest, ServiceId } from "./types";
import { openingOf, respondentTurn } from "./dispute";

const img = (name: string) => `/innovations/${name}`;

const placementOf = (bom: readonly BomLine[]): PlacementLine[] =>
  bom.map((l) => ({ designators: l.ref, partName: l.name, ...(l.mpn ? { comment: l.mpn } : null), ...(l.pkg ? { footprint: l.pkg } : null) }));

function board(
  id: string,
  productName: string,
  name: string,
  image: string,
  layers: number,
  w: number,
  h: number,
  finish: string,
  opts: { assembly?: boolean; stencil?: boolean; bom?: BomLine[] } = {},
): DraftPart {
  const detected = { layers, widthMm: w, heightMm: h };
  const bom = opts.bom ?? [];
  return {
    id,
    kind: "pcb",
    productId: null,
    productName,
    name,
    image,
    detected,
    bom,
    placement: placementOf(bom),
    pcb: { ...defaultPcbSpec(detected), surfaceFinish: finish, assembly: opts.assembly ? defaultAssembly() : null, stencil: opts.stencil ? defaultStencil() : null },
  };
}

function shell(id: string, productName: string, name: string, image: string, size: { l: number; w: number; h: number }, print: Partial<PrintSpec> = {}): DraftPart {
  return { id, kind: "3d", productId: null, productName, name, image, sizeMm: size, modelUrl: null, print: { ...defaultPrintSpec(), ...print } };
}

const files = (slug: string, boards: number, firmware: boolean): FileRef[] => [
  ...Array.from({ length: boards }, (_, i): FileRef => ({ name: `${slug}${boards > 1 ? `-board-${i + 1}` : ""}-board-files.zip`, size: 162_000 + i * 21_400, kind: "board" })),
  { name: `${slug}-parts-list.csv`, size: 620, kind: "bom" },
  { name: `${slug}-placement.csv`, size: 540, kind: "placement" },
  ...(firmware ? [{ name: `${slug.replace(/-/g, "_")}.ino`, size: 4_200, kind: "firmware" as const }] : []),
];

// The Figma's parts list (SPEC-05), numbered from U1 and with "Package" spelled out.
const DRONE_BOM: BomLine[] = [
  { ref: "U1", name: "AMS54-45.33", mpn: "AMs1117.33", pkg: "SOT-223", qty: 4, maker: "Yego" },
  { ref: "U2", name: "BMT76-32.12", mpn: "BMs1188.45", pkg: "SOT-223", qty: 3, maker: "Zima" },
  { ref: "U3", name: "QRS12-56.78", mpn: "QRs1005.67", pkg: "SOT-223", qty: 5, maker: "Tango" },
  { ref: "U4", name: "PLX45-12.34", mpn: "PLs987.21", pkg: "SOT-223", qty: 2, maker: "Echo" },
  { ref: "U5", name: "XCV90-77.88", mpn: "XCs1456.89", pkg: "SOT-223", qty: 6, maker: "Oscar" },
  { ref: "U6", name: "YZA34-23.45", mpn: "YAs765.43", pkg: "SOT-223", qty: 1, maker: "Nova" },
  { ref: "U7", name: "BCD89-11.22", mpn: "BCs910.12", pkg: "SOT-223", qty: 4, maker: "Luna" },
  { ref: "U8", name: "EFG67-99.99", mpn: "EFs654.32", pkg: "SOT-223", qty: 7, maker: "Sierra" },
  { ref: "U9", name: "HIJ45-30.10", mpn: "HJs1234.56", pkg: "SOT-223", qty: 5, maker: "Maverick" },
  { ref: "U10", name: "KLM12-88.88", mpn: "KLs987.65", pkg: "SOT-223", qty: 3, maker: "Zephyr" },
];

const HUB_BOM: BomLine[] = [
  { ref: "U1", name: "ESP32-C3 module", qty: 1 },
  { ref: "U2", name: "Soil moisture sensor IC", qty: 1 },
  { ref: "Q1", name: "Pump driver MOSFET", qty: 1 },
  { ref: "J1", name: "USB-C connector", qty: 1 },
  { ref: "J2", name: "Pump terminal block", qty: 1 },
  { ref: "R1", name: "10 kΩ resistor", qty: 6 },
  { ref: "C1", name: "100 nF capacitor", qty: 8 },
  { ref: "D1", name: "Status LED", qty: 1 },
];

const smallBom = (mcu: string, extra: string): BomLine[] => [
  { ref: "U1", name: mcu, qty: 1 },
  { ref: "U2", name: extra, qty: 1 },
  { ref: "J1", name: "USB-C connector", qty: 1 },
  { ref: "R1", name: "10 kΩ resistor", qty: 4 },
  { ref: "C1", name: "100 nF capacitor", qty: 6 },
];

const ALL_OFF: Record<ServiceId, boolean> = { fabrication: false, sourcing: false, assembly: false, printing: false, stencil: false, testing: false };

/** A quote as the sample manufacturer would have sent it at `at`. */
function receivedQuote(id: string, r: QuoteRequest, mfrId: string, at: number, subs = sampleSubstitutesFor(r, id, false)): Quote {
  const m = manufacturerOf(mfrId)!;
  const prices = r.volumes.map((v) => quotePriceFor(m, r, v, subs));
  return {
    id,
    requestId: r.id,
    manufacturerId: mfrId,
    status: "received",
    receivedAt: at,
    validUntil: at + QUOTE_VALID_DAYS * DAY_MS,
    prices,
    leadDays: m.leadDays,
    included: (Object.keys(r.services) as ServiceId[]).filter((s) => r.services[s] && m.services.includes(s)),
    substitutes: subs,
    partsReviewed: subs.length === 0,
    revision: 0,
    events: [
      { at: r.sentAt, kind: "sent" },
      { at, kind: "received", note: `${usd(quoteTotalCents(prices[0]))} for ${prices[0].volume.toLocaleString("en-US")} pcs` },
    ],
  };
}
function sampleSubstitutesFor(r: QuoteRequest, quoteId: string, give: boolean) {
  return give ? sampleSubstitutes(r.parts.filter((p) => r.include[p.kind]), quoteId) : [];
}

type PlantedOrder = {
  n: number;
  rfq: number;
  name: string;
  image: string;
  mfrId: string;
  parts: DraftPart[];
  volume: number;
  paidAgoDays: number;
  /** Days from now for each of the 7 steps (negative = done). */
  steps: number[];
  methodId: string;
  buildTime?: BuildTimeId;
  coupon?: string;
  services?: Partial<Record<ServiceId, boolean>>;
  targetCents?: number;
  extra?: (o: Order, now: number) => Partial<Order>;
  /** A project's own draft (its parts, files, name and picture) instead of the sample's: the demo
   *  projects' manufacturing (lib/demo/demo-manufacturing.ts). */
  from?: Draft;
};

/** A paid sample order with the draft, request and accepted quote behind it, its steps planned
 *  days apart (`steps`, days from `now`) so nothing races on the first visit. */
export function plantOrder(p: PlantedOrder, shipTo: Address, now: number): { draft: Draft; request: QuoteRequest; quote: Quote; order: Order } {
  const draftId = p.from?.id ?? `s-mfd-order-${p.n}`;
  const include = p.from ? { ...p.from.include } : { pcb: p.parts.some((x) => x.kind === "pcb"), "3d": p.parts.some((x) => x.kind === "3d") };
  const services = { ...ALL_OFF, ...servicesOf(p.parts, include), ...p.services };
  const paidAt = now - p.paidAgoDays * DAY_MS;
  const sentAt = paidAt - 3 * DAY_MS;
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const fileList = p.from?.files ?? files(slug, p.parts.filter((x) => x.kind === "pcb").length, true);
  const request: QuoteRequest = {
    id: `RFQ-${p.rfq}`,
    draftId,
    sentAt,
    services,
    assemblyProcess: services.assembly ? "SMT" : null,
    sides: services.assembly ? "Single-side" : null,
    volumes: [p.volume],
    targetCents: p.targetCents ?? null,
    timeline: { from: sentAt + DAY_MS, to: sentAt + 30 * DAY_MS },
    requirement: "",
    manufacturerIds: [p.mfrId],
    parts: p.parts,
    include,
    files: fileList,
  };
  const quoteId = `QT-${p.rfq}-1`;
  const received = receivedQuote(quoteId, request, p.mfrId, sentAt + 4 * HOUR_MS);
  const orderId = `ORD-${p.n}`;
  const quote: Quote = { ...received, status: "accepted", orderId, events: [...received.events, { at: paidAt - 5 * MINUTE_MS, kind: "accepted", note: orderId }] };
  const method = SHIPPING_METHODS.find((m) => m.id === p.methodId) ?? SHIPPING_METHODS[0];
  const buildTime = p.buildTime ?? "standard";
  const coupon = p.coupon ? couponOf(p.coupon) : null;
  const summary = summaryOf({ price: quote.prices[0], services, buildTime, shipping: { name: method.name, cents: method.cents }, coupon });
  const couponLine = summary.lines.find((l) => l.label === "Coupon Applied");
  const stepAt = p.steps.map((d, i) => (i === 0 ? paidAt : now + d * DAY_MS));
  const base: Order = {
    id: orderId,
    quoteId,
    requestId: request.id,
    draftId,
    projectName: p.name,
    image: p.image,
    manufacturerId: p.mfrId,
    volume: p.volume,
    parts: p.parts,
    include,
    services,
    assemblyProcess: request.assemblyProcess,
    sides: request.sides,
    leadDays: quote.leadDays,
    buildTime,
    shipping: { methodId: method.id, name: method.name, days: method.days, cents: method.cents },
    shipTo,
    billTo: null,
    coupon: coupon && couponLine ? { code: coupon.code, cents: -couponLine.cents } : null,
    summary: summary.lines,
    totalCents: summary.totalCents,
    targetCents: request.targetCents,
    paid: { method: "crypto", at: paidAt, coin: "USDT", txHash: `0x${(p.n * 7919).toString(16).padStart(8, "0")}a41c9e2f0b7d3c58e1f6a2b9c04d7e3f5a8b1c6d2e9f40` },
    stepAt,
    copy: null,
    sample: true,
  };
  const carrier = method.carrier;
  const order: Order = {
    ...base,
    ...(stepAt[5] <= now ? { tracking: { carrier, number: trackingNumberOf(orderId, carrier) } } : null),
    ...p.extra?.(base, now),
  };
  const draft: Draft = p.from
    ? { ...p.from, createdAt: Math.min(p.from.createdAt, sentAt - DAY_MS), updatedAt: sentAt, quantity: p.volume, sample: true }
    : {
        id: draftId,
        projectId: null,
        projectName: p.name,
        image: p.image,
        createdAt: sentAt - DAY_MS,
        updatedAt: sentAt,
        quantity: p.volume,
        include,
        parts: p.parts,
        files: fileList,
        copy: null,
        sample: true,
      };
  return { draft, request, quote, order };
}

/** When Pearl River's sample quote came in, after RFQ-1042 was sent. */
const PEARL_QUOTED_AFTER = 3 * HOUR_MS;

/** The first sample record wrote these Targeted Prices as totals for 100 pcs; Targeted Price is
 *  per unit since round 2 (U16), so they read "$1,200.00 per unit". Request id → [old, per unit]. */
const OLD_TOTAL_TARGETS: Record<string, readonly [number, number]> = {
  "RFQ-1042": [120000, 1200],
  "RFQ-1041": [90000, 900],
  "RFQ-1038": [150000, 1500],
};

/** Pearl River's quote on RFQ-1042, if the first sample record still has it on its way. */
function pearlStillDue(data: ManufacturingData): { id: string; at: number } | null {
  const r = data.requests.find((x) => x.id === "RFQ-1042");
  const draft = r && data.drafts.find((d) => d.id === r.draftId);
  if (!r || !draft?.sample) return null;
  const pearl = data.quotes.find((q) => q.id === "QT-1042-2" && q.requestId === r.id && q.manufacturerId === "pearl-river");
  if (!pearl || pearl.status !== "pending" || pearl.plan?.answer !== "quote") return null;
  const at = r.sentAt + PEARL_QUOTED_AFTER;
  if (pearl.plan.at <= at) return null;
  if (data.quotes.some((q) => q.requestId === r.id && (q.orderId || q.status === "accepted"))) return null;
  return { id: pearl.id, at };
}

/** The sample RFQ-1042 brought down to its first quantity (see topUpSamples), else null. */
function oneQuantitySample(data: ManufacturingData): ManufacturingData | null {
  const r = data.requests.find((x) => x.id === "RFQ-1042");
  const draft = r && data.drafts.find((d) => d.id === r.draftId);
  if (!r || !draft?.sample || r.volumes.length < 2) return null;
  if (data.quotes.some((q) => q.requestId === r.id && (q.orderId || q.status === "accepted" || q.acceptedVolume !== undefined))) return null;
  const v = r.volumes[0];
  return {
    ...data,
    requests: data.requests.map((x) => (x.id === r.id ? { ...x, volumes: [v] } : x)),
    quotes: data.quotes.map((q) => {
      if (q.requestId !== r.id || q.prices.length < 2) return q;
      const kept = q.prices.filter((p) => p.volume === v);
      return { ...q, prices: kept.length ? kept : q.prices.slice(0, 1) };
    }),
  };
}

/**
 * Sample work changed after an account's record was planted, put right once (the record is
 * planted only once, so older records never got it):
 * - in the first sample record Pearl River's quote on RFQ-1042 was still on its way (due a day
 *   after planting), so there was one quote to compare (U15); its planned answer moves back to
 *   when the new sample has it and sim.ts lands it on this read — only on the untouched sample
 *   request (Pearl River still pending, nothing accepted on it);
 * - the sample Targeted Prices written as totals become per unit (OLD_TOTAL_TARGETS), on the
 *   sample requests and their sample orders, only while they still hold the old total;
 * - the sample RFQ-1042 asked 100 and 250 pcs as if the maker had added a quantity (owner
 *   2026-11-30: "where does this come from?"); it asks 100 only now, so its quotes keep only that
 *   price — only while nothing on it is accepted.
 * Pure; `changed` false when there is nothing to do.
 */
export function topUpSamples(data: ManufacturingData): { data: ManufacturingData; changed: boolean } {
  let changed = false;
  let next = data;
  const pearl = pearlStillDue(data);
  if (pearl) {
    next = { ...next, quotes: next.quotes.map((q) => (q.id === pearl.id ? { ...q, plan: { ...q.plan!, at: pearl.at } } : q)) };
    changed = true;
  }
  const one = oneQuantitySample(next);
  if (one) {
    next = one;
    changed = true;
  }
  const sampleDraft = new Set(next.drafts.filter((d) => d.sample).map((d) => d.id));
  const perUnit = (id: string, target: number | null): number | null => {
    const fix = OLD_TOTAL_TARGETS[id];
    return fix && target === fix[0] ? fix[1] : null;
  };
  if (next.requests.some((r) => sampleDraft.has(r.draftId) && perUnit(r.id, r.targetCents) !== null) || next.orders.some((o) => o.sample && perUnit(o.requestId, o.targetCents) !== null)) {
    next = {
      ...next,
      requests: next.requests.map((r) => (sampleDraft.has(r.draftId) && perUnit(r.id, r.targetCents) !== null ? { ...r, targetCents: perUnit(r.id, r.targetCents) } : r)),
      orders: next.orders.map((o) => (o.sample && perUnit(o.requestId, o.targetCents) !== null ? { ...o, targetCents: perUnit(o.requestId, o.targetCents) } : o)),
    };
    changed = true;
  }
  return changed ? { data: next, changed } : { data, changed: false };
}

/** Where a sample slot lives (owner 2026-11-30: Manufacturing's data must match My projects): a
 *  draft made from one of the account's own projects for the slot — "drone" (the Draft tab),
 *  "hub" (RFQ-1042, every quote state) or "order" n (a planted order) — or null to keep the
 *  sample's own made-up project (tests and a browser with no projects). */
export type SeedHome = (slot: "drone" | "hub" | "order", n?: number) => Draft | null;

/** The sample record, planted at `now`; `home` puts each slot on one of the account's projects. */
export function seedData(now: number, home?: SeedHome): ManufacturingData {
  // A slot on a project: the project's parts, files, name and picture, the slot's own id and story.
  const homed = (d: Draft, h: Draft | null | undefined): Draft =>
    h ? { ...d, projectId: h.projectId, productId: h.productId ?? null, projectName: h.projectName, image: h.image, include: { ...h.include }, parts: h.parts, files: h.files, ...(h.madeFrom ? { madeFrom: h.madeFrom } : null) } : d;
  const po = (p: PlantedOrder, to: Address, at: number) => {
    const h = home?.("order", p.n);
    return plantOrder(h ? { ...p, parts: h.parts, name: h.projectName, image: h.image ?? p.image, from: { ...h, id: `s-mfd-order-${p.n}` } } : p, to, at);
  };
  const addresses: Address[] = [
    { id: "s-adr-home", country: "United States", city: "Manchester", line: "4517 Washington Ave, Manchester, KY 39495", isDefault: true },
    { id: "s-adr-lab", country: "Bangladesh", city: "Dhaka", line: "House 12, Road 7, Dhanmondi, Dhaka 1205", isDefault: false },
  ];
  const shipTo = addresses[0];

  // ── Draft tab ──
  const droneName = "Complete Drone System";
  const droneImg = img("swarm-beacon-drone.png");
  const droneSample: Draft = {
    id: "s-mfd-drone",
    projectId: null,
    projectName: droneName,
    image: droneImg,
    createdAt: now - 2 * DAY_MS,
    updatedAt: now - 2 * DAY_MS,
    quantity: 5,
    include: { pcb: true, "3d": true },
    parts: [
      board("s-drone-sensor", droneName, "Sensor board PCB", img("air-quality-room-sensor.png"), 4, 92, 64, "ENIG", { assembly: true, bom: DRONE_BOM }),
      board("s-drone-power", droneName, "Power supply PCB", img("bench-power-supply-0-30v.png"), 4, 92, 64, "ENIG"),
      board("s-drone-control", droneName, "Control board PCB", img("65w-gan-charger-board.png"), 4, 92, 64, "ENIG"),
      shell("s-drone-shell", droneName, "Enclosure shell", droneImg, { l: 110, w: 80, h: 24 }, { technology: "FDM (Plastic)", material: "PETG" }),
      shell("s-drone-heatsink", droneName, "Heat sink", droneImg, { l: 60, w: 40, h: 18 }, { technology: "FDM (Plastic)", material: "PETG", productDesc: { category: "Irregular shape", item: "Plastic Knob", hs: "392690" } }),
      shell("s-drone-carrier", droneName, "Carrier shell", droneImg, { l: 110, w: 80, h: 24 }, { technology: "FDM (Plastic)", material: "PETG" }),
    ],
    files: [
      { name: "sensor-board-files.zip", size: 182_000, kind: "board" },
      { name: "power-supply-board-files.zip", size: 164_000, kind: "board" },
      { name: "control-board-files.zip", size: 171_000, kind: "board" },
      { name: "drone-parts-list.csv", size: 560, kind: "bom" },
      { name: "drone-placement.csv", size: 470, kind: "placement" },
      { name: "drone_flight_controller.ino", size: 6_800, kind: "firmware" },
    ],
    copy: null,
    sample: true,
  };
  const drone = homed(droneSample, home?.("drone"));

  // The name the purchase has in My projects › Purchased (the marketplace's p7), so the two match.
  const airName = "Air quality room sensor";
  const airImg = img("air-quality-room-sensor.png");
  const air: Draft = {
    id: "s-mfd-air",
    projectId: null,
    projectName: airName,
    image: airImg,
    createdAt: now - 6 * HOUR_MS,
    updatedAt: now - 6 * HOUR_MS,
    quantity: 5,
    include: { pcb: true, "3d": true },
    parts: [
      board("s-air-pcb", airName, `${airName} PCB`, airImg, 2, 60, 45, "HASL(with lead)", { assembly: true, bom: smallBom("ESP32-C3 module", "CO₂ and particle sensor") }),
      shell("s-air-shell", airName, `${airName} enclosure`, airImg, { l: 70, w: 50, h: 28 }),
    ],
    files: files("air-quality-room-sensor", 1, true),
    // The real copy's key (market/units.ts sampleCopyKeyOf): the default account holds Copy #7 of the
    // air quality sensor's Business use (demo-purchases.ts), 10 of its 50 units made.
    copy: { copyKey: sampleCopyKeyOf("p7", "physical", "Business use", 7), label: "Copy #7 of 50 · Business use", allowance: 40, href: "/projects/purchased/p7" },
    sample: true,
  };

  // ── Quotes tab: RFQ-1042 in every quote state ──
  const hubName = "Smart Plant Watering Hub";
  const hubImg = img("smart-plant-watering-hub.png");
  const hubHome = home?.("hub") ?? null;
  const hubParts = hubHome?.parts ?? [
    board("s-hub-pcb", hubName, `${hubName} PCB`, hubImg, 4, 80, 60, "ENIG", { assembly: true, bom: HUB_BOM }),
    shell("s-hub-shell", hubName, `${hubName} enclosure`, hubImg, { l: 120, w: 90, h: 45 }),
  ];
  const hubSent = now - 9 * DAY_MS;
  const hubSample: Draft = {
    id: "s-mfd-hub",
    projectId: null,
    projectName: hubName,
    image: hubImg,
    createdAt: hubSent - DAY_MS,
    updatedAt: hubSent,
    quantity: 100,
    include: { pcb: true, "3d": true },
    parts: hubParts,
    files: files("smart-plant-watering-hub", 1, true),
    copy: null,
    sample: true,
  };
  const hub = homed(hubSample, hubHome);
  const rfq1042: QuoteRequest = {
    id: "RFQ-1042",
    draftId: hub.id,
    sentAt: hubSent,
    services: { fabrication: true, sourcing: true, assembly: true, printing: true, stencil: false, testing: true },
    assemblyProcess: "SMT",
    sides: "Single-side",
    volumes: [100], // one quantity: a request prices more only when the maker asks (owner 2026-11-30)
    targetCents: 1200, // $12.00 per unit (Targeted Price is per unit, U16)
    timeline: { from: now + 3 * DAY_MS, to: now + 21 * DAY_MS },
    requirement: "Please keep the enclosure lid's snap-fit to ±0.1 mm and pack each unit in its own antistatic bag.",
    manufacturerIds: ["precision-circuit", "pearl-river", "mekong", "lone-star", "isar"],
    parts: hubParts,
    include: { ...hub.include },
    files: hub.files,
  };
  // 1. PrecisionCircuit: quoted, revised once (5 % lower), 2 substitute parts to review.
  const pcFirst = receivedQuote("QT-1042-1", rfq1042, "precision-circuit", hubSent + 2 * HOUR_MS, sampleSubstitutesFor(rfq1042, "QT-1042-1", true));
  const revisedAt = now - DAY_MS;
  const pcPrices = pcFirst.prices.map((p) => ({ ...p, counterCents: -wholeUnits(quoteTotalCents(p) * 0.05, p.volume) }));
  const pcEvents: QuoteEvent[] = [
    ...pcFirst.events,
    { at: revisedAt - 8 * HOUR_MS, kind: "revise_asked", note: "Could you bring the 100 pcs price closer to our $1,200 target?" },
    { at: revisedAt, kind: "revised", note: usd(quoteTotalCents(pcPrices[0])) },
  ];
  const qPc: Quote = { ...pcFirst, prices: pcPrices, revision: 1, receivedAt: revisedAt, validUntil: revisedAt + QUOTE_VALID_DAYS * DAY_MS, events: pcEvents };
  // 2. Pearl River: quoted too, so there are two quotes to compare (U15).
  const qPearl = receivedQuote("QT-1042-2", rfq1042, "pearl-river", hubSent + PEARL_QUOTED_AFTER);
  // 3. Mekong: declined, it makes up to 2 layers.
  const mekong = manufacturerOf("mekong")!;
  const mekongFails = fitOf(mekong, hubParts, rfq1042.include, rfq1042.services).fails;
  const qMekong: Quote = {
    id: "QT-1042-3",
    requestId: rfq1042.id,
    manufacturerId: mekong.id,
    status: "declined",
    prices: [],
    leadDays: mekong.leadDays,
    included: ["fabrication", "sourcing", "assembly", "printing"],
    substitutes: [],
    partsReviewed: true,
    declineReason: mekongFails.length
      ? { title: "Manufacturing capability mismatch", text: `We can't take this request as sent. ${mekongFails.join(". ")}.` }
      : { title: "Production line fully booked", text: "Our SMT line is booked until January, so we can't take this request in your timeline." },
    revision: 0,
    events: [
      { at: hubSent, kind: "sent" },
      { at: hubSent + 20 * MINUTE_MS, kind: "declined", note: mekongFails.length ? "Manufacturing capability mismatch" : "Production line fully booked" },
    ],
  };
  // 4. Lone Star: quoted, nobody answered within 7 days.
  // This manufacturer gave its quote a short 7-day validity, so the sample shows the Expired state
  // (new quotes stay valid QUOTE_VALID_DAYS, UX study round 2).
  const lsQuote = receivedQuote("QT-1042-4", rfq1042, "lone-star", hubSent + 4 * HOUR_MS);
  const lsReceived: Quote = { ...lsQuote, validUntil: hubSent + 4 * HOUR_MS + 7 * DAY_MS };
  const qLone: Quote = { ...lsReceived, status: "expired", events: [...lsReceived.events, { at: lsReceived.validUntil!, kind: "expired" }] };
  // 5. Isar: still working on it (it makes no assembly, so its quote will leave that out).
  const isar = manufacturerOf("isar")!;
  const qIsar: Quote = {
    id: "QT-1042-5",
    requestId: rfq1042.id,
    manufacturerId: isar.id,
    status: "pending",
    plan: { at: now + DAY_MS, answer: "quote" },
    prices: [],
    leadDays: isar.leadDays,
    included: (Object.keys(rfq1042.services) as ServiceId[]).filter((k) => rfq1042.services[k] && isar.services.includes(k)),
    substitutes: [],
    partsReviewed: true,
    revision: 0,
    events: [{ at: hubSent, kind: "sent" }],
  };

  // ── An accepted quote and its order (Accepted) ──
  const ganName = "65W GaN Charger Board";
  const ganImg = img("65w-gan-charger-board.png");
  const ganParts = [
    board("s-gan-pcb", ganName, `${ganName} PCB`, ganImg, 2, 70, 50, "LeadFree HASL", { assembly: true, bom: smallBom("GaN half-bridge driver", "USB-PD controller") }),
    shell("s-gan-shell", ganName, `${ganName} enclosure`, ganImg, { l: 75, w: 55, h: 30 }, { technology: "MJF (Nylon)", material: "PA12 Nylon (Grey)", color: "Black" }),
  ];
  const gan = po(
    {
      n: 102393,
      rfq: 1041,
      name: ganName,
      image: ganImg,
      mfrId: "precision-circuit",
      parts: ganParts,
      volume: 100,
      paidAgoDays: 2 / 24,
      steps: [0, 1, 2, 3, 4, 5, 8],
      methodId: "dhl-standard",
      targetCents: 900,
    },
    shipTo,
    now,
  );
  const deccan = manufacturerOf("deccan")!;
  const ganOther = receivedQuote("QT-1041-2", gan.request, deccan.id, gan.request.sentAt + 6 * HOUR_MS);
  const qGanOther: Quote = { ...ganOther, status: "not_chosen", events: [...ganOther.events, { at: gan.order.paid.at, kind: "not_chosen" }] };
  gan.request.manufacturerIds = ["precision-circuit", deccan.id];

  // ── Orders in every other status ──
  const glove = img("gesture-control-glove.png");
  const planted = [
    po(
      {
        n: 102392,
        rfq: 1040,
        name: "Bench Power Supply 0–30V",
        image: img("bench-power-supply-0-30v.png"),
        mfrId: "pearl-river",
        parts: [board("s-bps-pcb", "Bench Power Supply 0–30V", "Bench Power Supply PCB", img("bench-power-supply-0-30v.png"), 4, 100, 80, "ENIG", { assembly: true, bom: smallBom("Buck-boost controller", "Current-sense amplifier") })],
        volume: 50,
        paidAgoDays: 4,
        steps: [0, -3, -1, 1, 2, 3, 6],
        methodId: "fedex-express",
        buildTime: "rush",
        // UX study U28: Pearl River asked its question two hours ago; production waits for it.
        extra: (_o, now) => ({ question: { at: now - 2 * HOUR_MS, text: ORDER_QUESTION } }),
      },
      shipTo,
      now,
    ),
    po(
      {
        n: 102391,
        rfq: 1039,
        name: "Gesture Control Glove",
        image: glove,
        mfrId: "lone-star",
        parts: [
          board("s-glove-pcb", "Gesture Control Glove", "Gesture Control Glove PCB", glove, 2, 45, 35, "ENIG", { assembly: true, bom: smallBom("nRF52840 module", "6-axis IMU") }),
          shell("s-glove-shell", "Gesture Control Glove", "Gesture Control Glove enclosure", glove, { l: 50, w: 40, h: 14 }, { color: "Black", material: "Black Resin" }),
        ],
        volume: 20,
        paidAgoDays: 8,
        steps: [0, -7, -6, -5, -4, -1, 3],
        methodId: "fedex-express",
      },
      shipTo,
      now,
    ),
    po(
      {
        n: 102390,
        rfq: 1038,
        name: "Heart Rate Fitness Band",
        image: img("heart-rate-fitness-band.png"),
        mfrId: "precision-circuit",
        parts: [
          board("s-band-pcb", "Heart Rate Fitness Band", "Heart Rate Fitness Band PCB", img("heart-rate-fitness-band.png"), 4, 38, 22, "ENIG", { assembly: true, stencil: true, bom: smallBom("BLE SoC", "Optical heart-rate sensor") }),
          shell("s-band-shell", "Heart Rate Fitness Band", "Heart Rate Fitness Band enclosure", img("heart-rate-fitness-band.png"), { l: 42, w: 26, h: 12 }, { technology: "SLS (Nylon)", material: "PA12 Nylon (Black)", color: "Black" }),
        ],
        volume: 100,
        paidAgoDays: 12,
        steps: [0, -11, -10, -8, -6, -4, -2],
        methodId: "dhl-standard",
        coupon: "IDEEZA10",
        targetCents: 1500,
      },
      shipTo,
      now,
    ),
    po(
      {
        n: 102389,
        rfq: 1037,
        name: "USB-C Power Meter",
        image: img("usb-c-power-meter.png"),
        mfrId: "deccan",
        parts: [board("s-meter-pcb", "USB-C Power Meter", "USB-C Power Meter PCB", img("usb-c-power-meter.png"), 2, 40, 25, "LeadFree HASL", { assembly: true, bom: smallBom("Power-monitor IC", "OLED driver") })],
        volume: 200,
        paidAgoDays: 15,
        steps: [0, -14, -12, -10, -9, -7, -4],
        methodId: "economy",
        extra: (o, now) => ({
          refund: { reason: "Defective units", cents: Math.round(o.totalCents * 0.3), text: "About a third of the meters show no reading on the display.", at: now - DAY_MS, answerAt: now + 2 * DAY_MS },
        }),
      },
      shipTo,
      now,
    ),
    po(
      {
        n: 102388,
        rfq: 1036,
        name: "Solar MPPT Controller",
        image: img("solar-mppt-controller.png"),
        mfrId: "penang",
        parts: [board("s-mppt-pcb", "Solar MPPT Controller", "Solar MPPT Controller PCB", img("solar-mppt-controller.png"), 4, 90, 70, "ENIG", { assembly: true, bom: smallBom("MPPT charge controller", "Gate driver") })],
        volume: 60,
        paidAgoDays: 20,
        steps: [0, -19, -17, -15, -13, -11, -9],
        methodId: "dhl-standard",
        services: { testing: false },
        extra: (o, now) => {
          const at = now - 7 * DAY_MS;
          const cents = Math.round(o.totalCents * 0.8);
          const m = manufacturerOf(o.manufacturerId) ?? null;
          const reason = "Doesn't match the specification";
          const claim = "The boards came with HASL, not the ENIG finish we accepted.";
          // Owner 2026-11-30 (dispute.ts): the claim and IDEEZA's note to both, the manufacturer
          // disagreed, and IDEEZA has asked the maker — your turn, round 1.
          const opened = {
            caseId: "CASE-567648",
            openedAt: at,
            reason,
            cents,
            ...openingOf({ idPrefix: "s-dm", claimAt: at - 10_000, openedAt: at, reason, cents, claim, claimFiles: [], m }),
          };
          return {
            refund: { reason, cents, text: claim, at: at - 10_000, answerAt: at, outcome: "refused" },
            // The manufacturer's side comes with its own evidence: a photo from its inspection and the QC report.
            dispute: respondentTurn(o, opened, m, at + 2 * HOUR_MS, [
              { name: "final-inspection.jpg", size: 412_000, type: "image/jpeg", url: img("solar-mppt-controller.png") },
              { name: "qc-report.csv", size: 3_400, type: "text/csv" },
            ]),
          };
        },
      },
      shipTo,
      now,
    ),
    po(
      {
        n: 102384,
        rfq: 1035,
        name: "Pocket Synth Sequencer",
        image: img("pocket-synth-sequencer.png"),
        mfrId: "formosa",
        parts: [board("s-synth-pcb", "Pocket Synth Sequencer", "Pocket Synth Sequencer PCB", img("pocket-synth-sequencer.png"), 4, 110, 70, "ENIG", { assembly: true, bom: smallBom("Audio DSP", "Codec") })],
        volume: 30,
        paidAgoDays: 3 / 24,
        steps: [0, 1, 2, 3, 4, 5, 8],
        methodId: "fedex-express",
        extra: (_o, now) => ({ cancel: { reason: "Wrong file", text: "I sent the old revision of the board. I'll send the new one in a fresh request.", at: now - HOUR_MS, answerAt: now + DAY_MS } }),
      },
      shipTo,
      now,
    ),
    // History.
    po(
      {
        n: 102387,
        rfq: 1034,
        name: "LoRa Weather Station",
        image: img("lora-weather-station.png"),
        mfrId: "isar",
        parts: [
          board("s-lora-pcb", "LoRa Weather Station", "LoRa Weather Station PCB", img("lora-weather-station.png"), 2, 65, 50, "ENIG"),
          shell("s-lora-shell", "LoRa Weather Station", "LoRa Weather Station enclosure", img("lora-weather-station.png"), { l: 90, w: 70, h: 40 }, { technology: "MJF (Nylon)", material: "PA12 Nylon (Grey)" }),
        ],
        volume: 25,
        paidAgoDays: 40,
        steps: [0, -38, -36, -34, -32, -29, -25],
        methodId: "dhl-standard",
        extra: (_o, now) => ({
          confirmedAt: now - 24 * DAY_MS,
          review: { stars: 5, text: "Clean boards, careful packing, and they flagged a silkscreen overlap before making anything.", anonymous: false, at: now - 24 * DAY_MS },
        }),
      },
      shipTo,
      now,
    ),
    po(
      {
        n: 102386,
        rfq: 1033,
        name: "Door Window Contact Sensor",
        image: img("door-window-contact-sensor.png"),
        mfrId: "pearl-river",
        parts: [board("s-door-pcb", "Door Window Contact Sensor", "Door Window Contact Sensor PCB", img("door-window-contact-sensor.png"), 2, 30, 20, "HASL(with lead)", { assembly: true, bom: smallBom("Zigbee SoC", "Reed switch") })],
        volume: 300,
        paidAgoDays: 35,
        steps: [0, -33, -31, -29, -27, -25, -22],
        methodId: "economy",
        extra: (o, now) => ({
          refund: { reason: "Damaged in shipping", cents: Math.round(o.totalCents * 0.25), text: "One carton arrived crushed; 70 boards are cracked.", at: now - 21 * DAY_MS, answerAt: now - 21 * DAY_MS + 10_000, outcome: "refunded" },
        }),
      },
      shipTo,
      now,
    ),
    po(
      {
        n: 102385,
        rfq: 1032,
        name: "E-ink Smartwatch",
        image: img("e-ink-smartwatch.png"),
        mfrId: "precision-circuit",
        parts: [board("s-watch-pcb", "E-ink Smartwatch", "E-ink Smartwatch PCB", img("e-ink-smartwatch.png"), 4, 36, 36, "ENIG", { assembly: true, bom: smallBom("BLE SoC", "E-ink display driver") })],
        volume: 40,
        paidAgoDays: 30,
        steps: [0, -29, -28, -27, -26, -25, -22],
        methodId: "fedex-express",
        extra: (_o, now) => ({ cancel: { reason: "Wrong Requirement", text: "We need the 1.2 mm board, not 1.6 mm.", at: now - 30 * DAY_MS + HOUR_MS, answerAt: now - 30 * DAY_MS + HOUR_MS + 6_000, agreed: true } }),
      },
      shipTo,
      now,
    ),
  ];

  const all = [gan, ...planted];
  return {
    version: 1,
    seeded: now,
    drafts: [drone, air, hub, ...all.map((x) => x.draft)],
    requests: [rfq1042, ...all.map((x) => x.request)],
    quotes: [qPc, qPearl, qMekong, qLone, qIsar, ...all.map((x) => x.quote), qGanOther],
    orders: all.map((x) => x.order),
    addresses,
  };
}

/** Sample ids to walk the screens with (docs and tests). */
export const SAMPLE_IDS = {
  drafts: { drone: "s-mfd-drone", copy: "s-mfd-air" },
  quotesDraft: "s-mfd-hub",
  quotes: { received: "QT-1042-1", receivedToo: "QT-1042-2", declined: "QT-1042-3", expired: "QT-1042-4", pending: "QT-1042-5", accepted: "QT-1041-1", notChosen: "QT-1041-2" },
  orders: {
    accepted: "ORD-102393",
    inProgress: "ORD-102392",
    shipped: "ORD-102391",
    delivered: "ORD-102390",
    refundRequested: "ORD-102389",
    disputed: "ORD-102388",
    cancelRequested: "ORD-102384",
    completed: "ORD-102387",
    refunded: "ORD-102386",
    cancelled: "ORD-102385",
  },
} as const;
