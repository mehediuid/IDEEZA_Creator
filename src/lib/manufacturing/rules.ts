// Every Send to Manufacture change and every derived fact, pure: each change takes the record and
// returns the next one (or a refusal whose reason the UI shows as it is), so the screens never
// hand-edit the record and node:test covers it all. The sample manufacturers' answers are planned
// here as timestamps and land in sim.ts.
//
// Relative imports only.

import { isClosed, stageOf, yourLawyerAnswer, yourTurn } from "./dispute";
import {
  ADVANCED_OPTIONS,
  ASSEMBLY_SIDES,
  BASE_MATERIALS,
  CANCEL_REASONS,
  DELIVERY_FORMATS,
  DISPUTE_FILES_MAX,
  DISPUTE_FILE_TYPES,
  EDGE_PLATING,
  FIDUCIALS,
  LAYERS,
  MARK_ON_PCB,
  MATERIAL_TYPES,
  MIN_VIA,
  OUTER_COPPER,
  OUTLINE_TOLERANCE,
  PACKAGE_BOX,
  PCB_COLORS,
  PRINT_COLORS,
  PRODUCTION_STEPS,
  PRODUCT_TYPES,
  AUTO_RELEASE_DAYS,
  REFUND_REASONS,
  SERVICE_IDS,
  STENCIL_PROCESS,
  STENCIL_SIDES,
  STENCIL_SIZES,
  STENCIL_THICKNESS,
  SURFACE_FINISHES,
  TECHNOLOGIES,
  THICKNESSES,
  UL_MARKING,
  VIA_COVERING,
  VIA_PLATING,
  canPick,
  couponOf,
  defaultAssembly,
  defaultStencil,
  materialsOf,
  shippingMethodOf,
  type BuildTimeId,
} from "./catalog";
import { answerOf, fitOf } from "./fit";
import { newId, nextOrderId, nextRequestId, quoteIdOf } from "./ids";
import { manufacturerOf, manufacturerPersonId, type Manufacturer } from "./manufacturers";
import { DAY_MS, pcs, usd } from "./money";
import { coinAmountOf, draftEstimateCents, quoteTotalCents, summaryOf, type Summary } from "./price";
import { orderHref, pcbSpecHref, printSpecHref, quotesHref, type HubTab } from "./routes";
import { disputeHref } from "./routes";
import { shortDate } from "./checkout";
import { confirmByOf, orderArrivesByOf, releaseAtOf, releasedAtOf } from "./orders-view";
import type {
  Address,
  Draft,
  DraftPart,
  FileRef,
  ManufacturingData,
  Order,
  OrderStatus,
  PartKind,
  PayMethod,
  PcbSpec,
  PrintSpec,
  Quote,
  QuoteEvent,
  QuoteEventKind,
  QuoteRequest,
  QuoteStatus,
  ServiceId,
  Substitute,
} from "./types";

export type Change = { ok: true; data: ManufacturingData; id?: string } | { ok: false; reason: string };
export type Refusal = { ok: false; reason: string };

const refuse = (reason: string): Refusal => ({ ok: false, reason });
const done = (data: ManufacturingData, id?: string): Change => (id === undefined ? { ok: true, data } : { ok: true, data, id });

/** Seconds a sample manufacturer takes to act in the prototype (X21, sim.ts). */
export const SIM = {
  /** The n-th recipient answers 5 × n seconds after sending (5, 10, 15, 20 …). */
  answerStep: 5,
  /** A revised quote after Request Revise. */
  revise: 8,
  /** Each production step after the previous. */
  step: 30,
  /** A cancel request is agreed. */
  cancel: 6,
  /** A refund request is answered. */
  refund: 10,
} as const;

/** Most a draft may ask for at once. */
export const QUANTITY_MAX = 100_000;

export const EMPTY_DATA: ManufacturingData = { version: 1, seeded: 0, drafts: [], requests: [], quotes: [], orders: [], addresses: [] };

// ─────────────────────────────── finding things ───────────────────────────────

export const draftOf = (data: ManufacturingData, id: string): Draft | null => data.drafts.find((d) => d.id === id) ?? null;
export const requestOf = (data: ManufacturingData, id: string): QuoteRequest | null => data.requests.find((r) => r.id === id) ?? null;
export const quoteOf = (data: ManufacturingData, id: string): Quote | null => data.quotes.find((q) => q.id === id) ?? null;
export const orderOf = (data: ManufacturingData, id: string): Order | null => data.orders.find((o) => o.id === id) ?? null;
export const addressOf = (data: ManufacturingData, id: string): Address | null => data.addresses.find((a) => a.id === id) ?? null;

export const requestsOfDraft = (data: ManufacturingData, draftId: string): QuoteRequest[] =>
  data.requests.filter((r) => r.draftId === draftId).sort((a, b) => b.sentAt - a.sentAt);
/** A draft that has gone to manufacturers (it then shows on the Quotes tab, not Draft). */
export const isSent = (data: ManufacturingData, draftId: string): boolean => data.requests.some((r) => r.draftId === draftId);
export const ordersOfDraft = (data: ManufacturingData, draftId: string): Order[] => data.orders.filter((o) => o.draftId === draftId);

const mfr = (id: string): Manufacturer | null => manufacturerOf(id);
const mfrName = (id: string): string => mfr(id)?.name ?? "The manufacturer";

function withDraft(data: ManufacturingData, draftId: string, fn: (d: Draft) => Draft | Refusal, now: number): Change {
  const d = draftOf(data, draftId);
  if (!d) return refuse("This draft isn't here any more.");
  const next = fn(d);
  if ("ok" in next) return next;
  return done({ ...data, drafts: data.drafts.map((x) => (x.id === draftId ? { ...next, updatedAt: now } : x)) });
}

function withQuote(data: ManufacturingData, quoteId: string, fn: (q: Quote) => Quote | Refusal): Change {
  const q = quoteOf(data, quoteId);
  if (!q) return refuse("This quote isn't here any more.");
  const next = fn(q);
  if ("ok" in next) return next;
  return done({ ...data, quotes: data.quotes.map((x) => (x.id === quoteId ? next : x)) });
}

function withOrder(data: ManufacturingData, orderId: string, fn: (o: Order) => Order | Refusal): Change {
  const o = orderOf(data, orderId);
  if (!o) return refuse("This order isn't here any more.");
  const next = fn(o);
  if ("ok" in next) return next;
  return done({ ...data, orders: data.orders.map((x) => (x.id === orderId ? next : x)) });
}

const event = (q: Quote, at: number, kind: QuoteEventKind, note?: string): QuoteEvent[] => [...q.events, note ? { at, kind, note } : { at, kind }];

// ─────────────────────────────── drafts (A03–A15, B01–B33) ───────────────────────────────

/** Two drafts come from the same place: the same bought copy, or the same project with the same
 *  scope (the whole project, or one product of a project with several, X-U42). A draft with no
 *  project (planted sample work) is never the same as another one: comparing null with null made
 *  every sample order's Re-Order refuse (UX study U45). */
const sameSource = (a: Draft, b: Draft) => {
  const ak = a.copy?.copyKey ?? null;
  const bk = b.copy?.copyKey ?? null;
  if (ak !== null || bk !== null) return ak === bk;
  return a.projectId !== null && a.projectId === b.projectId && (a.productId ?? null) === (b.productId ?? null);
};

/** Adds a draft made by from-project.ts. One unsent draft per project or copy: a second "Send to
 *  manufacturing" opens the one already waiting (its id comes back). */
export function createDraft(data: ManufacturingData, draft: Draft, now: number): Change {
  const waiting = data.drafts.find((d) => sameSource(d, draft) && !isSent(data, d.id));
  if (waiting) return done(data, waiting.id);
  return done({ ...data, drafts: [{ ...draft, createdAt: now, updatedAt: now }, ...data.drafts] }, draft.id);
}

/** Remove from Draft (A04, A05). Keep the draft the UI read first: restoreDraft puts it back (Undo). */
export function removeDraft(data: ManufacturingData, draftId: string): Change {
  const d = draftOf(data, draftId);
  if (!d) return refuse("This draft isn't here any more.");
  if (isSent(data, draftId)) return refuse("This draft has gone to manufacturers. Delete it from the Quotes tab instead.");
  return done({ ...data, drafts: data.drafts.filter((x) => x.id !== draftId) }, draftId);
}

/** Undo of Remove from Draft. */
export function restoreDraft(data: ManufacturingData, draft: Draft, index = 0): Change {
  if (draftOf(data, draft.id)) return done(data, draft.id);
  const drafts = [...data.drafts];
  drafts.splice(Math.max(0, Math.min(index, drafts.length)), 0, draft);
  return done({ ...data, drafts }, draft.id);
}

/** Delete on a Quotes row (A08, A09): its open requests are withdrawn and the project leaves
 *  Manufacturing with its requests and quotes. A project with an order stays. */
export function deleteFromQuotes(data: ManufacturingData, draftId: string): Change {
  const d = draftOf(data, draftId);
  if (!d) return refuse("This project isn't here any more.");
  if (ordersOfDraft(data, draftId).length) return refuse("This project has an order, so it can't be deleted.");
  const requestIds = new Set(data.requests.filter((r) => r.draftId === draftId).map((r) => r.id));
  return done(
    {
      ...data,
      drafts: data.drafts.filter((x) => x.id !== draftId),
      requests: data.requests.filter((r) => !requestIds.has(r.id)),
      quotes: data.quotes.filter((q) => !requestIds.has(q.requestId)),
    },
    draftId,
  );
}

/** A group's checkbox (B02). */
export function setInclude(data: ManufacturingData, draftId: string, kind: PartKind, on: boolean, now: number): Change {
  return withDraft(
    data,
    draftId,
    (d) => {
      if (!d.parts.some((p) => p.kind === kind)) return refuse(kind === "pcb" ? "This draft has no boards." : "This draft has no 3D parts.");
      return { ...d, include: { ...d.include, [kind]: on } };
    },
    now,
  );
}

