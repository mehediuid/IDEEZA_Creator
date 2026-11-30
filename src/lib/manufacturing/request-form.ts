// What the 3D form, Select Manufacturer, Compare and Request Quote screens derive from the record
// (plan C01–C11, D01–D20), pure so node:test covers it:
// - specChipsOf: a part's spec as the request's chips (D11), from its own spec, never made up.
// - sidesOf: Single-side or Double-side, from the boards' Assembly Side (D13, "ticked to match").
// - the Your Request rail's lines (D17, F20: the rail reads the form): services, assembly,
//   recipients, volumes.
// - the Timeline's default and the date fields' values (D15).
// - ticksOf: the ?ids= ticks a page may keep — known manufacturers that can build the draft (F18).
// Relative imports only.

import { SERVICES, finishWord, techWord } from "./catalog";
import { fitOf } from "./fit";
import { manufacturerOf } from "./manufacturers";
import { addDays, dayStart, typedOf } from "./money";
import { servicesOf } from "./price";
import { quotesHref, requestHref, selectHref } from "./routes";
import type { Draft, DraftPart, PartKind, QuoteRequest, ServiceId } from "./types";

const mm = (n: number): string => `${Number.isInteger(n) ? n : n.toFixed(1)}`;

/** "4-layer" · "92 × 64 mm" · "1.6 mm" · "FR-4" · "ENIG" (+ "Assembly", "Stencil") for a board;
 *  "FDM" · "PETG" · "White" · "110 × 80 × 24 mm" (+ "Surface finish") for a 3D part. */
export function specChipsOf(part: DraftPart): string[] {
  if (part.kind === "pcb" && part.pcb) {
    const s = part.pcb;
    return [
      `${s.layers}-layer`,
      `${mm(s.widthMm)} × ${mm(s.heightMm)} mm`,
      s.thickness.replace(/mm$/, " mm"),
      s.baseMaterial,
      finishWord(s.surfaceFinish),
      ...(s.assembly ? ["Assembly"] : []),
      ...(s.stencil ? ["Stencil"] : []),
    ];
  }
  if (part.kind === "3d" && part.print) {
    const p = part.print;
    const size = part.sizeMm ? [`${mm(part.sizeMm.l)} × ${mm(part.sizeMm.w)} × ${mm(part.sizeMm.h)} mm`] : [];
    return [techWord(p.technology), p.material, p.color, ...size, ...(p.surfaceFinish ? ["Surface finish"] : [])];
  }
  return [];
}

/** Double-side when an included board assembles both sides, else Single-side. */
export function sidesOf(parts: readonly DraftPart[], include: Readonly<Record<PartKind, boolean>>): "Single-side" | "Double-side" {
  const both = include.pcb && parts.some((p) => p.kind === "pcb" && p.pcb?.assembly?.side === "Both Sides");
  return both ? "Double-side" : "Single-side";
}

/** "Fabrication, Assembly, Parts sourcing, Testing" — the ticked services in the cards' order. */
export function servicesText(services: Readonly<Record<ServiceId, boolean>>): string {
  const words = SERVICES.filter((s) => services[s.id]).map((s) => s.short);
  return words.length ? words.join(", ") : "None ticked";
}

/** "SMT, Double-side"; "Not asked" while PCB Assembly isn't ticked. */
export function assemblyText(services: Readonly<Record<ServiceId, boolean>>, process: string | null, sides: string | null): string {
  if (!services.assembly) return "Not asked";
  return [process, sides].filter(Boolean).join(", ") || "Not picked";
}

/** "4 Manufacturers", "1 Manufacturer". */
export const recipientsText = (n: number): string => `${n} ${n === 1 ? "Manufacturer" : "Manufacturers"}`;

/** "10, 100" (each volume once, as typed). */
export const volumesText = (volumes: readonly number[]): string => volumes.map((v) => v.toLocaleString("en-US")).join(", ");

/** A volume typed in a field: a whole number, else null. */
export function volumeOf(typed: string): number | null {
  const t = typed.trim().replace(/,/g, "");
  return /^\d+$/.test(t) ? Number(t) : null;
}

/** The Timeline's first day: from tomorrow, for about two weeks (the Figma's 14 Dec - 30 Dec). */
export function defaultTimeline(now: number): { from: number; to: number } {
  const from = dayStart(addDays(now, 1));
  return { from, to: endOfDay(addDays(from, 16)) };
}

/** The last millisecond of a local day, so a one-day timeline still ends after it starts. */
export const endOfDay = (ms: number): number => addDays(dayStart(ms), 1) - 1;

