// PCB Details (B08–B33): the form's rules that need no browser — the detected line, the PCB Qty
// choices under the copy's units (D8, A14), whether the form differs from what is saved (Save
// change on, B08; the leave guard, X5), the parts on a side of the board (B30) and the placement
// as a file (B30's Download). Pure, relative imports only.

import { quantityProblem, QUANTITY_MAX } from "./rules";
import type { CopySource, Draft, DraftPart, PcbSpec, PlacementLine } from "./types";

const MM_PER_INCH = 25.4;

/** 50.2 → "50.2", 56.170 → "56.17", 92 → "92". */
export function mmText(mm: number): string {
  return String(Math.round(mm * 100) / 100);
}

/** B10: "Detected 2 layer board of 50.2x56.17mm (1.98x2.21 inches)." */
export function detectedLine(d: { layers: number; widthMm: number; heightMm: number }): string {
  const inch = (mm: number) => (mm / MM_PER_INCH).toFixed(2);
  return `Detected ${d.layers} layer board of ${mmText(d.widthMm)}x${mmText(d.heightMm)}mm (${inch(d.widthMm)}x${inch(d.heightMm)} inches).`;
}

/** A typed size in mm: a positive number with at most two decimals, else null. */
export function parseMm(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Math.round(Number(t) * 100) / 100;
  return n > 0 ? n : null;
}

/** The PCB Qty list (the Figma draws a select without its options): the usual board runs, the
 *  draft's own number when it is another, and a copy's units left. A number the copy can't make is
 *  greyed with the units rule's reason (X6). */
const RUNS = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000, 5000, 10000];

export type QtyChoice = { value: number; off?: string };

export function qtyChoices(current: number, copy: CopySource | null): QtyChoice[] {
  const extra = [current, ...(copy ? [copy.allowance] : [])].filter((n) => Number.isInteger(n) && n >= 1 && n <= QUANTITY_MAX);
  // U5: a copy lists only the amounts it can make (24 greyed runs it can never use said nothing).
  const values = [...new Set([...RUNS, ...extra])].filter((n) => !copy || n <= copy.allowance).sort((a, b) => a - b);
  return values.map((value) => {
    const off = quantityProblem({ copy }, value);
    return off ? { value, off } : { value };
  });
}

/** The Quantity box on Manufacturing Details (U5): a whole number typed, or null. */
export function parseQty(text: string): number | null {
  const t = text.trim().replace(/[,\s]/g, "");
  return /^\d+$/.test(t) ? Number(t) : null;
}

// ─────────────────────────── the design's own facts (U4) ───────────────────────────

/** Why Layers and Dimensions can't change, or null: a bought copy makes the creator's board. */
export const DESIGN_LOCKED = "Set by the creator's design";
export const designLockOf = (draft: Pick<Draft, "copy">): string | null => (draft.copy ? DESIGN_LOCKED : null);

/** "2 · your design" on the detected value's chip. */
export const yourDesignLabel = (value: string | number): string => `${value} · your design`;

/** A different number of layers than the build's: "Your design has 2 layers. A different value
 *  makes a different board." Null when it matches or nothing was detected. */
export function layersWarning(detected: DraftPart["detected"], layers: number): string | null {
  if (!detected || detected.layers === layers) return null;
  return `Your design has ${detected.layers} ${detected.layers === 1 ? "layer" : "layers"}. A different value makes a different board.`;
}

/** A width or height other than the build's (to 0.01 mm): "Your design is 50.2 × 56.17 mm. A
 *  different size makes a different board." Null when it matches, nothing was detected or a box
 *  isn't a size yet (its error says so). */
export function sizeWarning(detected: DraftPart["detected"], widthMm: number, heightMm: number): string | null {
  if (!detected || !(widthMm > 0) || !(heightMm > 0)) return null;
  const same = (a: number, b: number) => Math.abs(a - b) < 0.005;
  if (same(detected.widthMm, widthMm) && same(detected.heightMm, heightMm)) return null;
  return `Your design is ${mmText(detected.widthMm)} × ${mmText(detected.heightMm)} mm. A different size makes a different board.`;
}

/** Board sizes the form takes (the rules' 500 × 500 mm). */
export const BOARD_MAX_MM = 500;