/** Why a quantity can't be used for a draft, or null (D8, A14). */
export function quantityProblem(draft: Pick<Draft, "copy">, qty: number): string | null {
  if (!Number.isInteger(qty) || qty < 1) return "Enter a whole number of 1 or more.";
  if (qty > QUANTITY_MAX) return `Up to ${QUANTITY_MAX.toLocaleString("en-US")} at a time.`;
  if (draft.copy && qty > draft.copy.allowance) {
    const n = draft.copy.allowance;
    return `This copy can make ${n} more ${n === 1 ? "unit" : "units"} (${draft.copy.label}).`;
  }
  return null;
}

/** PCB Qty, Qty and Volume are this one number (D8). */
export function setQuantity(data: ManufacturingData, draftId: string, qty: number, now: number): Change {
  return withDraft(
    data,
    draftId,
    (d) => {
      const problem = quantityProblem(d, qty);
      return problem ? refuse(problem) : { ...d, quantity: qty };
    },
    now,
  );
}

const withPart = (d: Draft, partId: string, fn: (p: DraftPart) => DraftPart | Refusal): Draft | Refusal => {
  const p = d.parts.find((x) => x.id === partId);
  if (!p) return refuse("This part isn't in the draft any more.");
  const next = fn(p);
  if ("ok" in next) return next;
  return { ...d, parts: d.parts.map((x) => (x.id === partId ? next : x)) };
};

/** The row's Assembly switch = the form's PCB Assembly switch (B07). */
export function setAssembly(data: ManufacturingData, draftId: string, partId: string, on: boolean, now: number): Change {
  return withDraft(
    data,
    draftId,
    (d) =>
      withPart(d, partId, (p) => {
        if (p.kind !== "pcb" || !p.pcb) return refuse("Only a board can be assembled.");
        if (!!p.pcb.assembly === on) return p;
        return { ...p, pcb: { ...p.pcb, assembly: on ? defaultAssembly() : null } };
      }),
    now,
  );
}

const pickOk = (choices: Parameters<typeof canPick>[0], value: string, label: string): string | null =>
  canPick(choices, value) ? null : choices.some((c) => c.value === value) ? `${label}: ${value} isn't offered.` : `Pick a ${label}.`;

/** Why a board's spec can't be saved, or null (B12–B31). */
export function pcbSpecProblem(spec: PcbSpec): string | null {
  const checks: (string | null)[] = [
    pickOk(BASE_MATERIALS, spec.baseMaterial, "Base Material"),
    LAYERS.includes(spec.layers) ? null : "Pick a number of layers.",
    spec.widthMm > 0 && spec.heightMm > 0 ? null : "Enter the board's width and height.",
    spec.widthMm <= 500 && spec.heightMm <= 500 ? null : "Boards up to 500 × 500 mm.",
    pickOk(PRODUCT_TYPES, spec.productType, "Product type"),
    spec.differentDesign >= 1 && spec.differentDesign <= 4 ? null : "Pick a Different Design.",
    pickOk(DELIVERY_FORMATS, spec.deliveryFormat, "Delivery Format"),
    pickOk(THICKNESSES, spec.thickness, "PCB Thickness"),
    pickOk(PCB_COLORS, spec.color, "PCB Color"),
    pickOk(MATERIAL_TYPES, spec.materialType, "Material Type"),
    pickOk(SURFACE_FINISHES, spec.surfaceFinish, "Surface Finish"),
    pickOk(OUTER_COPPER, spec.outerCopper, "Outer Copper Weight"),
    pickOk(VIA_COVERING, spec.viaCovering, "Via Covering"),
    pickOk(VIA_PLATING, spec.viaPlating, "Via Plating Method"),
    pickOk(MIN_VIA, spec.minVia, "Min via hole size"),
    pickOk(OUTLINE_TOLERANCE, spec.outlineTolerance, "Board Outline Tolerance"),
    pickOk(MARK_ON_PCB, spec.markOnPcb, "Mark on PCB"),
    spec.edgePlating && !canPick(EDGE_PLATING, "Yes") ? "Edge Plating isn't offered." : null,
    pickOk(UL_MARKING, spec.ulMarking, "UL Marking"),
  ];
  const a = spec.assembly;
  if (a) {
    checks.push(pickOk(ASSEMBLY_SIDES, a.side, "Assembly Side"));
    for (const o of ADVANCED_OPTIONS) if (a.advanced[o.label] !== undefined && !o.options.includes(a.advanced[o.label])) checks.push(`Pick a ${o.label}.`);
  }
  const s = spec.stencil;
  if (s) {
    checks.push(pickOk(STENCIL_SIDES, s.side, "Stencil Side"));
    if (s.size.kind === "standard") checks.push(STENCIL_SIZES.some((x) => x.id === (s.size as { id: string }).id) ? null : "Pick a stencil size.");
    else checks.push(s.size.widthMm > 0 && s.size.heightMm > 0 ? null : "Enter the custom stencil size.");
    checks.push(Number.isInteger(s.qty) && s.qty >= 1 ? null : "Stencil Qty is 1 or more.");
    if (s.thickness.by === "customer") checks.push(STENCIL_THICKNESS.includes(s.thickness.value) ? null : "Pick a stencil thickness.");
    checks.push(pickOk(STENCIL_PROCESS, s.processType, "Stencil Process Type"));
    checks.push(pickOk(FIDUCIALS, s.fiducials, "Fiducials"));
    checks.push(s.engrave !== null && !s.engrave.trim() ? "Type the text to engrave." : null);
    checks.push(pickOk(PACKAGE_BOX, s.packageBox, "Package Box"));
  }
  return checks.find((c) => c !== null) ?? null;
}

/** Why a 3D part's spec can't be saved, or null (C03–C10). Other needs its words (C09). */
export function printSpecProblem(spec: PrintSpec): string | null {
  if (!canPick(TECHNOLOGIES, spec.technology)) return "Pick a 3D Technology.";
  if (!materialsOf(spec.technology).includes(spec.material)) return `Pick a material ${spec.technology} prints.`;
  if (!canPick(PRINT_COLORS, spec.color)) return "Pick a Color.";
  if (!spec.productDesc) return "Pick a Product Desc.";
  if ("other" in spec.productDesc && !spec.productDesc.other.trim()) return "Describe the Product Desc.";
  return null;
}

/** Save change on PCB Details (B08, B09), with PCB Qty (the draft's one quantity, D8). */
export function savePcbSpec(data: ManufacturingData, draftId: string, partId: string, spec: PcbSpec, quantity: number | null, now: number): Change {
  const problem = pcbSpecProblem(spec);
  if (problem) return refuse(problem);
  return withDraft(
    data,
    draftId,
    (d) => {
      const qp = quantity === null ? null : quantityProblem(d, quantity);
      if (qp) return refuse(qp);
      const next = withPart(d, partId, (p) => {
        if (p.kind !== "pcb") return refuse("This part isn't a board.");
        // A bought copy is the creator's design: its layers and size can't change (U4, owner-approved).
        const was = p.pcb ?? null;
        if (d.copy && was && (spec.layers !== was.layers || spec.widthMm !== was.widthMm || spec.heightMm !== was.heightMm))
          return refuse("Layers and size are set by the creator's design.");
        return { ...p, pcb: spec };
      });
      return "ok" in next ? next : { ...next, quantity: quantity ?? d.quantity };
    },
    now,
  );
}

/** Save change on 3D Details (C01), with Qty. */
export function savePrintSpec(data: ManufacturingData, draftId: string, partId: string, spec: PrintSpec, quantity: number | null, now: number): Change {
  const problem = printSpecProblem(spec);
  if (problem) return refuse(problem);
  return withDraft(
    data,
    draftId,
    (d) => {
      const qp = quantity === null ? null : quantityProblem(d, quantity);
      if (qp) return refuse(qp);
      const next = withPart(d, partId, (p) => (p.kind === "3d" ? { ...p, print: spec } : refuse("This part isn't a 3D part.")));
      return "ok" in next ? next : { ...next, quantity: quantity ?? d.quantity };
    },
    now,
  );
}

/** The first included part whose spec has a problem, with the problem. */
export function specGapOf(draft: Draft): { part: DraftPart; problem: string } | null {
  for (const p of draft.parts) {
    if (!draft.include[p.kind]) continue;
    const problem = p.kind === "pcb" ? (p.pcb ? pcbSpecProblem(p.pcb) : "Its specification is missing.") : p.print ? printSpecProblem(p.print) : "Its specification is missing.";
    if (problem) return { part: p, problem };
  }
  return null;
}

export type ReadyLine = { id: "files" | "spec" | "recipients"; label: string; ok: boolean; href?: string };

/** READY TO SEND (D18), live: files attached, spec complete (links to the part if not),
 *  recipients selected. Send quote request is on only when all three are ok. */
export function readyToSendOf(draft: Draft, ids: readonly string[]): ReadyLine[] {
  const files = draft.files.length;
  const included = draft.parts.filter((p) => draft.include[p.kind]);
  const gap = specGapOf(draft);
  const spec: ReadyLine = !included.length
    ? { id: "spec", label: "Nothing ticked to manufacture", ok: false, href: undefined }
    : gap
      ? { id: "spec", label: `${gap.part.name}: ${gap.problem}`, ok: false, href: gap.part.kind === "pcb" ? pcbSpecHref(draft.id, gap.part.id) : printSpecHref(draft.id, gap.part.id) }
      : { id: "spec", label: included.some((p) => p.kind === "pcb") ? "Board spec complete" : "Spec complete", ok: true };
  return [
    { id: "files", label: files ? `${files} ${files === 1 ? "file" : "files"} attached` : "No files attached", ok: files > 0 },
    spec,
    { id: "recipients", label: ids.length ? `${ids.length} ${ids.length === 1 ? "recipient" : "recipients"} selected` : "No recipients selected", ok: ids.length > 0 },
  ];
}

/** Update from project (UX study U34): a waiting draft takes the project's build as it is now —
 *  `fresh` is the draft from-project.ts makes from it. Each part that is still there keeps the
 *  specification the maker saved; a board's layers and size follow the new build unless they
 *  were changed by hand. A new kind of part comes in ticked. The quantity and the copy stay. */
