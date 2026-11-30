// ONE price model for Send to Manufacture (F3, D7, D8), so every number on every screen is
// computed from the same lines and adds up:
// 1. Before any quote: IDEEZA's estimate (labelled Estimate in the UI) from a small sample price
//    table (Prototype only). Each priced choice is a Charge Details line; every line reacts to the
//    choice and to the quantity (F13). A line is worked out per unit in whole cents and multiplied
//    by the quantity, so Charge Details' Calculated Price, Per Unit × quantity and Grand Total are
//    always the same number. Per order costs (set-up, a stencil) are spread over the quantity, so
//    the per-unit price falls as the quantity grows.
// 2. A manufacturer's quote: the estimate of what you asked it to do (the request's services) ×
//    its cost factor, a credit for parts it doesn't supply and the price of the substitutes it
//    suggests, and a counter amount once it revises (Grand Total = base − missing + substitutes +
//    counter, E12).
// 3. Checkout: the Order Summary built from the quote (F06).
// Pure, relative imports only.

import { coinAmount } from "../create/credit-pricing";
import { STENCIL_SIZES, TAX_PCT, buildTimeCents, materialsOf, type BuildTimeId } from "./catalog";
import type { Manufacturer } from "./manufacturers";
import type { BomLine, Draft, DraftPart, PartKind, PcbSpec, PrintSpec, QuotePrice, QuoteRequest, ServiceId, SummaryLine, Substitute } from "./types";

/** What a line prices: the bare board, the parts, the assembly work, a stencil, a printed part. */
export type ChargeKind = "board" | "components" | "assembly" | "stencil" | "print";

/** One Charge Details line, for the whole quantity. `cents` null shows "-" (nothing to charge,
 *  e.g. no through-hole parts to hand-solder). `grouped` lines sit in the "Economic PCBA Price"
 *  group (B32). */
export type ChargeLine = { label: string; cents: number | null; kind: ChargeKind; grouped: boolean; note?: string };

// ─────────────────────────────── the sample table (Prototype only) ───────────────────────────────

/** Cents per cm² of board, by layer count. */
const LAYER_RATE: Record<number, number> = { 1: 1.2, 2: 1.6, 4: 3.4, 6: 5.2 };
/** Engineering set-up per order, by layer count. */
const LAYER_SETUP: Record<number, number> = { 1: 500, 2: 500, 4: 2500, 6: 4500 };
const MATERIAL_FACTOR: Record<string, number> = { "FR-4": 1, Flex: 2.6, Aluminum: 1.5, Rogers: 3.8, "PTFE Teflon": 5 };
const THICKNESS_FACTOR: Record<string, number> = { "0.4mm": 1.1, "0.6mm": 1.05, "0.8mm": 1.05, "1.0mm": 1, "1.2mm": 1, "1.6mm": 1, "2.0mm": 1.15 };
const PRODUCT_TYPE_FACTOR: Record<string, number> = { "Industrial/Consumer electronics": 1, Aerospace: 1.3, Medical: 1.2 };
/** Cents per cm² a choice adds to the board. */
const FINISH_RATE: Record<string, number> = { "HASL(with lead)": 0, "LeadFree HASL": 0.15, ENIG: 0.9 };
const VIA_RATE: Record<string, number> = { Tented: 0, Untented: 0, Plugged: 0.3, "Epoxy Filled & Capped": 1.5 };
const MATERIAL_TYPE_RATE: Record<string, number> = { "FR4 TG135": 0, "KB6164 - TG135": 0, "Nan Ya NP-140F": 0.05, "S1141 TG140": 0.2, "S1000H TG155": 0.5 };
const COPPER_RATE: Record<string, number> = { "1 oz": 0, "2 oz": 0.8 };
const MIN_VIA_RATE: Record<string, number> = { "0.3mm/(0.4/0.45mm)": 0, "0.25mm/(0.35/0.4mm)": 0.2, "0.2mm/(0.3/0.35mm)": 0.5, "0.15mm/(0.25/0.3mm)": 1 };
const COLOR_RATE: Record<string, number> = { Green: 0, Black: 0.1, White: 0.1, Purple: 0.2, Yellow: 0.2, Red: 0.2 };
const MARK_CENTS: Record<string, number> = { "Remove Mark": 0, "Order Number": 0, "Order Number(Specify Position)": 5, "2D barcode (Serial Number)": 10 };
/** Cents per cm³ of printed material, by technology. */
const PRINT_RATE: Record<string, number> = {
  "SLA (Resin)": 25,
  "MJF (Nylon)": 20,
  "SLM (Metal)": 180,
  "FDM (Plastic)": 8,
  "SLS (Nylon)": 22,
  "WJP (Resin)": 45,
  "BJ (Metal)": 120,
};
/** Advanced Options that cost: per unit, or per order. */
const ADVANCED_CENTS: Record<string, Record<string, { unit?: number; order?: number }>> = {
  "Bake Components": { Yes: { unit: 10 } },
  "Photo Confirmation": { Yes: { order: 200 } },
  "Board Cleaning": { Yes: { unit: 15 } },
  "Conformal Coating (cleaning included)": { "Yes (Top)": { unit: 40 }, "Yes (Both sides)": { unit: 70 } },
  "Special stencil": { "Step stencil": { order: 1500 }, "Nano-coated stencil": { order: 2000 } },
  Packaging: { "Antistatic bag": { unit: 3 }, Tray: { unit: 8 } },
  "Depanel boards & edge rail before delivery": { Yes: { unit: 5 } },
  "Flying Probe Test": { Yes: { unit: 30 } },
  "Function test": { Yes: { unit: 50 } },
};
/** A board's testing service, per unit. */
const TESTING_CENTS = 30;

