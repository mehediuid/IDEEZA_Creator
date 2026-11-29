// PCB Details (B08–B33): the form's rules that need no browser — the detected line, the PCB Qty
// choices under the copy's units (D8, A14), whether the form differs from what is saved (Save
// change on, B08; the leave guard, X5), the parts on a side of the board (B30) and the placement
// as a file (B30's Download). Pure, relative imports only.

import { quantityProblem, QUANTITY_MAX } from "./rules";
import type { CopySource, DraftPart, PcbSpec, PlacementLine } from "./types";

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
  const values = [...new Set([...RUNS, ...extra])].sort((a, b) => a - b);
  return values.map((value) => {
    const off = quantityProblem({ copy }, value);
    return off ? { value, off } : { value };
  });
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