export function updateDraftFromProject(data: ManufacturingData, draftId: string, fresh: Draft, now: number): Change {
  const d = draftOf(data, draftId);
  if (!d) return refuse("This draft isn't here any more.");
  if (isSent(data, draftId)) return refuse("This draft has gone to manufacturers, so it can't change any more.");
  if (!fresh.parts.length) return refuse("The project has nothing built to manufacture now.");
  const old = new Map(d.parts.map((p) => [p.id, p]));
  const parts = fresh.parts.map((p): DraftPart => {
    const was = old.get(p.id);
    if (!was || was.kind !== p.kind) return p;
    if (p.kind === "3d") return was.print ? { ...p, print: was.print } : p;
    if (!was.pcb || !p.pcb) return p;
    const before = was.detected;
    const follows = (saved: number, detected: number | undefined, next: number) => (detected !== undefined && saved === detected ? next : saved);
    return {
      ...p,
      pcb: {
        ...was.pcb,
        layers: follows(was.pcb.layers, before?.layers, p.pcb.layers),
        widthMm: follows(was.pcb.widthMm, before?.widthMm, p.pcb.widthMm),
        heightMm: follows(was.pcb.heightMm, before?.heightMm, p.pcb.heightMm),
      },
    };
  });
  const had = (k: PartKind) => d.parts.some((p) => p.kind === k);
  const has = (k: PartKind) => parts.some((p) => p.kind === k);
  const include: Record<PartKind, boolean> = { pcb: has("pcb") && (had("pcb") ? d.include.pcb : true), "3d": has("3d") && (had("3d") ? d.include["3d"] : true) };
  const next: Draft = { ...d, projectName: fresh.projectName, image: d.image ?? fresh.image, parts, files: fresh.files, include, madeFrom: fresh.madeFrom, updatedAt: now };
  return done({ ...data, drafts: data.drafts.map((x) => (x.id === draftId ? next : x)) }, draftId);
}

// ─────────────────────────────── the request (D11–D20) ───────────────────────────────

export type RequestInput = {
  draftId: string;
  services: Record<ServiceId, boolean>;
  assemblyProcess: QuoteRequest["assemblyProcess"];
  sides: QuoteRequest["sides"];
  /** The draft's quantity first, then any Add Volume quantities. */
  volumes: number[];
  targetCents: number | null;
  timeline: { from: number; to: number };
  requirement: string;
  manufacturerIds: string[];
};

/** Why Send quote request is off, or null. */
export function requestProblem(data: ManufacturingData, input: RequestInput, now: number): string | null {
  const d = draftOf(data, input.draftId);
  if (!d) return "This draft isn't here any more.";
  const lines = readyToSendOf(d, input.manufacturerIds);
  const missing = lines.find((l) => !l.ok);
  if (missing) return missing.id === "recipients" ? "Pick at least one manufacturer." : missing.id === "files" ? "There are no files to send." : missing.label;
  if (!SERVICE_IDS.some((s) => input.services[s])) return "Tick at least one service to quote.";
  if (input.services.assembly && !input.assemblyProcess) return "Pick SMT, Through-hole or Mixed.";
  if (!input.volumes.length) return "Enter a quantity.";
  if (input.volumes.length > 3) return "Price up to three quantities.";
  for (const v of input.volumes) {
    const p = quantityProblem(d, v);
    if (p) return p;
  }
  if (new Set(input.volumes).size !== input.volumes.length) return "Each quantity once.";
  if (input.targetCents !== null && !(input.targetCents > 0)) return "Enter a targeted price above $0, or leave it empty.";
  if (!(input.timeline.to > input.timeline.from)) return "Pick a timeline that ends after it starts.";
  if (input.timeline.to < now) return "Pick a timeline that hasn't passed.";
  for (const id of input.manufacturerIds) {
    const m = mfr(id);
    if (!m) return "One of the manufacturers isn't available any more.";
    const fit = fitOf(m, d.parts, d.include, input.services);
    if (fit.level === "cant") return `${m.name} can't build this: ${fit.fails.join("; ")}.`;
    // A bought copy can't be made beyond its units, and a manufacturer under its minimum quotes at
    // that minimum (U13), so one whose minimum is above the units left can't take the request.
    if (d.copy && m.moq > d.copy.allowance)
      return `${m.name}'s minimum order is ${m.moq.toLocaleString("en-US")} pcs, more than your copy can make (${d.copy.allowance.toLocaleString("en-US")} ${d.copy.allowance === 1 ? "unit" : "units"} left). Pick a manufacturer with a lower minimum.`;
  }
  return null;
}

/** The two substitute parts a quoting manufacturer suggests (E13, E14): for the first two active
 *  parts on an assembled board. Sample data (Prototype only). */
export function sampleSubstitutes(parts: readonly DraftPart[], quoteId: string): Substitute[] {
  const lines = parts
    .filter((p) => p.kind === "pcb" && p.pcb?.assembly)
    .flatMap((p) => p.bom ?? [])
    .filter((l) => /^(U|J|Q|Y)\d/.test(l.ref))
    .slice(0, 2);
  const makers = ["Nordvale Semiconductor", "Kestrel Components"];
  return lines.map((l, i) => {
    const connector = l.ref.startsWith("J");
    return {
      id: `${quoteId}-sub-${i + 1}`,
      ref: l.ref,
      original: { name: l.name, ...(l.mpn ? { mpn: l.mpn } : null) },
      suggested: {
        photo: null,
        manufacturer: makers[i % makers.length],
        mfrPart: connector ? `NV-TB128-2.54-02P-${i + 1}` : `KC-${l.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase() || "PART"}-${30 + i}`,
        partNo: `P${5188442 + i * 731}`,
        pkg: l.pkg ?? (connector ? "Plugin,P=2.54mm" : "SOT-223"),
        description: connector ? "2-pin screw terminal block, 2.54 mm pitch, 6 A, through hole" : `Drop-in replacement for ${l.name}, same footprint and pin-out`,
        source: "Manufacturer stock",
        eccn: "-",
        priceCents: connector ? 30 : 45,
        assemblyType: connector ? "Wave Soldering" : "SMT",
        pcbaType: "Economic and Standard",
      },
      justification: `Your ${l.name} is out of stock for this run. This part has the same footprint, pin-out and ratings, so the board needs no change.`,
    };
  });
}

/** Send quote request (D11–D20): one pending quote per manufacturer, each with its planned answer —
 *  the n-th answers 5 × n seconds later; a Partial fit or Can't build declines, the rest quote.
 *  The first quoting one asked for assembly + parts sourcing will suggest 2 substitute parts. */
/** The boards as the request asks for them (UX study U2): PCB Assembly ticked turns the board's
 *  assembly on (its saved settings, else the defaults), unticked turns it off; Parts Sourcing says
 *  who buys the parts; Stencil ticked adds a stencil. The ticks and the board's own settings are
 *  then one setting, so the estimate, the quote, the checkout and the order all price and show
 *  the same thing (it used to say "Included" while pricing bare boards). */
export function partsForServices(parts: readonly DraftPart[], services: Readonly<Record<ServiceId, boolean>>): DraftPart[] {
  return parts.map((p) => {
    if (p.kind !== "pcb" || !p.pcb) return p;
    const assembly = services.assembly
      ? { ...(p.pcb.assembly ?? defaultAssembly()), partsSelection: services.sourcing ? ("By Manufacturer" as const) : ("By Customer" as const) }
      : null;
    const stencil = services.stencil ? (p.pcb.stencil ?? defaultStencil()) : null;
    return { ...p, pcb: { ...p.pcb, assembly, stencil } };
  });
}

export function sendRequest(data: ManufacturingData, input: RequestInput, now: number): { ok: true; data: ManufacturingData; id: string; requestId: string } | Refusal {
  const problem = requestProblem(data, input, now);
  if (problem) return refuse(problem);
  const asked = draftOf(data, input.draftId)!;
  const d: Draft = { ...asked, parts: partsForServices(asked.parts, input.services), updatedAt: now };
  const requestId = nextRequestId(data);
  const request: QuoteRequest = {
    id: requestId,
    draftId: d.id,
    sentAt: now,
    services: { ...input.services },
    assemblyProcess: input.services.assembly ? input.assemblyProcess : null,
    sides: input.services.assembly ? input.sides : null,
    volumes: [...input.volumes],
    targetCents: input.targetCents,
    timeline: { ...input.timeline },
    requirement: input.requirement.trim(),
    manufacturerIds: [...input.manufacturerIds],
    parts: d.parts.map((p) => ({ ...p })),
    include: { ...d.include },
    files: d.files.map((f) => ({ ...f })),
  };
  let subsGiven = false;
  const quotes: Quote[] = input.manufacturerIds.map((mid, i) => {
    const m = mfr(mid)!;
    // U13, U14: a Partial fit quotes what it can (at its minimum order when every volume is under
    // it, without a service it doesn't offer); a board or part limit it can't make declines.
    const answer = answerOf(fitOf(m, d.parts, d.include, input.services, input.volumes));
    const id = quoteIdOf(requestId, i);
    const subs =
      !subsGiven && answer === "quote" && input.services.assembly && input.services.sourcing && m.services.includes("assembly") && m.services.includes("sourcing")
        ? sampleSubstitutes(d.parts.filter((p) => d.include[p.kind]), id)
        : [];
    if (subs.length) subsGiven = true;
    return {
      id,
      requestId,
      manufacturerId: mid,
      status: "pending",
      plan: { at: now + SIM.answerStep * (i + 1) * 1000, answer },
      prices: [],
      leadDays: m.leadDays,
      included: SERVICE_IDS.filter((s) => input.services[s] && m.services.includes(s)),
      substitutes: subs,
      partsReviewed: subs.length === 0,
      revision: 0,
      events: [{ at: now, kind: "sent" }],
    };
  });
  return {
    ok: true,
    data: {
      ...data,
      requests: [request, ...data.requests],
      quotes: [...quotes, ...data.quotes],
      drafts: data.drafts.map((x) => (x.id === d.id ? { ...x, parts: d.parts, updatedAt: now } : x)),
    },
    id: requestId,
    requestId,
  };
}

// ─────────────────────────────── quotes (E01–E17, I02–I04) ───────────────────────────────

