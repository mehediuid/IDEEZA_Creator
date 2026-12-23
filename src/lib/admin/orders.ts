// Users › Orders (Figma Super Admin V2 › Orders, 1248:21445).
//
// Every manufacturing order a creator has placed, one row each: who ordered it, the product and what
// the order makes (PCB · Code · 3D, the creator side's "Type Included"), the manufacturer, the budget,
// the quantity and how it stands. The admin can open an order and flag or report one that is being
// made: it goes on hold with its progress, and is closed for good 30 days later unless the admin
// resumes it (the Figma's warning). A hold pauses the order, so a resumed order arrives that many days
// later.
//
// Prototype only: the orders are samples, made from the sample products on Innovations (their real
// parts lists) and the sample manufacturers of Send to Manufacture, by the eight sample creators; what
// the admin does is kept in this browser (ideeza:admin:orders). Every figure is worked out from the
// order's own number, never at random, so the page reads the same on every visit.
//
// Fixed from the Figma (owner 2026-12-17 "order er flow"; the decisions are in HANDOFF):
// - The type names are the creator side's (PCB · Code · 3D), not "Code · Cover · PCB".
// - Budget is a sort (low to high, high to low) beside Newest first, as its two choices are.
// - Only an order being made can be flagged; a flag puts it on hold, and an order on hold can be
//   resumed. A completed order has nothing left to hold.
// - The flag reasons are the Figma's, "Duplicate or Fake Accounts" said of an order.
// - The parts are the product's own, with how many of each; the Figma's ✕ on a part is left out (an
//   admin doesn't change what a creator ordered).
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { PROJECTS } from "../feed";
import { SAMPLE_POSTS } from "../innovations/sample-posts";
import { MANUFACTURERS, placeOf, type Manufacturer } from "../manufacturing/manufacturers";
import { unit } from "./dashboard-data";
import { SAMPLE_ANCHOR, SAMPLE_RESTRICTED } from "./sample-day";
import { dayWords, emailOf } from "./words";

export { dayWords };

/** An order on hold is closed for good this many days after it was flagged (the Figma's warning). */
export const HOLD_DAYS = 30;

/** What an order makes: the creator side's "Type Included" (manufacturing rules TypeIcon). */
export type OrderType = "pcb" | "code" | "3d";
export const ORDER_TYPES: readonly OrderType[] = ["pcb", "code", "3d"];
export const TYPE_WORD: Record<OrderType, string> = { pcb: "PCB", code: "Code", "3d": "3D" };

export type OrderStatus = "in_progress" | "completed" | "disputed" | "held" | "closed";
export const ORDER_STATUSES: readonly OrderStatus[] = ["in_progress", "completed", "disputed", "held", "closed"];
export const STATUS_WORD: Record<OrderStatus, string> = { in_progress: "In progress", completed: "Completed", disputed: "Disputed", held: "On hold", closed: "Closed" };

/** A dispute on a delivered order (Service Provider › Dispute List): while it is open the order is
 *  Disputed, as the creator side has it; once resolved it is Completed again. */
export type OrderCase = { caseId: string; open: boolean };

/** The Figma's eight reasons, in its order; the second said of an order. */
export const FLAG_REASONS = [
  ["terms", "Violation of the Terms of Service"],
  ["fake", "Duplicate or fake order"],
  ["security", "Security reasons"],
  ["contract", "Contract termination"],
  ["billing", "Billing issues"],
  ["misuse", "Misuse of platform features"],
  ["expired", "Expired trial or subscription ended"],
  ["other", "Other"],
] as const;
export type FlagReason = (typeof FLAG_REASONS)[number][0];
export const FLAG_REASON_WORD = Object.fromEntries(FLAG_REASONS) as Record<FlagReason, string>;
export const OTHER_REASON_MAX = 300;

// ── What the admin did, kept in this browser ─────────────────────────────────

/** A row's change: flagged (on hold since that day), or going again after a hold. `pausedDays` adds up
 *  every day the order was on hold, so it arrives that much later. */
export type OrderChange =
  | { status: "held"; heldOn: DayKey; reasons: FlagReason[]; other: string; pausedDays: number }
  | { status: "active"; pausedDays: number };

export type AdminOrdersStore = { v: 1; changes: Record<string, OrderChange> };
export const EMPTY_ORDERS: AdminOrdersStore = { v: 1, changes: {} };
export const ORDERS_KEY = "ideeza:admin:orders";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isReason = (r: unknown): r is FlagReason => typeof r === "string" && FLAG_REASONS.some(([k]) => k === r);