/** Bigger runs cost less per unit. */
export function volumeFactor(qty: number): number {
  if (qty >= 1000) return 0.55;
  if (qty >= 500) return 0.65;
  if (qty >= 100) return 0.8;
  if (qty >= 50) return 0.9;
  return 1;
}

const q1 = (qty: number) => Math.max(1, Math.floor(qty) || 1);
/** A per-order cost spread over the quantity, in whole cents per unit. */
const spread = (orderCents: number, qty: number) => (orderCents > 0 ? Math.ceil(orderCents / q1(qty)) : 0);
const areaOf = (spec: Pick<PcbSpec, "widthMm" | "heightMm">) => Math.max(1, (spec.widthMm * spec.heightMm) / 100);

// ─────────────────────────────── parts (BOM) ───────────────────────────────

const THT = /^(J|SW|BT|K|PS|H|M)\d/;
const PASSIVE = /^(R|C|L|FB)\d/;

/** A part's sample unit price by what its reference says it is, at `units` bought. */
export function bomLineCents(line: Pick<BomLine, "ref">, units: number): number {
  const ref = line.ref.toUpperCase();
  const base = PASSIVE.test(ref)
    ? 1
    : /^D\d/.test(ref)
      ? 3
      : /^Q\d/.test(ref)
        ? 6
        : /^U\d/.test(ref)
          ? 150
          : /^J\d/.test(ref)
            ? 30
            : /^SW\d/.test(ref)
              ? 20
              : /^Y\d/.test(ref)
                ? 25
                : /^BT\d/.test(ref)
                  ? 80
                  : /^M\d/.test(ref)
                    ? 250
                    : 50;
  const off = units >= 1000 ? 0.7 : units >= 100 ? 0.85 : 1;
  return Math.max(1, Math.round(base * off));
}

const bomUnits = (bom: readonly BomLine[], pred: (l: BomLine) => boolean) => bom.filter(pred).reduce((s, l) => s + Math.max(0, l.qty), 0);

// ─────────────────────────────── a board (B32) ───────────────────────────────

type UnitLine = { label: string; unit: number | null; kind: ChargeKind; grouped: boolean; always?: boolean; note?: string };