/** A received quote past its Valid until reads Expired (E17). */
export function quoteStatusOf(q: Quote, now: number): QuoteStatus {
  if (q.status === "received" && q.validUntil !== undefined && q.validUntil <= now) return "expired";
  return q.status;
}

/** The project's quotes, newest request first, each in its request's order, status as of now. */
export function quotesOfDraft(data: ManufacturingData, draftId: string, now: number): Quote[] {
  return requestsOfDraft(data, draftId).flatMap((r) =>
    data.quotes
      .filter((q) => q.requestId === r.id)
      .sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }))
      .map((q) => ({ ...q, status: quoteStatusOf(q, now) })),
  );
}

/** Withdraw (E05, E09): only before the manufacturer answers (D19). */
export function withdrawQuote(data: ManufacturingData, quoteId: string, now: number): Change {
  return withQuote(data, quoteId, (q) => {
    if (quoteStatusOf(q, now) !== "pending") return refuse("The manufacturer has already answered, so this request can't be withdrawn.");
    return { ...q, status: "withdrawn", plan: undefined, events: event(q, now, "withdrawn") };
  });
}

/** Reject a received quote (E10): "Reject this quote? You can't undo this." */
export function rejectQuote(data: ManufacturingData, quoteId: string, now: number): Change {
  return withQuote(data, quoteId, (q) => {
    if (quoteStatusOf(q, now) !== "received") return refuse("Only a quote you've received can be rejected.");
    return { ...q, status: "rejected", revise: undefined, events: event(q, now, "rejected") };
  });
}

/** Re-Request (E07, X11): an expired request goes again to the same manufacturer. */
export function reRequest(data: ManufacturingData, quoteId: string, now: number): Change {
  const q = quoteOf(data, quoteId);
  const r = q ? requestOf(data, q.requestId) : null;
  const m = q ? mfr(q.manufacturerId) : null;
  if (!q || !r || !m) return refuse("This quote isn't here any more.");
  if (quoteStatusOf(q, now) !== "expired") return refuse("Only an expired request can be sent again.");
  const answer = answerOf(fitOf(m, r.parts, r.include, r.services, r.volumes));
  return withQuote(data, quoteId, (x) => ({
    ...x,
    status: "pending",
    plan: { at: now + SIM.answerStep * 1000, answer },
    prices: [],
    receivedAt: undefined,
    validUntil: undefined,
    revise: undefined,
    declineReason: undefined,
    substitutes: [],
    partsReviewed: true,
    events: event(x, now, "sent", "Sent again"),
  }));
}

/** Request Revise (I04): the manufacturer answers with a revised quote. */
export function askRevision(data: ManufacturingData, quoteId: string, message: string, now: number): Change {
  return withQuote(data, quoteId, (q) => {
    if (quoteStatusOf(q, now) !== "received") return refuse("Only a quote you've received can be revised.");
    if (q.revise) return refuse("A revised quote is already on its way.");
    const text = message.trim();
    if (!text) return refuse("Write what you'd like the manufacturer to change.");
    return { ...q, revise: { askedAt: now, message: text, answerAt: now + SIM.revise * 1000 }, events: event(q, now, "revise_asked", text) };
  });
}

/** Review Parts' Accept (E14; owner 2026-11-30: accept or decline, nothing in between): the quote
 *  is built with the suggested parts and Accept & Continue turns on. Allowed after a Decline too. */
export function approveParts(data: ManufacturingData, quoteId: string, now: number): Change {
  return withQuote(data, quoteId, (q) => {
    if (quoteStatusOf(q, now) !== "received") return refuse("Only a quote you've received can be reviewed.");
    if (!q.substitutes.length) return refuse("This quote suggests no other parts.");
    return { ...q, partsReviewed: true, partsDeclined: undefined };
  });
}

/** After a Decline, your message in Messages (owner 2026-11-30: they talk it over, then the
 *  manufacturer edits the quote). Prototype: the sample manufacturer reads it and updates the quote
 *  — a revised quote with your own parts lands on its timer (sim.ts); a real manufacturer edits the
 *  quote from its own panel. Nothing to do when the parts aren't declined or an update is coming. */
export function updateAfterTalk(data: ManufacturingData, quoteId: string, now: number): Change {
  return withQuote(data, quoteId, (q) => {
    if (quoteStatusOf(q, now) !== "received" || !q.partsDeclined || q.partsReviewed) return refuse("Nothing to update.");
    if (q.revise) return refuse("An update is already on its way.");
    return { ...q, revise: { askedAt: now, message: "", answerAt: now + SIM.revise * 1000 } };
  });
}

/** Decline's one reason (owner 2026-11-30: a confirmation with one reason to tick, nothing to type). */
export const DECLINE_PARTS_REASON = "I need my original parts";

/** Review Parts' Decline (owner 2026-11-30): the suggested parts aren't wanted, so this quote can't be
 *  accepted as it is. Where the parts could come from is talked over in Messages; the
 *  manufacturer's update is a revised quote with your own parts (sim.ts). Messages shows the line. */
export function declineParts(data: ManufacturingData, quoteId: string, now: number, reason: string): Change {
  return withQuote(data, quoteId, (q) => {
    if (quoteStatusOf(q, now) !== "received") return refuse("Only a quote you've received can be reviewed.");
    if (!q.substitutes.length) return refuse("This quote suggests no other parts.");
    if (q.partsReviewed) return refuse("You've already accepted these parts.");
    if (q.partsDeclined) return refuse("You've already declined these parts.");
    if (!reason.trim()) return refuse("Tick the reason first.");
    const refs = q.substitutes.map((s) => s.ref).join(", ");
    return { ...q, partsDeclined: true, events: event(q, now, "parts_declined", `${refs}: ${reason.trim()}`) };
  });
}

/** A quote's Grand Total for a volume (its first when none is named), or null before it quotes. */
export function quoteCentsOf(q: Quote, volume?: number): number | null {
  const p = (volume === undefined ? q.prices[0] : q.prices.find((x) => x.volume === volume)) ?? null;
  return p ? quoteTotalCents(p) : null;
}

/** The lowest Grand Total among the draft's quotes you could accept now. */
export function lowestQuoteCents(data: ManufacturingData, draftId: string, now: number): number | null {
  const totals = quotesOfDraft(data, draftId, now)
    .filter((q) => q.status === "received")
    .map((q) => quoteCentsOf(q))
    .filter((c): c is number => c !== null);
  return totals.length ? Math.min(...totals) : null;
}

export type ActivityLine = { at: number; kind: QuoteEventKind; text: string; quoteId: string; requestId: string; manufacturerId: string; orderId?: string };