/** A stored record read back; anything that isn't one reads as nothing done. */
export function ordersStoreOf(raw: unknown): AdminOrdersStore {
  if (!raw || typeof raw !== "object") return EMPTY_ORDERS;
  const src = (raw as { changes?: unknown }).changes;
  if (!src || typeof src !== "object") return EMPTY_ORDERS;
  const changes: Record<string, OrderChange> = {};
  for (const [id, c] of Object.entries(src as Record<string, unknown>)) {
    if (!c || typeof c !== "object") continue;
    const o = c as Record<string, unknown>;
    const paused = typeof o.pausedDays === "number" && Number.isFinite(o.pausedDays) && o.pausedDays >= 0 ? Math.round(o.pausedDays) : 0;
    if (o.status === "held" && typeof o.heldOn === "string" && DAY.test(o.heldOn) && Array.isArray(o.reasons)) {
      const reasons = o.reasons.filter(isReason);
      if (!reasons.length) continue;
      const other = typeof o.other === "string" ? o.other.slice(0, OTHER_REASON_MAX) : "";
      changes[id] = { status: "held", heldOn: o.heldOn, reasons, other, pausedDays: paused };
    } else if (o.status === "active") {
      changes[id] = { status: "active", pausedDays: paused };
    }
  }
  return Object.keys(changes).length ? { v: 1, changes } : EMPTY_ORDERS;
}

// ── The orders ───────────────────────────────────────────────────────────────

export type OrderPart = { name: string; qty: number; kind: "pcb" | "3d" };

export type AdminOrder = {
  /** "ORD-103140". */
  id: string;
  user: { id: string; name: string; initials: string; color: string; email: string };
  product: { name: string; summary: string; image: string | null; project: string };
  provider: { id: string; name: string; initials: string; tone: string; place: string };
  /** What the order makes, in PCB · Code · 3D order. */
  types: OrderType[];
  /** The parts it makes: what goes on the board (PCB) and what is printed (3D), one of each kind ordered. */
  parts: OrderPart[];
  quantity: number;
  unitCents: number;
  budgetCents: number;
  placedOn: DayKey;
  /** When it arrives (or arrived), later by every day it was or is on hold. */
  dueOn: DayKey;
  pausedDays: number;
  status: OrderStatus;
  /** Its dispute, when a creator opened one after it was delivered. */
  dispute?: OrderCase;
  /** On hold, or closed after its 30 days on hold: when, why, and the day it closes. */
  hold?: { on: DayKey; closesOn: DayKey; reasons: FlagReason[]; other: string };
};

/** The day the sample orders count back from (the panel's sample day), so they read the same on every visit. */
const ANCHOR = SAMPLE_ANCHOR;
const COUNT = 40;
/** Shipping after the manufacturer's lead time (manufacturing's sample shipping). */
const SHIP_DAYS = 7;
const QUANTITIES = [5, 10, 20, 25, 50, 100, 250, 500];

// A part that is printed goes in the 3D module; what is soldered or fitted to the board goes in the PCB.
// Batteries, motors, screws, wheels, straps and other bought hardware are neither.
const PRINTED = /printed/i;
const OFF_BOARD =
  /screw|\bnut\b|bolt|standoff|insert|bearing|holder|\bpack\b|LiPo cell|Li-ion|\bcell\b|servo|motor|propeller|wheel|caster|magnet|strap|glove|tubing|manifold|tank|pump|speaker|enclosure|heatsink|power supply|coating|cable|lens|glass|foam|tape|band\b|lanyard|clip\b|gasket|spring/i;

type Candidate = { post: (typeof SAMPLE_POSTS)[number]; project: (typeof PROJECTS)[number]; product: (typeof SAMPLE_POSTS)[number]["products"][number] };

const CANDIDATES: Candidate[] = SAMPLE_POSTS.flatMap((post, i) => post.products.map((product) => ({ post, project: PROJECTS[i]!, product })));

/** Two orders the samples hold: one on hold for a billing problem, one closed after its 30 days. Each
 *  was flagged while it was being made (placed before, due after; every lead time is 11 days or more). */
const HOLD_SEEDS: { index: number; placedBack: number; heldBack: number; reasons: FlagReason[]; other: string }[] = [
  { index: 9, placedBack: 14, heldBack: 9, reasons: ["billing"], other: "" },
  { index: 15, placedBack: 48, heldBack: 41, reasons: ["fake", "other"], other: "The same order was placed twice from two accounts." },
];

const daysFrom = (a: DayKey, b: DayKey) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

function partsOfProduct(c: Candidate): { board: OrderPart[]; printed: OrderPart[] } {
  const board: OrderPart[] = [];
  const printed: OrderPart[] = [];
  for (const p of c.product.parts) {
    if (PRINTED.test(p.name)) printed.push({ name: p.name.replace(/,?\s*3D printed/i, "").trim(), qty: p.qty, kind: "3d" });
    else if (!OFF_BOARD.test(p.name)) board.push({ name: p.name, qty: p.qty, kind: "pcb" });
  }
  return { board, printed };
}