/** A Dimensions box's problem, or null: empty or not a number, or past the largest board. */
export function dimsProblem(w: string, h: string): string | null {
  const pw = parseMm(w);
  const ph = parseMm(h);
  if (pw === null || ph === null) return "Enter the board's width and height in mm.";
  if (pw > BOARD_MAX_MM || ph > BOARD_MAX_MM) return `Boards go up to ${BOARD_MAX_MM} × ${BOARD_MAX_MM} mm.`;
  return null;
}

/** What a Dimensions box takes while typing: digits and one point (a comma reads as one). */
export function mmTyping(text: string): string {
  const t = text.replace(",", ".").replace(/[^\d.]/g, "");
  const i = t.indexOf(".");
  return i < 0 ? t : t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, "");
}

// ─────────────────────────── the next step (U10) ───────────────────────────

/** The parts a request sends: those of the groups ticked (all of them when none is). */
function sentParts(draft: Pick<Draft, "parts" | "include">): DraftPart[] {
  const ticked = draft.parts.filter((p) => draft.include[p.kind]);
  return ticked.length ? ticked : draft.parts;
}

/** "Part 1 of 2": where this part sits among the parts the request sends. */
export function partPositionOf(draft: Pick<Draft, "parts" | "include">, partId: string): { n: number; of: number } | null {
  const list = sentParts(draft);
  const i = list.findIndex((p) => p.id === partId);
  return i < 0 ? null : { n: i + 1, of: list.length };
}

/** The part Next opens: the first one after this, else before it, not reviewed yet; null when
 *  every other part was (Next then goes to Select Manufacturer). */
export function nextPartOf(draft: Pick<Draft, "parts" | "include" | "reviewed">, partId: string): DraftPart | null {
  const list = sentParts(draft);
  const done = new Set(draft.reviewed ?? []);
  const i = list.findIndex((p) => p.id === partId);
  const order = i < 0 ? list : [...list.slice(i + 1), ...list.slice(0, i)];
  return order.find((p) => p.id !== partId && !done.has(p.id)) ?? null;
}

/** One key per value whatever the order its keys were written in, so a spec read back from the
 *  store and the form's copy compare equal when nothing was changed. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

/** B08 / X5: the form differs from the saved spec or quantity. */
export function specChanged(saved: { spec: PcbSpec; qty: number }, form: { spec: PcbSpec; qty: number }): boolean {
  return saved.qty !== form.qty || stable(saved.spec) !== stable(form.spec);
}

export type BoardSide = "top" | "bottom";

/** The side the parts sit on: the assembly's side, or the top when the board isn't assembled
 *  (a design puts its parts on the top unless it is assembled from the bottom). */
export function partsSideOf(spec: Pick<PcbSpec, "assembly">): BoardSide {
  return spec.assembly?.side === "Bottom Side" ? "bottom" : "top";
}

/** B30: the placement rows on one side of the board (none on the other side). */
export function placementOn(part: Pick<DraftPart, "placement">, spec: Pick<PcbSpec, "assembly">, side: BoardSide): PlacementLine[] {
  return partsSideOf(spec) === side ? (part.placement ?? []) : [];
}

const csvCell = (s: string | undefined) => {
  const v = s ?? "";
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};

/** B30's Download: the placement table as a CSV, with the side it is for. */
export function placementCsv(lines: readonly PlacementLine[], side: BoardSide): string {
  const head = [`${side === "top" ? "Top" : "Bottom"} Designator`, "Part Name", "Comment", "Footprint"];
  const rows = lines.map((l) => [l.designators, l.partName, l.comment, l.footprint].map(csvCell).join(","));
  return [head.join(","), ...rows].join("\n") + "\n";
}

/** The file name of that CSV: "sensor-board-pcb-placement-top.csv". */
export function placementFileName(partName: string, side: BoardSide): string {
  const slug =
    partName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "board";
  return `${slug}-placement-${side}.csv`;
}

/** An in-app address the leave guard holds back (X5): same origin, another page; null otherwise. */
export function leaveTarget(href: string, here: string): string | null {
  let to: URL;
  let at: URL;
  try {
    at = new URL(here);
    to = new URL(href, at);
  } catch {
    return null;
  }
  if (to.origin !== at.origin) return null;
  if (to.pathname === at.pathname && to.search === at.search) return null;
  return `${to.pathname}${to.search}${to.hash}`;
}