/** Quotes Activity (E16, F23): each event in words, newest first. */
export function activityOf(data: ManufacturingData, draftId: string): ActivityLine[] {
  const requestIds = new Set(requestsOfDraft(data, draftId).map((r) => r.id));
  const out: ActivityLine[] = [];
  for (const q of data.quotes) {
    if (!requestIds.has(q.requestId)) continue;
    const name = mfrName(q.manufacturerId);
    for (const e of q.events) {
      const text = ((): string => {
        switch (e.kind) {
          case "sent":
            return e.note === "Sent again" ? `Quote request ${q.requestId} sent again to ${name}` : `Quote request ${q.requestId} sent to ${name}`;
          case "received":
            return e.note ? `${name} sent a quote: ${e.note}` : `${name} sent a quote`;
          case "revise_asked":
            return `You asked ${name} to revise its quote`;
          case "revised":
            return e.note ? `${name} sent a revised quote: ${e.note}` : `${name} sent a revised quote`;
          case "declined":
            return e.note ? `${name} declined: ${e.note}` : `${name} declined the request`;
          case "expired":
            return `${name}'s quote expired`;
          case "withdrawn":
            return `You withdrew the request to ${name}`;
          case "rejected":
            return `You rejected ${name}'s quote`;
          case "parts_declined":
            return e.note ? `You declined ${name}'s suggested parts for ${e.note}` : `You declined ${name}'s suggested parts`;
          case "accepted":
            return `You accepted ${name}'s quote${e.note ? ` (Order ID ${e.note})` : ""}`;
          case "not_chosen":
            return `${name}'s quote was not chosen`;
        }
      })();
      out.push({ at: e.at, kind: e.kind, text, quoteId: q.id, requestId: q.requestId, manufacturerId: q.manufacturerId, ...(e.kind === "accepted" && q.orderId ? { orderId: q.orderId } : null) });
    }
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Accept & Continue (UX study U43): the quote is kept as accepted at that volume until checkout
 *  is paid, so leaving checkout doesn't lose the way back to it. Paying is still what accepts it
 *  (payOrder); a quote past its Valid until, rejected or revised stays as its status says. */
export function startCheckout(data: ManufacturingData, quoteId: string, volume: number, now: number): Change {
  return withQuote(data, quoteId, (q) => {
    if (quoteStatusOf(q, now) !== "received") return refuse("Only a quote you've received can be accepted.");
    if (!q.prices.some((p) => p.volume === volume)) return refuse("Pick one of the quoted volumes.");
    return q.acceptedVolume === volume ? q : { ...q, acceptedVolume: volume };
  });
}

// ─────────────────────────────── addresses (F08–F13, X19) ───────────────────────────────

export type AddressFields = { country: string; city: string; line: string; isDefault?: boolean };

export function addressProblem(f: AddressFields): string | null {
  if (!f.country.trim()) return "Enter the country.";
  if (!f.city.trim()) return "Enter the city.";
  if (!f.line.trim()) return "Enter the address.";
  return null;
}

const withDefault = (list: Address[], id: string | null): Address[] => {
  const target = id ?? list.find((a) => a.isDefault)?.id ?? list[0]?.id ?? null;
  return list.map((a) => ({ ...a, isDefault: a.id === target }));
};

/** Add new Address. The first one is the default; "Set as default" moves it. */
export function addAddress(data: ManufacturingData, f: AddressFields): Change {
  const problem = addressProblem(f);
  if (problem) return refuse(problem);
  const id = newId("adr");
  const next: Address = { id, country: f.country.trim(), city: f.city.trim(), line: f.line.trim(), isDefault: false };
  const list = [...data.addresses, next];
  return done({ ...data, addresses: withDefault(list, f.isDefault || data.addresses.length === 0 ? id : null) }, id);
}

export function editAddress(data: ManufacturingData, id: string, f: AddressFields): Change {
  const problem = addressProblem(f);
  if (problem) return refuse(problem);
  if (!addressOf(data, id)) return refuse("This address isn't here any more.");
  const list = data.addresses.map((a) => (a.id === id ? { ...a, country: f.country.trim(), city: f.city.trim(), line: f.line.trim() } : a));
  return done({ ...data, addresses: withDefault(list, f.isDefault ? id : null) }, id);
}

/** Delete (asks first in the UI). The next address becomes the default when the default goes. */
export function deleteAddress(data: ManufacturingData, id: string): Change {
  if (!addressOf(data, id)) return refuse("This address isn't here any more.");
  return done({ ...data, addresses: withDefault(data.addresses.filter((a) => a.id !== id), null) }, id);
}

export function setDefaultAddress(data: ManufacturingData, id: string): Change {
  if (!addressOf(data, id)) return refuse("This address isn't here any more.");
  return done({ ...data, addresses: withDefault(data.addresses, id) }, id);
}

export const defaultAddressOf = (data: ManufacturingData): Address | null => data.addresses.find((a) => a.isDefault) ?? data.addresses[0] ?? null;

/** "4517 Washington Ave, Manchester, KY 39495" — the line, with the city and country when the line doesn't say them. */
export function addressText(a: Pick<Address, "line" | "city" | "country">): string {
  const parts = [a.line];
  if (!a.line.toLowerCase().includes(a.city.toLowerCase())) parts.push(a.city);
  if (!a.line.toLowerCase().includes(a.country.toLowerCase())) parts.push(a.country);
  return parts.filter(Boolean).join(", ");
}

// ─────────────────────────────── checkout (F01–F22) ───────────────────────────────

export type CheckoutInput = {
  quoteId: string;
  volume: number;
  buildTime: BuildTimeId;
  shippingMethodId: string | null;
  couponCode: string | null;
};

/** The Order Summary on every checkout step (F06): from the quote, the volume, the build time,
 *  the method picked and the coupon. Null when the quote has no price for that volume. */
export function checkoutSummaryOf(data: ManufacturingData, input: CheckoutInput): Summary | null {
  const q = quoteOf(data, input.quoteId);
  const r = q ? requestOf(data, q.requestId) : null;
  const price = q?.prices.find((p) => p.volume === input.volume) ?? null;
  if (!q || !r || !price) return null;
  const method = input.shippingMethodId ? shippingMethodOf(input.shippingMethodId) : null;
  return summaryOf({
    price,
    services: r.services,
    buildTime: input.buildTime,
    shipping: method ? { name: method.name, cents: method.cents } : null,
    coupon: input.couponCode ? couponOf(input.couponCode) : null,
  });
}

export type PayInput = CheckoutInput & {
  shipToId: string | null;
  /** Null = the shipping address is also the billing address (F13). */
  billTo: Address | null;
  method: PayMethod | null;
  coin?: "USDT" | "IDZ";
  /** The card's last four, or the saved test card's. */
  card?: string;
  txHash?: string;
  walletConnected?: boolean;
  /** The connected wallet's balance in the coin (F18). */
  walletBalance?: number;
};

/** Why Pay & Confirm can't run, or null (F18, F46). */
export function payProblem(data: ManufacturingData, input: PayInput, now: number): string | null {
  const q = quoteOf(data, input.quoteId);
  const r = q ? requestOf(data, q.requestId) : null;
  const d = r ? draftOf(data, r.draftId) : null;
  if (!q || !r) return "This quote isn't here any more.";
  const status = quoteStatusOf(q, now);
  if (status === "expired") return "This quote has expired. Re-Request it to get a fresh one.";
  if (status !== "received") return `This quote can't be paid: it's ${QUOTE_STATUS_LABEL[status]}.`;
  if (q.revise) return "A revised quote is on its way. Wait for it before paying.";
  if (!q.partsReviewed) return q.partsDeclined ? "You declined the suggested parts: the manufacturer has to update this quote first." : "Review the suggested parts first.";
  if (!q.prices.some((p) => p.volume === input.volume)) return "Pick one of the quoted volumes.";
  const copy = d?.copy ?? null;
  if (copy && input.volume > copy.allowance) return `This copy can make ${copy.allowance} more ${copy.allowance === 1 ? "unit" : "units"}.`;
  if (!input.shippingMethodId || !shippingMethodOf(input.shippingMethodId)) return "Pick a shipping method.";
  if (!input.shipToId || !addressOf(data, input.shipToId)) return "Add a shipping address.";
  if (input.billTo && addressProblem(input.billTo)) return addressProblem(input.billTo);
  if (!input.method) return "Choose how to pay.";
  if (input.method === "crypto") {
    if (!input.coin) return "Select a token.";
    if (!input.walletConnected) return "Connect a wallet first.";
    const summary = checkoutSummaryOf(data, input);
    const need = summary ? coinAmountOf(summary.totalCents, input.coin) : 0;
    if ((input.walletBalance ?? 0) < need) return `Your wallet holds ${(input.walletBalance ?? 0).toLocaleString("en-US")} ${input.coin}; this needs ${need.toLocaleString("en-US")} ${input.coin}.`;
  }
  return null;
}

/** Pay & Confirm (F19, F20): the Order (Accepted, its steps planned, the summary frozen), the quote
 *  Accepted with its order, the draft's other open quotes Not chosen (E15). The money waits with
 *  IDEEZA until you confirm delivery (D5); no IDEEZA fee (D6). */
export function payOrder(data: ManufacturingData, input: PayInput, now: number): { ok: true; data: ManufacturingData; id: string; orderId: string } | Refusal {
  const problem = payProblem(data, input, now);
  if (problem) return refuse(problem);
  const q = quoteOf(data, input.quoteId)!;
  const r = requestOf(data, q.requestId)!;
  const d = draftOf(data, r.draftId);
  const summary = checkoutSummaryOf(data, input)!;
  const method = shippingMethodOf(input.shippingMethodId!)!;
  const shipTo = addressOf(data, input.shipToId!)!;
  const coupon = input.couponCode ? couponOf(input.couponCode) : null;
  const couponLine = summary.lines.find((l) => l.label === "Coupon Applied");
  const orderId = nextOrderId(data);
  const order: Order = {
    id: orderId,
    quoteId: q.id,
    requestId: r.id,
    draftId: r.draftId,
    projectName: d?.projectName ?? "Project",
    image: d?.image ?? null,
    manufacturerId: q.manufacturerId,
    volume: input.volume,
    parts: r.parts.map((p) => ({ ...p })),
    include: { ...r.include },
    services: { ...r.services },
    assemblyProcess: r.assemblyProcess,
    sides: r.sides,
    leadDays: q.leadDays,
    buildTime: input.buildTime,
    shipping: { methodId: method.id, name: method.name, days: method.days, cents: method.cents },
    shipTo: { ...shipTo },
    billTo: input.billTo ? { ...input.billTo } : null,
    coupon: coupon && couponLine ? { code: coupon.code, cents: -couponLine.cents } : null,
    summary: summary.lines,
    totalCents: summary.totalCents,
    targetCents: r.targetCents,
    paid: {
      method: input.method!,
      at: now,
      ...(input.method === "crypto" && input.coin ? { coin: input.coin } : null),
      ...(input.txHash ? { txHash: input.txHash } : null),
      ...(input.card ? { card: input.card } : null),
    },
    stepAt: PRODUCTION_STEPS.map((_, i) => now + i * SIM.step * 1000),
    copy: d?.copy ?? null,
    // U28: on the account's first own order, the sample manufacturer asks one question when the
    // order reaches its 2nd step, so the "Needs your answer" state is seen once — not on every
    // order (a real factory asks only when something is unclear).
    ...(data.orders.some((x) => !x.sample) ? null : { question: { at: now + SIM.step * 1000, text: ORDER_QUESTION } }),
  };
  const draftRequestIds = new Set(data.requests.filter((x) => x.draftId === r.draftId).map((x) => x.id));
  const quotes = data.quotes.map((x): Quote => {
    if (x.id === q.id) return { ...x, status: "accepted", orderId, plan: undefined, revise: undefined, events: event(x, now, "accepted", orderId) };
    if (!draftRequestIds.has(x.requestId)) return x;
    const s = quoteStatusOf(x, now);
    if (s !== "pending" && s !== "received") return x;
    return { ...x, status: "not_chosen", plan: undefined, revise: undefined, events: event(x, now, "not_chosen") };
  });
  return { ok: true, data: { ...data, orders: [order, ...data.orders], quotes }, id: orderId, orderId };
}

// ─────────────────────────────── orders (G01–H06) ───────────────────────────────

/** The clock production runs on: it stops when a cancel or refund is asked, or a dispute opens. */
function stepClock(o: Order, now: number): number {
  const asked = o.question && !o.question.answer ? o.question.at : Infinity;
  return Math.min(now, o.cancel?.at ?? Infinity, o.refund?.at ?? Infinity, o.dispute?.openedAt ?? Infinity, asked);
}

/** The step reached (0 = Order confirmed … 6 = Delivered). */
export function currentStepOf(o: Order, now: number): number {
  const clock = stepClock(o, now);
  let i = 0;
  o.stepAt.forEach((at, j) => {
    if (at <= clock) i = j;
  });
  return i;
}

/** When the order reached Delivered, or null. */
export const deliveredAtOf = (o: Order, now: number): number | null => (currentStepOf(o, now) >= 6 ? o.stepAt[6] : null);

/** G10, X14: the steps drive the status (1 Accepted, 2–5 In Progress, 6 Shipped, 7 Delivered);
 *  Completed once you confirm, or 14 days after delivery (D5); a cancel, refund or dispute on top. */
export function orderStatusOf(o: Order, now: number): OrderStatus {
  if (o.dispute) {
    // A case that ended: refunded (the manufacturer agreed), or paid out (you agreed, or it was dismissed).
    const k = o.dispute.outcome?.kind;
    if (k === "refunded") return "refunded";
    if (k === "released" || k === "dismissed") return "completed";
    return "disputed";
  }
  if (o.refund) return o.refund.outcome === "refunded" ? "refunded" : "refund_requested";
  if (o.cancel) return o.cancel.agreed ? "cancelled" : "cancel_requested";
  if (o.confirmedAt !== undefined) return "completed";
  if (o.question && !o.question.answer && o.question.at <= now) return "needs_answer";
  const step = currentStepOf(o, now);
  if (step >= 6) return now >= o.stepAt[6] + AUTO_RELEASE_DAYS * DAY_MS ? "completed" : "delivered";
  if (step === 5) return "shipped";
  if (step >= 1) return "in_progress";
  return "accepted";
}

export const isHistory = (s: OrderStatus): boolean => s === "completed" || s === "refunded" || s === "cancelled";

export type StepView = { id: string; n: number; title: string; line: string; state: "done" | "current" | "upcoming"; at: number | null };

/** Production Progress (G09, F30): numbered 1–7, a time only on reached steps; once Delivered every
 *  step is done. Shipped names the carrier. */
export function stepsOf(o: Order, now: number): StepView[] {
  const cur = currentStepOf(o, now);
  const delivered = cur >= 6;
  return PRODUCTION_STEPS.map((s, i) => ({
    id: s.id,
    n: i + 1,
    title: s.title,
    line: s.id === "shipped" ? `${shippingMethodOf(o.shipping.methodId)?.carrier ?? o.shipping.name}, tracked` : s.id === "delivered" ? "To your address" : s.line,
    state: i < cur || delivered ? "done" : i === cur ? "current" : "upcoming",
    at: i <= cur ? o.stepAt[i] : null,
  }));
}

/** G11: the carrier and number once Shipped is reached. */
export function trackingOf(o: Order, now: number): { carrier: string; number: string } | null {
  return currentStepOf(o, now) >= 5 && o.tracking ? o.tracking : null;
}

/** The header's chips (G04): Ordered, Est. ship, Est. delivery — from the planned steps. */
export const orderDatesOf = (o: Order): { ordered: number; ship: number; delivery: number } => ({ ordered: o.paid.at, ship: o.stepAt[5], delivery: o.stepAt[6] });

/** The money paid that can still come back (a refund is capped by it, F37). */
export const paidCentsOf = (o: Order): number => o.totalCents;

export type MenuId = "view" | "message" | "answer" | "address" | "cancel" | "refund" | "track" | "confirm" | "review" | "dispute" | "reorder" | "feedback";
export type MenuEntry = { id: MenuId; label: string; danger?: boolean; off?: string };

const MENU_LABEL: Record<MenuId, string> = {
  view: "View Details",
  message: "Message Manufacturer",
  answer: "Answer",
  address: "Change address",
  cancel: "Cancel Order",
  refund: "Request Refund",
  track: "Track Shipment",
  confirm: "Confirm Delivery",
  review: "Leave a review",
  dispute: "Manage Dispute",
  reorder: "Re-Order",
  feedback: "Leave a review",
};

const MENUS: Record<OrderStatus, MenuId[]> = {
  accepted: ["view", "message", "address", "cancel"],
  in_progress: ["view", "message", "address", "refund"],
  needs_answer: ["view", "answer", "message", "address"],
  shipped: ["view", "message", "track", "refund"],
  delivered: ["view", "message", "confirm", "review", "refund"],
  refund_requested: ["view", "message"],
  disputed: ["view", "message", "dispute"],
  cancel_requested: ["view", "message"],
  completed: ["view", "reorder", "feedback"],
  refunded: ["view", "reorder", "feedback"],
  cancelled: ["view", "reorder"],
};

/** The row's ⋯ menu by status (G02 as drawn, G03 for Shipped and Refund Requested). A review is
 *  once, after delivery (F34): Leave a review says why when it can't open. U24: Change address
 *  until Shipped (greyed while one is asked). U25: a Shipped order asks for a refund only once its
 *  Arrives by date has passed (`late`). U29: Re-Order names the manufacturer it goes back to. A
 *  cancelled order is never reviewed (U30). */
export function menuOf(
  status: OrderStatus,
  opts: { reviewed?: boolean; delivered?: boolean; late?: boolean; addressAsked?: boolean; manufacturer?: string } = {},
): MenuEntry[] {
  return MENUS[status]
    .filter((id) => !(status === "shipped" && id === "refund" && !opts.late))
    .map((id) => {
      const entry: MenuEntry = { id, label: MENU_LABEL[id] };
      if (id === "cancel") entry.danger = true;
      if (id === "reorder" && opts.manufacturer) entry.label = `Re-order from ${opts.manufacturer}`;
      if (id === "address" && opts.addressAsked) entry.off = "You asked to change the address. Waiting for the manufacturer.";
      if ((id === "review" || id === "feedback") && opts.reviewed) entry.off = "You've reviewed this order.";
      else if (id === "feedback" && opts.delivered === false) entry.off = "Reviews open once an order is delivered.";
      return entry;
    });
}

/** Cancel Order (H01, H02): Accepted only; the manufacturer answers (sim.ts). */
export function requestCancel(data: ManufacturingData, orderId: string, f: { reason: string; text: string }, now: number): Change {
  return withOrder(data, orderId, (o) => {
    if (orderStatusOf(o, now) !== "accepted") return refuse("Only an order that hasn't started can be cancelled. Request a refund instead.");
    if (!CANCEL_REASONS.includes(f.reason)) return refuse("Select a reason.");
    if (f.reason === "Others" && !f.text.trim()) return refuse("Describe your reason.");
    return { ...o, cancel: { reason: f.reason, text: f.text.trim(), at: now, answerAt: now + SIM.cancel * 1000 } };
  });
}

/** U25: a Shipped order whose Arrives by date has passed. */
export const isLateOf = (o: Order, now: number): boolean => orderStatusOf(o, now) === "shipped" && now > orderArrivesByOf(o);

/** U25: the reasons a late Shipped order can give. */
export const LATE_REFUND_REASONS: readonly string[] = ["Not delivered", "Late delivery"];

/** The reasons Request Refund offers for the order now. */
export const refundReasonsOf = (o: Order, now: number): readonly string[] => (orderStatusOf(o, now) === "shipped" ? LATE_REFUND_REASONS : REFUND_REASONS);

/** Why a refund can't be asked, or null (H03, F37; U25: a late Shipped order too, for not or late delivery). */
export function refundProblem(o: Order, f: { reason: string; cents: number; text: string; files?: readonly DisputeFile[] }, now: number): string | null {
  const s = orderStatusOf(o, now);
  const late = isLateOf(o, now);
  if (s !== "in_progress" && s !== "delivered" && !late)
    return s === "shipped" ? `A shipped order can ask for a refund once its Arrives by date (${shortDate(orderArrivesByOf(o))}) has passed.` : "A refund can be asked while the order is in progress or once it's delivered.";
  if (!refundReasonsOf(o, now).includes(f.reason)) return "Select a reason.";
  if (!Number.isInteger(f.cents) || f.cents <= 0) return "Enter the amount to refund.";
  if (f.cents > paidCentsOf(o)) return `You can ask for up to ${usd(paidCentsOf(o))}, what you paid.`;
  if (f.reason === "Other" && !f.text.trim()) return "Describe your reason.";
  return filesProblem(f.files ?? []);
}

/** Request Refund (H03, H04): answered by the manufacturer (sim.ts); U26: with photos or files. */
export function requestRefund(data: ManufacturingData, orderId: string, f: { reason: string; cents: number; text: string; files?: readonly DisputeFile[] }, now: number): Change {
  return withOrder(data, orderId, (o) => {
    const problem = refundProblem(o, f, now);
    if (problem) return refuse(problem);
    const files = (f.files ?? []).map((x) => ({ ...x }));
    return { ...o, refund: { reason: f.reason, cents: f.cents, text: f.text.trim(), at: now, answerAt: now + SIM.refund * 1000, ...(files.length ? { files } : null) } };
  });
}

/** Confirm Delivery (G12): the money goes to the manufacturer and the order is Completed. */
export function confirmDelivery(data: ManufacturingData, orderId: string, now: number): Change {
  return withOrder(data, orderId, (o) => {
    if (orderStatusOf(o, now) !== "delivered") return refuse("Only a delivered order can be confirmed.");
    return { ...o, confirmedAt: now };
  });
}

/** Public Review (G13, F34): 1–5 stars, once per order, after delivery. */
export function reviewOrder(data: ManufacturingData, orderId: string, f: { stars: number; text: string; anonymous: boolean }, now: number): Change {
  return withOrder(data, orderId, (o) => {
    if (o.review) return refuse("You've reviewed this order.");
    if (deliveredAtOf(o, now) === null) return refuse("You can review an order once it's delivered.");
    if (!Number.isInteger(f.stars) || f.stars < 1 || f.stars > 5) return refuse("Pick 1 to 5 stars.");
    return { ...o, review: { stars: f.stars, text: f.text.trim(), anonymous: f.anonymous, at: now } };
  });
}

/** Re-Order (G14, X18): a new Draft with the same parts and spec; U29: it remembers the order, so
 *  Request Quote opens with the same manufacturer and the last request's answers. */
export function reorder(data: ManufacturingData, orderId: string, now: number): Change {
  const o = orderOf(data, orderId);
  if (!o) return refuse("This order isn't here any more.");
  const old = draftOf(data, o.draftId);
  const r = requestOf(data, o.requestId);
  const q = quoteOf(data, o.quoteId);
  const paidCents = q ? quoteCentsOf(q, o.volume) : null;
  const draft: Draft = {
    id: newId("mfd"),
    reorderOf: { orderId: o.id, requestId: o.requestId, manufacturerId: o.manufacturerId, unitCents: Math.round((paidCents ?? o.summary[0]?.cents ?? o.totalCents) / Math.max(1, o.volume)) },
    projectId: old?.projectId ?? null,
    projectName: o.projectName,
    image: o.image,
    createdAt: now,
    updatedAt: now,
    quantity: o.copy ? Math.min(o.volume, Math.max(1, o.copy.allowance)) : o.volume,
    include: { ...o.include },
    parts: o.parts.map((p) => ({ ...p })),
    files: (r?.files ?? old?.files ?? []).map((f: FileRef) => ({ ...f })),
    copy: o.copy,
  };
  const waiting = data.drafts.find((d) => sameSource(d, draft) && !isSent(data, d.id));
  if (waiting) return refuse(`${o.projectName} already has a draft waiting. Open it from the Draft tab.`);
  return done({ ...data, drafts: [draft, ...data.drafts] }, draft.id);
}

export type DisputeFile = { name: string; size: number; type: string; url?: string };

/** Why a reply can't be sent to the Dispute Center, or null (H05). */
export function disputeReplyProblem(text: string, files: readonly DisputeFile[]): string | null {
  if (!text.trim()) return "Describe your reply.";
  if (files.length > DISPUTE_FILES_MAX) return `Up to ${DISPUTE_FILES_MAX} files.`;
  for (const f of files) {
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!DISPUTE_FILE_TYPES.includes(ext === "jpeg" ? "jpg" : ext)) return `${f.name}: only ${DISPUTE_FILE_TYPES.join(", ")} files.`;
  }
  return null;
}

/** Your answer in the Dispute Center when it's your turn (owner 2026-11-30, dispute.ts): Agree
 *  (the case closes, no refund) or Disagree with your words and evidence, which IDEEZA takes to
 *  the manufacturer — or, after the last round, proposes the lawyer. */
export function answerDispute(data: ManufacturingData, orderId: string, a: { decision: "agree" | "disagree"; text: string; files: readonly DisputeFile[] }, now: number): Change {
  return withOrder(data, orderId, (o) => {
    if (!o.dispute) return refuse("This order has no dispute.");
    if (isClosed(o.dispute)) return refuse("This case is closed.");
    if (stageOf(o.dispute) !== "you") return refuse("It isn't your turn yet.");
    if (a.decision === "disagree") {
      const problem = disputeReplyProblem(a.text, a.files);
      if (problem) return refuse(problem);
    }
    return { ...o, dispute: yourTurn(o.dispute, mfr(o.manufacturerId) ?? null, { decision: a.decision, text: a.text, files: a.files.map((f) => ({ ...f })) }, now) };
  });
}

/** Your answer to the lawyer's fee (dispute.ts): agree to share it, or not (the case is dismissed). */
export function answerLawyer(data: ManufacturingData, orderId: string, agree: boolean, now: number): Change {
  return withOrder(data, orderId, (o) => {
    if (!o.dispute || stageOf(o.dispute) !== "lawyer") return refuse("There is no lawyer's fee to answer.");
    if (o.dispute.lawyer?.you) return refuse("You've answered this.");
    return { ...o, dispute: yourLawyerAnswer(o.dispute, mfr(o.manufacturerId) ?? null, agree, now) };
  });
}

/** Photos or files sent with a refund request (U26): the Dispute Center's own rules. */
export function filesProblem(files: readonly DisputeFile[]): string | null {
  if (files.length > DISPUTE_FILES_MAX) return `Up to ${DISPUTE_FILES_MAX} files.`;
  for (const f of files) {
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!DISPUTE_FILE_TYPES.includes(ext === "jpeg" ? "jpg" : ext)) return `${f.name}: only ${DISPUTE_FILE_TYPES.join(", ")} files.`;
  }
  return null;
}