function pcbUnitLines(spec: PcbSpec, qty: number, bom?: readonly BomLine[]): UnitLine[] {
  const n = q1(qty);
  const area = areaOf(spec);
  const d = volumeFactor(n);
  const layers = LAYER_RATE[spec.layers] ? spec.layers : 2;
  const factor = (MATERIAL_FACTOR[spec.baseMaterial] ?? 1) * (THICKNESS_FACTOR[spec.thickness] ?? 1) * (PRODUCT_TYPE_FACTOR[spec.productType] ?? 1);
  const perArea = (rate: number | undefined) => Math.round(area * (rate ?? 0) * d);
  const board = (label: string, unit: number, always = false): UnitLine => ({ label, unit, kind: "board", grouped: false, always });

  const lines: UnitLine[] = [
    board(`Bare board (${spec.layers} ${spec.layers === 1 ? "layer" : "layers"})`, Math.round(area * LAYER_RATE[layers] * factor * d) + spread(LAYER_SETUP[layers], n), true),
    board("Via Covering", perArea(VIA_RATE[spec.viaCovering]), true),
    board("Surface Finish", perArea(FINISH_RATE[spec.surfaceFinish]), true),
    board("Different Design", spread(Math.max(0, spec.differentDesign - 1) * 200, n)),
    board("Delivery Format", spec.deliveryFormat === "Panel by Manufacturer" ? spread(300, n) : 0),
    board("PCB Color", perArea(COLOR_RATE[spec.color])),
    board("Material Type", perArea(MATERIAL_TYPE_RATE[spec.materialType])),
    board("Outer Copper Weight", perArea(COPPER_RATE[spec.outerCopper])),
    board("Min via hole size", perArea(MIN_VIA_RATE[spec.minVia])),
    board("Board Outline Tolerance", spec.outlineTolerance === "±0.1mm(Precision)" ? perArea(0.3) : 0),
    board("Confirm Production file", spec.confirmFile ? spread(100, n) : 0),
    board("Mark on PCB", MARK_CENTS[spec.markOnPcb] ?? 0),
    board("Gold Fingers", spec.goldFingers ? 80 : 0),
    board("Castellated Holes", spec.castellated ? 90 : 0),
    board("Blind Slots", spec.blindSlots ? 40 : 0),
    board("Humidity Indicator Card", spec.humidityCard ? 5 : 0),
  ];

  const a = spec.assembly;
  if (a) {
    const parts = bom ?? [];
    const g = (label: string, unit: number | null, kind: ChargeKind = "assembly", always = true): UnitLine => ({ label, unit, kind, grouped: true, always });
    // UX study U3: the parts are paid for only when the manufacturer buys them; By Customer posts
    // them, so the line shows "You send the parts" and charges nothing.
    const byYou = a.partsSelection === "By Customer";
    const components = byYou ? null : parts.length ? parts.reduce((s, l) => s + Math.max(0, l.qty) * bomLineCents(l, Math.max(0, l.qty) * n), 0) : null;
    const extended = parts.filter((l) => !PASSIVE.test(l.ref) && !THT.test(l.ref)).length;
    const smt = parts.length ? bomUnits(parts, (l) => !THT.test(l.ref)) : 20;
    const tht = bomUnits(parts, (l) => THT.test(l.ref));
    const standard = a.pcbaType === "Standard";
    lines.push(
      { ...g("Components", components, "components"), ...(byYou ? { note: "You send the parts" } : null) },
      g("Extended components fee", extended ? spread(extended * 300, n) : null),
      g("SMT Assembly", Math.round(smt * 1.5) + spread(standard ? 2500 : 800, n)),
      g("Hand-soldering labor fee", tht ? tht * 25 : null),
      g("Manual Assembly", standard ? 50 : null),
    );
    const storage = (a.stencilStorage ? 100 : 0) + (a.fixtureStorage ? 100 : 0);
    if (storage) lines.push(g("Stencil & fixture storage", spread(storage, n), "assembly", false));
    if (a.confirmPlacement) lines.push(g("Confirm Parts Placement", spread(100, n), "assembly", false));
    for (const [label, value] of Object.entries(a.advanced)) {
      const c = ADVANCED_CENTS[label]?.[value];
      if (c) lines.push(g(label, (c.unit ?? 0) + spread(c.order ?? 0, n), "assembly", false));
    }
  }

  const s = spec.stencil;
  if (s) {
    const size =
      s.size.kind === "standard"
        ? (STENCIL_SIZES.find((x) => x.id === (s.size as { id: string }).id) ?? STENCIL_SIZES[0]).cents
        : Math.max(711, Math.round(((s.size.widthMm * s.size.heightMm) / (380 * 280)) * 711));
    const sheets = s.side === "Top + Bottom(On Separate Stencils)" ? 2 : 1;
    const each = size * sheets + (s.framework ? 500 : 0) + (s.stepStencil ? 1500 : 0) + (s.engrave ? 100 : 0);
    lines.push({ label: "Stencil", unit: spread(each * Math.max(1, s.qty), n), kind: "stencil", grouped: false, always: true });
  }
  return lines.filter((l) => l.always || (l.unit ?? 0) > 0);
}

const toCharge = (lines: UnitLine[], qty: number): ChargeLine[] =>
  lines.map((l) => ({ label: l.label, cents: l.unit === null ? null : l.unit * q1(qty), kind: l.kind, grouped: l.grouped, ...(l.note ? { note: l.note } : null) }));