type Base = Omit<AdminOrder, "status" | "hold" | "dueOn" | "pausedDays"> & { baseDue: DayKey; seedHold?: (typeof HOLD_SEEDS)[number] };

// The product each order is for: one of its own while there are enough, never one of a restricted project.
const RESTRICTED: readonly string[] = Object.values(SAMPLE_RESTRICTED);
const PICKS: Candidate[] = (() => {
  const first = Array.from({ length: COUNT }, (_, i) => CANDIDATES[(i * 11 + 3) % CANDIDATES.length]!);
  const spare = CANDIDATES.filter((c) => !RESTRICTED.includes(c.project.id) && !first.includes(c));
  return first.map((c) => (RESTRICTED.includes(c.project.id) ? (spare.shift() ?? CANDIDATES[0]!) : c));
})();

function baseOf(i: number): Base {
  const c = PICKS[i]!;
  const id = `ORD-${103100 + (COUNT - i)}`;
  const { board, printed } = partsOfProduct(c);
  const u = unit(`${id}:types`);
  const all: OrderType[] = printed.length ? ["pcb", "code", "3d"] : ["pcb", "code"];
  const types: OrderType[] =
    u < 0.55 ? all : u < 0.8 ? ["pcb", "code"] : u < 0.9 || !printed.length ? ["pcb"] : ["3d"];
  // A manufacturer that can make it: boards made, assembled for the code to be flashed, a 3D printer for the case.
  const fits = MANUFACTURERS.filter(
    (m: Manufacturer) =>
      (!types.includes("pcb") || m.services.includes("fabrication")) &&
      (!types.includes("code") || m.services.includes("assembly")) &&
      (!types.includes("3d") || m.techs.length > 0),
  );
  const m = fits[Math.floor(unit(`${id}:maker`) * fits.length)]!;
  const quantity = Math.max(m.moq, QUANTITIES[Math.floor(unit(`${id}:qty`) * QUANTITIES.length)]!);
  const parts = [...(types.includes("pcb") ? board : []), ...(types.includes("3d") ? printed : [])];
  const boardCents = types.includes("pcb") ? 300 + 60 * board.length : 0;
  const codeCents = types.includes("code") ? 50 : 0;
  const caseCents = types.includes("3d") ? 350 + 220 * printed.length : 0;
  const bulk = quantity >= 100 ? 0.8 : quantity >= 25 ? 0.9 : 1;
  const unitCents = Math.round((boardCents + codeCents + caseCents) * m.costFactor * bulk);
  const seedHold = HOLD_SEEDS.find((h) => h.index === i);
  // Most orders are recent (a curve), so a fair share is still being made.
  const back = seedHold ? seedHold.placedBack : 1 + Math.round(330 * (i / (COUNT - 1)) ** 2);
  const placedOn = addDays(ANCHOR, -back);
  const creator = c.project.creator;
  return {
    id,
    user: { id: creator.id, name: creator.name, initials: creator.initials, color: creator.color, email: emailOf(creator.name) },
    // A product with no picture of its own shows its project's.
    product: { name: c.product.name, summary: c.product.summary, image: c.product.image ?? c.project.image ?? null, project: c.post.title },
    provider: { id: m.id, name: m.name, initials: m.initials, tone: m.tone, place: placeOf(m) },
    types,
    parts,
    quantity,
    unitCents,
    budgetCents: unitCents * quantity,
    placedOn,
    baseDue: addDays(placedOn, m.leadDays + SHIP_DAYS),
    seedHold,
  };
}

const BASES: Base[] = Array.from({ length: COUNT }, (_, i) => baseOf(i));

function finish(b: Base, change: OrderChange | undefined, today: DayKey, dispute?: OrderCase): AdminOrder {
  const { baseDue, seedHold, ...rest } = b;
  let pausedDays = 0;
  let hold: AdminOrder["hold"];
  if (seedHold) {
    const on = addDays(ANCHOR, -seedHold.heldBack);
    hold = { on, closesOn: addDays(on, HOLD_DAYS), reasons: seedHold.reasons, other: seedHold.other };
  }
  if (change) {
    pausedDays = change.pausedDays;
    hold = change.status === "held" ? { on: change.heldOn, closesOn: addDays(change.heldOn, HOLD_DAYS), reasons: change.reasons, other: change.other } : undefined;
  }
  const delivered = addDays(baseDue, pausedDays) < today;
  const status: OrderStatus = hold ? (hold.closesOn <= today ? "closed" : "held") : delivered ? (dispute?.open ? "disputed" : "completed") : "in_progress";
  // On hold, it arrives later by every day it has been held so far; a closed one keeps the day it was due.
  const heldSoFar = hold && status === "held" ? Math.max(0, daysFrom(hold.on, today)) : 0;
  const dueOn = addDays(baseDue, pausedDays + heldSoFar);
  return { ...rest, dueOn, pausedDays, status, hold, ...(dispute && delivered && !hold ? { dispute } : null) };
}