/** U28: the sample manufacturer's one question on a new paid order (Prototype only). */
export const ORDER_QUESTION =
  "Before we order parts: if a part on your list is out of stock, may we fit an equivalent from another maker with the same value and footprint? Or should we wait for yours?";

/** U28: answer the manufacturer's question. Production goes on from now: every step still to come
 *  moves later by the time it waited. */
export function answerOrderQuestion(data: ManufacturingData, orderId: string, text: string, now: number): Change {
  return withOrder(data, orderId, (o) => {
    if (orderStatusOf(o, now) !== "needs_answer" || !o.question) return refuse("This order has no question waiting.");
    if (!text.trim()) return refuse("Write your answer.");
    const waited = Math.max(0, now - o.question.at);
    const asked = o.question.at;
    return { ...o, question: { ...o.question, answer: { text: text.trim(), at: now } }, stepAt: o.stepAt.map((t) => (t > asked ? t + waited : t)) };
  });
}

/** U24: an order's address can change until it ships. */
export const canChangeAddressOf = (o: Order, now: number): boolean => ["accepted", "in_progress", "needs_answer"].includes(orderStatusOf(o, now));

/** U24: a Change address request still waiting for the manufacturer. */
export const addressAskedOf = (o: Order, now: number): boolean => !!o.addressChange && o.addressChange.answerAt > now;

