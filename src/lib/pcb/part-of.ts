// The parts of a drawing, as IDEEZA AI's Schematic and PCB tabs read them (owner 2026-12-08, on the dev team's
// schematic canvas): a click picks a part, never a wire or a label; a part on the schematic has its twin on the PCB
// (the footprint Convert made from it, `sourceId`); the schematic's titled blocks are its sections ("Jump to
// section"); and the sheet's facts are its parts, its nets and what its electrical check found. The PCB's facts are its
// parts, its size and what its design check found (the PCB software's own DRC, drc.ts `boardCheckOf`), said in a
// maker's words.

import { computeNets, runErc } from "./nets";
import type { CanvasObject, ErcIssue } from "./types";

export type DrawingScope = "schematic" | "pcb";

/** A designator: R1, C12, U4, BT1, SW2, LED3. */
const DESIGNATOR = /^[A-Z]{1,4}\d+$/;

/** What the sheet draws that is never a part: its wires, labels, flags, frames and text. */
const NOT_PARTS = new Set([
  "wire", "bus", "busEntry", "net", "netLabel", "globalLabel", "hierLabel", "netBusLabel", "netFlag", "port",
  "offPageConnector", "diffPairFlag", "shortFlag", "junction", "noConnect", "gnd", "pgnd", "agnd", "vcc5v", "power",
  "pin", "text", "line", "rect", "circle", "arc", "arrow", "image", "table", "note",
  "track", "via", "pad", "ratsnest", "boardOutline", "region", "pour", "keepout", "dimension",
]);

export const inScope = (o: CanvasObject, scope: DrawingScope) => (o.scope ?? scope) === scope;

/** Is this a part of the drawing: a schematic symbol with a designator and a value, or a footprint on the board. */
export function isPart(o: CanvasObject, scope: DrawingScope): boolean {
  if (!inScope(o, scope) || NOT_PARTS.has(o.kind)) return false;
  const ref = (o.text ?? "").trim();
  if (scope === "pcb") return o.props?.gen === "convert" || (!!o.footprint && DESIGNATOR.test(ref));
  return DESIGNATOR.test(ref) && (!!o.comment || o.props?.value !== undefined);
}

/** The part a click on `id` picks: the object itself, or the symbol a pin belongs to; null for anything else. */
export function partAt(objects: CanvasObject[], id: string | null, scope: DrawingScope): CanvasObject | null {
  if (!id) return null;
  const hit = objects.find((o) => o.id === id);
  if (!hit) return null;
  const owner = typeof hit.props?.owner === "string" ? objects.find((o) => o.id === hit.props?.owner) : undefined;
  const part = owner ?? hit;
  return isPart(part, scope) ? part : null;
}

/** The part picked now: the first selected object, when it is a part of the drawing in view. */
export function pickedPart(objects: CanvasObject[], selectedIds: string[], scope: DrawingScope): CanvasObject | null {
  return selectedIds.length === 1 ? partAt(objects, selectedIds[0], scope) : null;
}

/** The same part on the other drawing: a symbol's footprint, or a footprint's symbol. */
export function twinOf(objects: CanvasObject[], part: CanvasObject): CanvasObject | null {
  if (part.scope === "pcb") return part.sourceId ? (objects.find((o) => o.id === part.sourceId) ?? null) : null;
  return objects.find((o) => o.scope === "pcb" && o.sourceId === part.id) ?? null;
}

/** What a part is called and holds: its designator and its value ("R1", "100k"). A footprint takes its symbol's value. */
export function partWordsOf(objects: CanvasObject[], part: CanvasObject): { ref: string; value: string } {
  const ref = (part.text ?? "").trim();
  const from = part.scope === "pcb" ? (twinOf(objects, part) ?? part) : part;
  const raw = typeof from.props?.value === "string" ? from.props.value : (from.comment ?? "");
  const value = raw && raw !== ref ? raw : "";
  return { ref, value };
}

export type Box = { minX: number; minY: number; maxX: number; maxY: number };
export type Section = { title: string; box: Box };