const unitSum = (lines: UnitLine[]) => lines.reduce((s, l) => s + (l.unit ?? 0), 0);

/** Charge Details for a board at a quantity (B32): a line per priced choice, the PCBA group
 *  lines when assembly is on, a Stencil line when the stencil is on. `bom` prices Components. */
export function pcbChargeLines(spec: PcbSpec, qty: number, bom?: readonly BomLine[]): ChargeLine[] {
  return toCharge(pcbUnitLines(spec, qty, bom), qty);
}
/** A board's Per Unit at a quantity. */
export function pcbUnitCents(spec: PcbSpec, qty: number, bom?: readonly BomLine[]): number {
  return unitSum(pcbUnitLines(spec, qty, bom));
}
/** The group's heading: "Economic PCBA Price" or "Standard PCBA Price". */
export const pcbaGroupLabel = (spec: PcbSpec): string => `${spec.assembly?.pcbaType ?? "Economic"} PCBA Price`;

// ─────────────────────────────── a 3D part (C11) ───────────────────────────────

const DEFAULT_SIZE = { l: 80, w: 60, h: 30 };

function printUnitLines(print: PrintSpec, sizeMm: { l: number; w: number; h: number } | undefined, qty: number): UnitLine[] {
  const n = q1(qty);
  const s = sizeMm ?? DEFAULT_SIZE;
  // A shell 2 mm thick: its surface (cm²) × 0.2 cm.
  const volumeCm3 = Math.max(1, ((2 * (s.l * s.w + s.l * s.h + s.w * s.h)) / 100) * 0.2);
  const index = Math.max(0, materialsOf(print.technology).indexOf(print.material));
  const rate = (PRINT_RATE[print.technology] ?? 25) * (1 + 0.05 * index);
  const material = Math.round(volumeCm3 * rate * volumeFactor(n)) + spread(300, n);
  const finish = print.surfaceFinish ? Math.max(50, Math.round(material * 0.2)) : 0;
  return [
    { label: "Material", unit: material, kind: "print", grouped: false, always: true },
    { label: "Surface Finish", unit: finish, kind: "print", grouped: false, always: true },
  ];
}

/** Charge Details for a 3D part (C11): Material and Surface Finish, for the whole quantity. */
export function printChargeLines(print: PrintSpec, sizeMm: { l: number; w: number; h: number } | undefined, qty: number): ChargeLine[] {
  return toCharge(printUnitLines(print, sizeMm, qty), qty);
}
export function printUnitCents(print: PrintSpec, sizeMm: { l: number; w: number; h: number } | undefined, qty: number): number {
  return unitSum(printUnitLines(print, sizeMm, qty));
}

// ─────────────────────────────── a draft (B04–B06, A07) ───────────────────────────────

/** A part's Charge Details lines, whichever kind it is. */
export function partChargeLines(part: DraftPart, qty: number): ChargeLine[] {
  if (part.kind === "pcb" && part.pcb) return pcbChargeLines(part.pcb, qty, part.bom);
  if (part.kind === "3d" && part.print) return printChargeLines(part.print, part.sizeMm, qty);
  return [];
}
/** A row's Per Unit (B04, B05). */
export function partUnitCents(part: DraftPart, qty: number): number {
  if (part.kind === "pcb" && part.pcb) return pcbUnitCents(part.pcb, qty, part.bom);
  if (part.kind === "3d" && part.print) return printUnitCents(part.print, part.sizeMm, qty);
  return 0;
}
/** What Charge Details lists (UX study U36): only the lines that add money; the choices left at
 *  their standard setting ($0.00) fold into one line "Standard options $0.00", so nobody reads a
 *  free line as the only free one. A "-" line (nothing to charge for it) stays. */
export const STANDARD_OPTIONS = "Standard options";
export function shownChargeLines(lines: readonly ChargeLine[]): ChargeLine[] {
  const paid = lines.filter((l) => l.cents !== 0);
  if (paid.length === lines.length) return [...paid];
  const first = paid.findIndex((l) => l.grouped || l.kind === "stencil");
  const standard: ChargeLine = { label: STANDARD_OPTIONS, cents: 0, kind: lines[0]?.kind ?? "board", grouped: false };
  return first < 0 ? [...paid, standard] : [...paid.slice(0, first), standard, ...paid.slice(first)];
}

/** Sum of lines (Calculated Price). */
export const chargeTotalCents = (lines: readonly ChargeLine[]): number => lines.reduce((s, l) => s + (l.cents ?? 0), 0);