/** U24: where the order ships now: the new address once the manufacturer agreed. */
export const shipToOf = (o: Order, now: number): Address => (o.addressChange && o.addressChange.answerAt <= now ? o.addressChange.to : o.shipTo);

/** U24: Change address (checkout's own address dialog saves it, then this asks for it). The sample
 *  manufacturer agrees after SIM.cancel seconds, as with a cancel. */
export function requestAddressChange(data: ManufacturingData, orderId: string, addressId: string, now: number): Change {
  const a = addressOf(data, addressId);
  if (!a) return refuse("Pick an address.");
  return withOrder(data, orderId, (o) => {
    if (!canChangeAddressOf(o, now)) return refuse("The address can change only until the order ships.");
    if (addressAskedOf(o, now)) return refuse("You already asked to change the address. Wait for the manufacturer's answer.");
    if (addressText(a) === addressText(shipToOf(o, now))) return refuse("The order already ships to this address.");
    return { ...o, addressChange: { to: { ...a }, at: now, answerAt: now + SIM.cancel * 1000 } };
  });
}

// ─────────────────────────────── labels and tones ───────────────────────────────

/** A chip's tone, mapped to the DS Badge in the kit: brand = violet, neutral = grey. */
export type Tone = "brand" | "neutral" | "success" | "warning" | "error";

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  pending: "Pending",
  received: "Quote Received",
  declined: "Declined",
  expired: "Expired",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
  not_chosen: "Not chosen",
};
export const QUOTE_STATUS_TONE: Record<QuoteStatus, Tone> = {
  pending: "warning",
  received: "success",
  declined: "error",
  expired: "neutral",
  accepted: "brand",
  rejected: "neutral",
  withdrawn: "neutral",
  not_chosen: "neutral",
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  accepted: "Accepted",
  in_progress: "In Progress",
  shipped: "Shipped",
  delivered: "Delivered",
  completed: "Completed",
  needs_answer: "Needs your answer",
  cancel_requested: "Cancel Requested",
  cancelled: "Cancelled",
  refund_requested: "Refund Requested",
  refunded: "Refunded",
  disputed: "Disputed",
};
export const ORDER_STATUS_TONE: Record<OrderStatus, Tone> = {
  accepted: "brand",
  in_progress: "neutral",
  needs_answer: "warning",
  shipped: "neutral",
  delivered: "success",
  completed: "success",
  cancel_requested: "warning",
  cancelled: "neutral",
  refund_requested: "warning",
  refunded: "neutral",
  disputed: "error",
};

// ─────────────────────────────── the Manufacturing page (A02–A11) ───────────────────────────────

/** The kinds a row's "Type Included" shows (A03): only what the draft holds. */
export type TypeIcon = "pcb" | "code" | "3d";
export function typesOf(parts: readonly DraftPart[], include: Readonly<Record<PartKind, boolean>>, files: readonly FileRef[]): TypeIcon[] {
  const out: TypeIcon[] = [];
  if (include.pcb && parts.some((p) => p.kind === "pcb")) out.push("pcb");
  if (files.some((f) => f.kind === "firmware")) out.push("code");
  if (include["3d"] && parts.some((p) => p.kind === "3d")) out.push("3d");
  return out;
}

export type HubRow = {
  tab: HubTab;
  /** The draft's id on Draft and Quotes rows, the order's on order rows. */
  id: string;
  draftId: string;
  orderId: string | null;
  name: string;
  image: string | null;
  files: FileRef[];
  types: TypeIcon[];
  /** Null when there is nothing to price. */
  costCents: number | null;
  /** What Cost ⓘ says (A07). */
  costNote: string;
  status: OrderStatus | null;
  /** Quotes rows: how many quotes are in, how many wait. */
  quotes: { received: number; pending: number } | null;
  copyLabel: string | null;
  at: number;
  sample: boolean;
};

/** The Manufacturing page's rows and counts (A02, F1, F2): Draft = drafts not yet sent; Quotes =
 *  sent drafts with no order; Active Order = orders not Completed, Refunded or Cancelled; Order
 *  History = those. Every count is its rows. Newest first. */
export function hubOf(data: ManufacturingData, now: number): { rows: Record<HubTab, HubRow[]>; counts: Record<HubTab, number> } {
  const rows: Record<HubTab, HubRow[]> = { draft: [], quotes: [], active: [], history: [] };
  for (const d of data.drafts) {
    const sent = isSent(data, d.id);
    const ordered = ordersOfDraft(data, d.id).length > 0;
    if (ordered) continue;
    const base = {
      draftId: d.id,
      orderId: null,
      name: d.projectName,
      image: d.image,
      files: d.files,
      types: typesOf(d.parts, d.include, d.files),
      status: null,
      copyLabel: d.copy?.label ?? null,
      sample: !!d.sample,
    };
    if (!sent) {
      rows.draft.push({
        ...base,
        tab: "draft",
        id: d.id,
        costCents: draftEstimateCents(d),
        costNote: `IDEEZA's estimate for ${pcs(d.quantity)} of everything ticked. Manufacturers' quotes give the real price.`,
        quotes: null,
        at: d.updatedAt,
      });
      continue;
    }
    const qs = quotesOfDraft(data, d.id, now);
    const low = lowestQuoteCents(data, d.id, now);
    const latest = requestsOfDraft(data, d.id)[0];
    rows.quotes.push({
      ...base,
      tab: "quotes",
      id: d.id,
      costCents: low ?? draftEstimateCents(d),
      costNote: low !== null ? "The lowest quote received so far." : "No quote yet: this is IDEEZA's estimate. Quotes give the real price.",
      quotes: { received: qs.filter((q) => q.status === "received").length, pending: qs.filter((q) => q.status === "pending").length },
      at: latest?.sentAt ?? d.updatedAt,
    });
  }
  for (const o of data.orders) {
    const status = orderStatusOf(o, now);
    const tab: HubTab = isHistory(status) ? "history" : "active";
    const r = requestOf(data, o.requestId);
    const files = r?.files ?? draftOf(data, o.draftId)?.files ?? [];
    rows[tab].push({
      tab,
      id: o.id,
      draftId: o.draftId,
      orderId: o.id,
      name: o.projectName,
      image: o.image,
      files,
      types: typesOf(o.parts, o.include, files),
      costCents: o.totalCents,
      costNote: status === "refunded" ? "What you paid. It came back to you as a refund." : status === "cancelled" ? "What you paid. It came back when the order was cancelled." : "What you paid, with shipping and tax.",
      status,
      quotes: null,
      copyLabel: o.copy?.label ?? null,
      at: o.paid.at,
      sample: !!o.sample,
    });
  }
  for (const k of Object.keys(rows) as HubTab[]) rows[k].sort((a, b) => b.at - a.at);
  return { rows, counts: { draft: rows.draft.length, quotes: rows.quotes.length, active: rows.active.length, history: rows.history.length } };
}