/** Every order placed by `today`, newest first, with what the admin did applied; `cases` are the
 *  disputes on delivered orders (disputes.ts casesByOrder). */
export function ordersOf(store: AdminOrdersStore, today: DayKey, cases?: ReadonlyMap<string, OrderCase>): AdminOrder[] {
  return BASES.filter((b) => b.placedOn <= today)
    .map((b) => finish(b, store.changes[b.id], today, cases?.get(b.id)))
    .sort((a, b) => (a.placedOn === b.placedOn ? b.id.localeCompare(a.id) : a.placedOn < b.placedOn ? 1 : -1));
}

export const orderOf = (rows: readonly AdminOrder[], id: string): AdminOrder | null => rows.find((o) => o.id === id) ?? null;

// ── Finding orders ───────────────────────────────────────────────────────────

export type OrderSort = "newest" | "budget-up" | "budget-down";
export const SORT_WORD: Record<OrderSort, string> = { newest: "Newest first", "budget-up": "Budget: low to high", "budget-down": "Budget: high to low" };

export type OrderFilters = { q: string; type: OrderType | "all"; status: OrderStatus | "all"; sort: OrderSort };
export const NO_ORDER_FILTERS: OrderFilters = { q: "", type: "all", status: "all", sort: "newest" };

/** By who ordered it, the product, the manufacturer or the order number; then the menus; then the sort. */
export function filterOrders(rows: readonly AdminOrder[], f: OrderFilters): AdminOrder[] {
  const q = f.q.trim().toLowerCase();
  const out = rows.filter(
    (o) =>
      (!q || [o.user.name, o.product.name, o.provider.name, o.id].some((w) => w.toLowerCase().includes(q))) &&
      (f.type === "all" || o.types.includes(f.type)) &&
      (f.status === "all" || o.status === f.status),
  );
  if (f.sort === "newest") return out;
  const dir = f.sort === "budget-up" ? 1 : -1;
  return [...out].sort((a, b) => (a.budgetCents - b.budgetCents) * dir || a.id.localeCompare(b.id));
}

export const isFiltered = (f: OrderFilters) => f.q.trim() !== "" || f.type !== "all" || f.status !== "all";

// ── What the admin can do ────────────────────────────────────────────────────

export type OrderAction = "details" | "flag" | "resume";

/** Being made: flag it. On hold: resume it. Completed or closed: there is nothing left to do but read it. */
export function actionsOf(o: AdminOrder): OrderAction[] {
  if (o.status === "in_progress") return ["details", "flag"];
  if (o.status === "held") return ["details", "resume"];
  return ["details"];
}

/** Flag an order being made: on hold from today. Needs a reason; Other needs its words. */
export function flagFor(o: AdminOrder, reasons: readonly FlagReason[], other: string, today: DayKey): OrderChange | null {
  if (o.status !== "in_progress" || !reasons.length) return null;
  const words = other.trim().slice(0, OTHER_REASON_MAX);
  if (reasons.includes("other") && !words) return null;
  return { status: "held", heldOn: today, reasons: [...reasons], other: reasons.includes("other") ? words : "", pausedDays: o.pausedDays };
}

/** Resume an order on hold: it goes on, later by the days it was held. */
export function resumeFor(o: AdminOrder, today: DayKey): OrderChange | null {
  if (o.status !== "held" || !o.hold) return null;
  return { status: "active", pausedDays: o.pausedDays + Math.max(0, daysFrom(o.hold.on, today)) };
}

/** The reasons in words, for a list ("Billing issues, Paid with a stolen card"): Other's own words
 *  without the full stop they may end on. */
export function reasonsWords(reasons: readonly FlagReason[], other: string): string[] {
  return reasons.map((r) => (r === "other" && other.trim() ? other.trim().replace(/[.\s]+$/, "") : FLAG_REASON_WORD[r]));
}

// ── Words ────────────────────────────────────────────────────────────────────

/** Under the status: the day that matters for an order on hold or closed. */
export function statusNoteOf(o: AdminOrder): string | null {
  if (o.status === "held" && o.hold) return `Closes on ${dayWords(o.hold.closesOn)}`;
  if (o.status === "closed" && o.hold) return `Closed on ${dayWords(o.hold.closesOn)}`;
  if (o.status === "disputed" && o.dispute) return `Case ${o.dispute.caseId}`;
  return null;
}

/** "PCB · Code · 3D". */
export const typesWords = (types: readonly OrderType[]) => types.map((t) => TYPE_WORD[t]).join(" · ");

export const partsOf = (o: AdminOrder, kind: OrderPart["kind"]) => o.parts.filter((p) => p.kind === kind);