/** A group's Grand Total (B06): Per Unit × quantity of each of its rows, ticked or not. */
export function groupTotalCents(draft: Pick<Draft, "parts" | "quantity">, kind: PartKind): number {
  return draft.parts.filter((p) => p.kind === kind).reduce((s, p) => s + partUnitCents(p, draft.quantity) * q1(draft.quantity), 0);
}
/** The draft's estimate: the ticked groups (A07's "IDEEZA estimate"). */
export function draftEstimateCents(draft: Pick<Draft, "parts" | "quantity" | "include">): number {
  return (["pcb", "3d"] as const).filter((k) => draft.include[k]).reduce((s, k) => s + groupTotalCents(draft, k), 0);
}

// ─────────────────────────────── services (D12) ───────────────────────────────

/** What a request ticks by default, matching the spec (D12): fabrication for boards, parts
 *  sourcing and assembly when a board has assembly on, 3D printing for 3D parts, a stencil when a
 *  board orders one, testing for boards (every board has its electrical test). */
export function servicesOf(parts: readonly DraftPart[], include: Readonly<Record<PartKind, boolean>>): Record<ServiceId, boolean> {
  const boards = include.pcb ? parts.filter((p) => p.kind === "pcb" && p.pcb) : [];
  const prints = include["3d"] ? parts.filter((p) => p.kind === "3d") : [];
  const assembly = boards.some((p) => p.pcb!.assembly);
  return {
    fabrication: boards.length > 0,
    // U3: parts sourcing only when the manufacturer buys the parts (rules.partsForServices reads
    // the tick back as Parts Selection, so the two agree).
    sourcing: boards.some((p) => p.pcb!.assembly?.partsSelection === "By Manufacturer"),
    assembly,
    printing: prints.length > 0,
    stencil: boards.some((p) => p.pcb!.stencil),
    testing: boards.length > 0,
  };
}

const SERVICE_OF_KIND: Record<ChargeKind, ServiceId> = {
  board: "fabrication",
  components: "sourcing",
  assembly: "assembly",
  stencil: "stencil",
  print: "printing",
};

/** IDEEZA's estimate of what a request asks, at a volume: each included part's lines whose
 *  service is ticked, plus testing for each board. */
export function requestEstimateCents(
  parts: readonly DraftPart[],
  include: Readonly<Record<PartKind, boolean>>,
  services: Readonly<Record<ServiceId, boolean>>,
  volume: number,
): number {
  let sum = 0;
  for (const p of parts) {
    if (!include[p.kind]) continue;
    for (const l of partChargeLines(p, volume)) if (services[SERVICE_OF_KIND[l.kind]]) sum += l.cents ?? 0;
    if (p.kind === "pcb" && services.testing) sum += TESTING_CENTS * q1(volume);
  }
  return sum;
}

/** EST. COST on a manufacturer's card (D05): the draft's default request at its factor. */
export function manufacturerEstimateCents(m: Pick<Manufacturer, "costFactor">, draft: Pick<Draft, "parts" | "include" | "quantity">): number {
  return Math.round(requestEstimateCents(draft.parts, draft.include, servicesOf(draft.parts, draft.include), draft.quantity) * m.costFactor);
}

// ─────────────────────────────── a quote (E12) ───────────────────────────────

function bomLineOf(parts: readonly DraftPart[], ref: string): BomLine | null {
  for (const p of parts) for (const l of p.bom ?? []) if (l.ref === ref) return l;
  return null;
}

/** A manufacturer's price for one volume. The credit and the substitutes only appear with
 *  substitutes; the counter is 0 until a revision. */
export function quotePriceFor(
  m: Pick<Manufacturer, "costFactor">,
  request: Pick<QuoteRequest, "parts" | "include" | "services">,
  volume: number,
  substitutes: readonly Substitute[] = [],
): QuotePrice {
  const v = q1(volume);
  const baseCents = wholeUnits(requestEstimateCents(request.parts, request.include, request.services, v) * m.costFactor, v);
  let missingCreditCents = 0;
  let substituteCents = 0;
  for (const s of substitutes) {
    const line = bomLineOf(request.parts, s.ref);
    const perBoard = Math.max(1, line?.qty ?? 1);
    substituteCents += s.suggested.priceCents * perBoard * v;
    missingCreditCents += line ? bomLineCents(line, perBoard * v) * perBoard * v : Math.round(s.suggested.priceCents * 0.8) * v;
  }
  return { volume: v, baseCents, missingCreditCents, substituteCents, counterCents: 0 };
}