/** The schematic's sections: each titled block's frame, in the order the sheet draws them. */
export function sectionsOf(objects: CanvasObject[]): Section[] {
  const out = new Map<string, Box>();
  for (const o of objects) {
    const title = o.props?.block;
    if (typeof title !== "string" || !title || !inScope(o, "schematic") || o.kind !== "line") continue;
    const b = out.get(title) ?? { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    b.minX = Math.min(b.minX, o.x, o.endX ?? o.x);
    b.maxX = Math.max(b.maxX, o.x, o.endX ?? o.x);
    b.minY = Math.min(b.minY, o.y, o.endY ?? o.y);
    b.maxY = Math.max(b.maxY, o.y, o.endY ?? o.y);
    out.set(title, b);
  }
  return [...out].map(([title, box]) => ({ title, box })).filter((s) => Number.isFinite(s.box.minX));
}

export type SheetFacts = {
  parts: number;
  nets: number;
  /** The schematic's electrical check, as it runs on the sheet now (none for the PCB: its check is the build's). */
  check: ErcIssue[] | null;
};

/** How many parts and connections the drawing holds, and what the schematic's electrical check finds. A net counts
 *  once it joins two pins or carries a name. */
export function sheetFactsOf(objects: CanvasObject[], scope: DrawingScope): SheetFacts {
  const mine = objects.filter((o) => inScope(o, scope));
  const parts = mine.filter((o) => isPart(o, scope)).length;
  if (scope === "pcb") {
    const nets = new Set(mine.map((o) => o.net).filter((n): n is string => !!n));
    return { parts, nets: nets.size, check: null };
  }
  const nets = computeNets(mine).nets.filter((n) => n.pinCount >= 2 || n.named).length;
  return { parts, nets, check: runErc(mine) };
}

/** What the check found, in a few words: "No problems", "1 warning", "2 errors · 1 warning". */
export function checkWordsOf(issues: ErcIssue[]): string {
  if (!issues.length) return "No problems";
  const count = (sev: ErcIssue["severity"][]) => issues.filter((i) => sev.includes(i.severity)).length;
  const parts: string[] = [];
  const errors = count(["error", "fatal"]);
  const warnings = count(["warning"]);
  const notes = count(["note"]);
  if (errors) parts.push(`${errors} ${errors === 1 ? "error" : "errors"}`);
  if (warnings) parts.push(`${warnings} ${warnings === 1 ? "warning" : "warnings"}`);
  if (notes) parts.push(`${notes} ${notes === 1 ? "note" : "notes"}`);
  return parts.join(" · ");
}

/** The board's size in a maker's words: "60.0 × 51.0 mm" (1 mm = 10 px). */
export function boardSizeWordsOf(board: { width: number; height: number }): string {
  return `${(board.width / 10).toFixed(1)} × ${(board.height / 10).toFixed(1)} mm`;
}

/** What the design check found, in a few words: "No problems", "1 problem", "3 problems". */
export function designWordsOf(issues: readonly unknown[]): string {
  return issues.length === 0 ? "No problems" : issues.length === 1 ? "1 problem" : `${issues.length} problems`;
}

/** One design-check finding in a maker's words; the PCB software's own words stay as its hint. */
export function problemWordsOf(issue: Pick<ErcIssue, "title" | "detail" | "rule">): string {
  const d = issue.detail ?? "";
  let m: RegExpMatchArray | null;
  if (issue.rule === "disconnect" && (m = d.match(/^net (.+) has (\d+) isolated sections$/))) {
    return `${m[1]} isn't joined up: ${m[2]} separate pieces`;
  }
  if (issue.rule === "free-copper") return `Copper that joins nothing (a ${d.split(" ")[0] || "piece"})`;
  if (issue.rule === "clearance") return `Copper too close: ${d.split(" — ")[0]}`;
  if (issue.title === "Track width" && (m = d.match(/^(?:(.+) )?track ([\d.]+)mm ([<>]) (?:min|max) ([\d.]+)mm$/))) {
    return `${m[1] ? `A ${m[1]} track` : "A track"} is ${m[3] === "<" ? "thinner" : "wider"} than ${m[4]} mm`;
  }
  if (issue.title === "Via size" && (m = d.match(/^via (outer|hole) ([\d.]+)mm ([<>]) (?:min|max) ([\d.]+)mm$/))) {
    return `A via${m[1] === "hole" ? "'s hole" : ""} is ${m[3] === "<" ? "smaller" : "larger"} than ${m[4]} mm`;
  }
  if (issue.title === "Net length" && (m = d.match(/^net (.+) ([\d.]+)mm ([<>]) (?:min|max) ([\d.]+)mm$/))) {
    return `${m[1]} runs ${Number(m[2]).toFixed(0)} mm, ${m[3] === "<" ? "shorter" : "longer"} than its ${m[4]} mm`;
  }
  return d ? `${issue.title}: ${d}` : issue.title;
}