/** A date field's value: "2026-12-14". */
export function dateInputOf(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** A date field's value back to the start (or `end`, the end) of that local day; null if empty. */
export function msOfDateInput(value: string, end = false): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const start = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  return end ? endOfDay(start) : start;
}

/** The ticks a page keeps from `?ids=`: each known manufacturer once, none that can't build it. */
export function ticksOf(ids: readonly string[], draft: Pick<Draft, "parts" | "include">): string[] {
  const services = servicesOf(draft.parts, draft.include);
  const out: string[] = [];
  for (const id of ids) {
    const m = manufacturerOf(id);
    if (!m || out.includes(id)) continue;
    if (fitOf(m, draft.parts, draft.include, services).level === "cant") continue;
    out.push(id);
  }
  return out;
}

// ─────────────────────────── asking again (UX study U12, U18, U41) ───────────────────────────

/** READY TO SEND's line for a draft made from a bought Physical copy (U12): "Within your copy's 40
 *  units" while every volume fits, else not done with the fix. Null for any other draft. */
export function copyReadyOf(draft: Pick<Draft, "copy">, volumes: readonly number[]): { label: string; ok: boolean } | null {
  if (!draft.copy) return null;
  const n = draft.copy.allowance;
  const units = `${n.toLocaleString("en-US")} ${n === 1 ? "unit" : "units"}`;
  const ok = volumes.length > 0 && volumes.every((v) => v >= 1 && v <= n);
  return ok ? { label: `Within your copy's ${units}`, ok } : { label: `Over your copy's ${units}: lower the volume to ${n.toLocaleString("en-US")} or less`, ok };
}

/** Re-Request (U41): Request Quote with that manufacturer ticked and the old request's answers. */
export const reRequestHref = (draftId: string, manufacturerId: string, requestId: string): string =>
  `${requestHref(draftId, [manufacturerId])}&from=${encodeURIComponent(requestId)}`;

/** Find another manufacturer (U18): Select Manufacturer with the request's ticks kept, less the
 *  ones whose quote has ended. */
export const findAnotherHref = (draftId: string, ticked: readonly string[], ended: readonly string[]): string =>
  selectHref(draftId, ticked.filter((id) => !ended.includes(id)));

/** What Request Quote opens with when it asks again (U41): the old request's services, assembly,
 *  volumes, targeted price, timeline and requirement. A timeline that has started keeps its length
 *  from tomorrow, so the request can still be sent. */
export type RequestPrefill = {
  services: Record<ServiceId, boolean>;
  process: NonNullable<QuoteRequest["assemblyProcess"]> | null;
  sides: NonNullable<QuoteRequest["sides"]> | null;
  volumes: number[];
  target: string;
  from: number;
  to: number;
  requirement: string;
};

export function prefillOf(r: QuoteRequest, now: number): RequestPrefill {
  const today = dayStart(now);
  const kept = r.timeline.from >= today && r.timeline.to > now;
  const from = kept ? r.timeline.from : dayStart(addDays(now, 1));
  const days = Math.max(0, Math.round((dayStart(r.timeline.to) - dayStart(r.timeline.from)) / 86_400_000));
  return {
    services: { ...r.services },
    process: r.assemblyProcess,
    sides: r.sides,
    volumes: [...r.volumes],
    target: r.targetCents !== null ? typedOf(r.targetCents) : "",
    from,
    to: kept ? r.timeline.to : endOfDay(addDays(from, days)),
    requirement: r.requirement,
  };
}

// ─────────────────────────── round 2 (UX study U1, U16, U33) ───────────────────────────

/** READY TO SEND's neutral line (U1, not blocking): "Boards come without parts" when PCB Assembly
 *  isn't asked for boards that have a parts list. Null otherwise. */
export function bareBoardsLineOf(
  parts: readonly DraftPart[],
  include: Readonly<Record<PartKind, boolean>>,
  services: Readonly<Record<ServiceId, boolean>>,
): string | null {
  if (services.assembly || !include.pcb) return null;
  return parts.some((p) => p.kind === "pcb" && p.pcb && (p.bom?.length ?? 0) > 0) ? "Boards come without parts" : null;
}

/** The Your Request rail's Requirement row (U16): "Added" or "None". */
export const requirementText = (text: string): string => (text.trim() ? "Added" : "None");

/** The Quotes page right after Send quote request: `sent=1` moves focus to its heading (U33). */
export const quotesAfterSendHref = (draftId: string): string => `${quotesHref(draftId)}?sent=1`;