/** An amount for `volume` units rounded to a whole cent per unit, so a quote's unit price times its
 *  quantity is exactly its total (the chat card's "Unit price" × "Qty" = "Total", F38). */
export function wholeUnits(cents: number, volume: number): number {
  const v = Math.max(1, Math.round(volume));
  return Math.round(cents / v) * v;
}

/** Grand Total = base − missing + substitutes + counter. */
export const quoteTotalCents = (p: QuotePrice): number => p.baseCents - p.missingCreditCents + p.substituteCents + p.counterCents;

// ─────────────────────────────── checkout (F05–F14) ───────────────────────────────

/** "PCB fabrication + assembly + 3D printing" — the summary's first line follows the services. */
export function servicesWords(services: Readonly<Record<ServiceId, boolean>>): string {
  const words = [
    services.fabrication && "PCB fabrication",
    services.assembly && "assembly",
    services.printing && "3D printing",
    services.stencil && "stencil",
    services.testing && "testing",
  ].filter((w): w is string => !!w);
  if (!words.length) return "Manufacturing";
  const text = words.join(" + ");
  return text[0].toUpperCase() + text.slice(1);
}

export type SummaryInput = {
  price: QuotePrice;
  services: Readonly<Record<ServiceId, boolean>>;
  buildTime: BuildTimeId;
  /** The method picked; null before one is (no shipping line yet). */
  shipping: { name: string; cents: number } | null;
  coupon: { code: string; cents: number } | null;
};
export type Summary = { lines: SummaryLine[]; taxCents: number; totalCents: number };

/** The Order Summary (F06): the quote's lines, Expedite only when 24 Hours is picked (F24),
 *  Shipping, Tax (8.75 %) on goods + shipping as the Figma's sum, the coupon lowering the Total
 *  (F25). `lines` hold every line but Total; they add up to `totalCents`. */
export function summaryOf({ price, services, buildTime, shipping, coupon }: SummaryInput): Summary {
  const lines: SummaryLine[] = [{ label: `${servicesWords(services)} (${price.volume.toLocaleString("en-US")} pcs)`, cents: price.baseCents }];
  if (price.missingCreditCents) lines.push({ label: "Parts not supplied (credit)", cents: -price.missingCreditCents });
  if (price.substituteCents) lines.push({ label: "Substitute parts", cents: price.substituteCents });
  if (price.counterCents) lines.push({ label: "Counter Price", cents: price.counterCents });
  const expedite = buildTimeCents(buildTime);
  if (expedite) lines.push({ label: "Expedite", cents: expedite });
  if (shipping) lines.push({ label: `Shipping (${shipping.name})`, cents: shipping.cents });
  const taxable = lines.reduce((s, l) => s + l.cents, 0);
  const taxCents = Math.round((taxable * TAX_PCT) / 100);
  lines.push({ label: `Tax (${TAX_PCT}%)`, cents: taxCents });
  if (coupon) lines.push({ label: "Coupon Applied", cents: -Math.min(coupon.cents, taxable + taxCents) });
  return { lines, taxCents, totalCents: lines.reduce((s, l) => s + l.cents, 0) };
}

/** Product Weight (F07): the boards (FR-4 ≈ 1.9 g/cm³) with their parts and the printed parts
 *  (≈ 1.2 g/cm³), for the whole quantity, in kg with two decimals. */
export function weightKgOf(parts: readonly DraftPart[], include: Readonly<Record<PartKind, boolean>>, qty: number): number {
  let grams = 0;
  for (const p of parts) {
    if (!include[p.kind]) continue;
    if (p.kind === "pcb" && p.pcb) {
      grams += areaOf(p.pcb) * (parseFloat(p.pcb.thickness) || 1.6) * 0.19;
      grams += (p.bom ?? []).reduce((s, l) => s + Math.max(0, l.qty), 0) * 0.5;
    } else if (p.kind === "3d") {
      const s = p.sizeMm ?? DEFAULT_SIZE;
      grams += ((2 * (s.l * s.w + s.l * s.h + s.w * s.h)) / 100) * 0.2 * 1.2;
    }
  }
  // 5 % for packing; grams → kg, two decimals.
  return Math.round((grams * q1(qty) * 1.05) / 10) / 100;
}

/** What a payment is in a coin (F18): USDT one for one, IDZ at the one IDZ price. */
export const coinAmountOf = (cents: number, coin: "USDT" | "IDZ"): number => coinAmount(cents / 100, coin);