/** "02" — the tab count as the Figma writes it. */
export const countText = (n: number): string => String(n).padStart(2, "0");

// ─────────────────────────────── the bell (I06, I07) ───────────────────────────────

export type Notice = { id: string; title: string; body: string; href: string; at: number };

/** Ends a line with one full stop, even after a name that ends in one ("PrecisionCircuit Co."). */
const sentence = (s: string): string => (s.endsWith(".") ? s : `${s}.`);

/** Manufacturing notices (I06, F40: Quote and Order words; counts from the notices), newest first,
 *  each opening its place. Ids are stable, so read state can be kept by id. */
export function noticesOf(data: ManufacturingData, now: number): Notice[] {
  const out: Notice[] = [];
  for (const q of data.quotes) {
    const r = requestOf(data, q.requestId);
    if (!r) continue;
    const d = draftOf(data, r.draftId);
    const project = d?.projectName ?? "your project";
    const name = mfrName(q.manufacturerId);
    const status = quoteStatusOf(q, now);
    if (q.substitutes.length && !q.partsReviewed && !q.partsDeclined && status === "received" && q.receivedAt !== undefined)
      out.push({
        id: `parts:${q.id}`,
        title: "Parts Review Required",
        body: `${name} can't get some parts for ${project} and suggests others. Accept or decline them to continue.`,
        href: quotesHref(r.draftId),
        at: q.receivedAt,
      });
    // U27: each quote received and each revision.
    q.events.forEach((e, i) => {
      if (e.kind === "received")
        out.push({ id: `received:${q.id}:${i}`, title: "Quote Received", body: sentence(`${name} sent a quote for ${project}${e.note ? `: ${e.note}` : ""}`), href: quotesHref(r.draftId), at: e.at });
      if (e.kind === "revised")
        out.push({ id: `revised:${q.id}:${i}`, title: "Quote Revised", body: sentence(`${name} sent a revised quote for ${project}${e.note ? `: ${e.note}` : ""}`), href: quotesHref(r.draftId), at: e.at });
    });
    if (status === "declined") {
      const at = [...q.events].reverse().find((e) => e.kind === "declined")?.at ?? r.sentAt;
      out.push({ id: `declined:${q.id}`, title: "Quote Declined", body: `${name} declined your quote request for ${project}. You can see why and ask another manufacturer.`, href: quotesHref(r.draftId), at });
    }
    if (status === "expired") {
      const at = q.validUntil ?? [...q.events].reverse().find((e) => e.kind === "expired")?.at ?? r.sentAt;
      out.push({ id: `expired:${q.id}`, title: "Quote Request Expired", body: `${name}'s quote for ${project} has expired. Re-Request it to get a fresh one.`, href: quotesHref(r.draftId), at });
    }
  }
  for (const o of data.orders) {
    const name = mfrName(o.manufacturerId);
    const step = currentStepOf(o, now);
    const status = orderStatusOf(o, now);
    out.push({ id: `confirmed:${o.id}`, title: "Order Confirmed", body: sentence(`${o.id} for ${o.projectName} is paid and sent to ${name}`), href: orderHref(o.id), at: o.stepAt[0] });
    if (step >= 1) out.push({ id: `started:${o.id}`, title: "Production Started", body: sentence(`${name} started making ${o.projectName}`), href: orderHref(o.id, "progress"), at: o.stepAt[1] });
    if (step >= 6)
      out.push({
        id: `delivered:${o.id}`,
        title: "Delivered",
        body: `${o.projectName} was delivered.${status === "delivered" ? " Confirm the delivery to release the payment." : ""}`,
        href: orderHref(o.id),
        at: o.stepAt[6],
      });
    // U27, U23: shipped, a cancel agreed, a refund answered, a dispute, the money released, and
    // the reminder before the money goes by itself.
    if (step >= 5) {
      const t = o.tracking;
      out.push({ id: `shipped:${o.id}`, title: "Shipped", body: sentence(`${o.projectName} (${o.id}) shipped${t ? ` with ${t.carrier}. Tracking number ${t.number}` : ""}`), href: orderHref(o.id), at: o.stepAt[5] });
    }
    // U28: the manufacturer's question, while it waits for you.
    if (o.question && !o.question.answer && o.question.at <= now && status === "needs_answer")
      out.push({
        id: `question:${o.id}`,
        title: "Needs your answer",
        body: sentence(`${name} asked a question about ${o.projectName} (${o.id}). Production waits for your answer`),
        href: `/messages/new?to=${encodeURIComponent(manufacturerPersonId(o.manufacturerId))}&rfq=${encodeURIComponent(o.draftId)}`,
        at: o.question.at,
      });
    // U24: a Change address agreed.
    if (o.addressChange && o.addressChange.answerAt <= now)
      out.push({ id: `address:${o.id}`, title: "Address Changed", body: sentence(`${name} agreed. ${o.id} now ships to ${addressText(o.addressChange.to)}`), href: orderHref(o.id), at: o.addressChange.answerAt });
    if (o.cancel?.agreed)
      out.push({ id: `cancelled:${o.id}`, title: "Order Cancelled", body: sentence(`${name} agreed to cancel ${o.id}. The ${usd(o.totalCents)} you paid comes back to you`), href: orderHref(o.id), at: o.cancel.answerAt });
    if (o.refund?.outcome === "refunded")
      out.push({ id: `refunded:${o.id}`, title: "Refund Approved", body: sentence(`${name} agreed. ${usd(o.refund.cents)} for ${o.id} comes back to you`), href: orderHref(o.id), at: o.refund.answerAt });
    if (o.refund?.outcome === "refused")
      out.push({ id: `refused:${o.id}`, title: "Refund Refused", body: sentence(`${name} didn't agree to refund ${usd(o.refund.cents)} for ${o.id}. IDEEZA holds the money until the dispute is decided`), href: orderHref(o.id), at: o.refund.answerAt });
    if (o.dispute) {
      const d = o.dispute;
      out.push({ id: `dispute:${o.id}`, title: "Dispute Opened", body: sentence(`Case ${d.caseId} for ${o.id}: ${usd(d.cents)} for "${d.reason}". IDEEZA's case manager has written to you both`), href: disputeHref(o.id), at: d.openedAt });
      // Owner 2026-11-30 (dispute.ts): each time it's your turn, and how the case ended.
      const lastIdeeza = [...d.messages].reverse().find((x) => x.author === "ideeza");
      const stage = stageOf(d);
      if ((stage === "you" || (stage === "lawyer" && !d.lawyer?.you)) && lastIdeeza)
        out.push({ id: `dispute-turn:${o.id}:${lastIdeeza.id}`, title: "Your Answer Needed", body: sentence(stage === "lawyer" ? `Case ${d.caseId}: do you agree to share the lawyer's fee?` : `Case ${d.caseId}: ${name} disagrees. Do you agree?`), href: disputeHref(o.id), at: lastIdeeza.at });
      if (d.outcome) {
        const words = { refunded: `${name} agreed: ${usd(d.cents)} is refunded to you`, released: "You agreed: the case is closed", court: "The case goes to an international court", dismissed: "The dispute was dismissed" }[d.outcome.kind];
        out.push({ id: `dispute-end:${o.id}`, title: d.outcome.kind === "court" ? "Dispute Goes to Court" : "Dispute Closed", body: sentence(`Case ${d.caseId}: ${words}`), href: disputeHref(o.id), at: d.outcome.at });
      }
    }
    const deliveredAt = step >= 6 ? o.stepAt[6] : null;
    if (status === "completed") {
      const at = releasedAtOf(o, deliveredAt);
      if (at !== null) out.push({ id: `released:${o.id}`, title: "Payment Released", body: sentence(`${usd(o.totalCents)} for ${o.id} went to ${name}. The order is Completed`), href: orderHref(o.id), at });
    }
    if (status === "delivered" && deliveredAt !== null)
      out.push({
        id: `confirm-by:${o.id}`,
        title: "Confirm Delivery",
        body: `Confirm or report a problem by ${shortDate(releaseAtOf(deliveredAt))}. After that, ${usd(o.totalCents)} goes to ${sentence(name)}`,
        href: orderHref(o.id),
        at: confirmByOf(deliveredAt),
      });
  }
  return out.filter((n) => n.at <= now).sort((a, b) => b.at - a.at);
}

// ─────────────────────────────── a part looked at (UX study U10) ───────────────────────────────

/** A part's spec page was saved or passed with Next: PCB Details' Next then names the next part
 *  not looked at yet. Nothing changes when it is already marked. */
export function markReviewed(data: ManufacturingData, draftId: string, partId: string, now: number): Change {
  return withDraft(
    data,
    draftId,
    (d) => {
      if (!d.parts.some((p) => p.id === partId)) return refuse("This part isn't in the draft any more.");
      return d.reviewed?.includes(partId) ? d : { ...d, reviewed: [...(d.reviewed ?? []), partId] };
    },
    now,
  );
}
