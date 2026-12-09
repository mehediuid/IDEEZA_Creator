// The PCB as a picture, with no editor (phone AI flow, Screen 8): the board the build seeded for a product's version,
// drawn as the web's PCB tab draws it in 2D (pcb-canvas.tsx + placed-objects.tsx) — the green board with its grid,
// its safe-area line and its violet edge, the parts in their real packages (pads, drills, silkscreen), the tracks on
// the top and bottom copper at their real widths, the vias, the mounting holes and the product's name on the
// silkscreen. The colours are the PCB software's own layer and net colours (design tokens, each with its dark-theme
// value, so the picture reads inline or as an image). Layers hide as the web's Layers menu hides them.
//
// Pure, relative imports only (node:test).

import type { BuildJob, BuildProduct } from "../create/history";
import { inScope, sheetFactsOf } from "./part-of";
import { glyphSvg, reachOf, runSvg, textObjectSvg } from "./placed-svg";
import { seededPcbDocOf } from "./seeded-doc";
import { el, num, withFallbacks } from "./svg-markup";
import { DEFAULT_PCB_LAYERS, DEFAULT_PCB_NETS, type CanvasObject } from "./types";

export type BoardLayer = "top" | "bottom" | "topSilk" | "bottomSilk" | "outline";

/** The layers the web's Layers menu turns on and off, in its order. */
export const BOARD_LAYERS: readonly BoardLayer[] = ["top", "bottom", "topSilk", "bottomSilk", "outline"];

export type BoardPicture = {
  /** Ready SVG markup. Its viewBox starts at 0 0, in canvas px (10 px = 1 mm): the board plus what reaches past its
   *  edge (a USB-C mouth) and a small margin. widthMm / heightMm are the board's own size. */
  svg: string;
  widthMm: number;
  heightMm: number;
  parts: number;
  nets: number;
  /** The viewBox size, in the SVG's own units (px, 10 px = 1 mm). */
  width: number;
  height: number;
};

type BoardDoc = { objects?: CanvasObject[]; pcbBoard?: { width: number; height: number } };

/** Where the canvas puts the board's corner. */
const AT = 60;
/** The kinds the canvas draws as runs in its one wire layer, under every part. */
const RUNS = new Set(["wire", "bus", "track", "dimension", "diffPair", "lengthTune", "polyline", "line", "ratsnest"]);
/** The canvas's stack order: bottom copper first, documentation last. */
const STACK = ["bottom", "bottomSilk", "bottomPaste", "bottomMask", "inner2", "inner1", "top", "topMask", "topPaste", "topSilk", "outline", "drill", "multi", "document"];
const rankOf = (layer?: string) => {
  const i = STACK.indexOf(layer ?? "");
  return i < 0 ? 99 : i;
};

/** The board a build drew for this product and version, as a picture; null when the build drew no board. */
export function boardPictureOf(job: BuildJob, product: BuildProduct, version: number, hidden: BoardLayer[] = []): BoardPicture | null {
  const doc = seededPcbDocOf(job, product, version) as BoardDoc | undefined;
  if (!doc?.pcbBoard || !doc.objects) return null;
  return boardPictureFrom(doc.objects, doc.pcbBoard, hidden);
}

/** The picture of a board document (its objects and its size, px); null when nothing is on the board. */
export function boardPictureFrom(
  objects: CanvasObject[],
  board: { width: number; height: number },
  hidden: readonly BoardLayer[] = [],
): BoardPicture | null {
  const mine = objects.filter((o) => inScope(o, "pcb"));
  if (!mine.length) return null;
  const off = new Set<string>(hidden);
  const layers = new Map(DEFAULT_PCB_LAYERS.map((l) => [l.id, { color: l.color, shown: l.visible && !off.has(l.id) }]));
  const nets = new Map(DEFAULT_PCB_NETS.map((n) => [n.name, n.color]));
  const shown = (o: CanvasObject) => !o.layer || (layers.get(o.layer)?.shown ?? true);
  // Its own colour, then its net's (GND, VCC…), then its layer's, then ink — as the canvas colours an object.
  const colorOf = (o: CanvasObject) =>
    o.color ?? (o.net ? nets.get(o.net) : undefined) ?? (o.layer ? layers.get(o.layer)?.color : undefined) ?? "var(--color-text-primary)";
  const silkLayer = layers.get("topSilk");
  const silk = silkLayer && !silkLayer.shown ? null : (silkLayer?.color ?? "var(--color-pcb-silk-top)");

  const { width: w, height: h } = board;
  const out: string[] = [];

  // The board: substrate, its grid (the canvas's lines every 24 px), the dashed safe area 24 px in.
  out.push(el("rect", { x: AT, y: AT, width: num(w), height: num(h), rx: 4, fill: "var(--color-pcb-substrate)" }));
  const grid: string[] = [];
  for (let x = 24; x < w; x += 24) grid.push(`M${num(AT + x)} ${AT}v${num(h)}`);
  for (let y = 24; y < h; y += 24) grid.push(`M${AT} ${num(AT + y)}h${num(w)}`);
  if (grid.length) out.push(el("path", { d: grid.join(""), stroke: "var(--color-green-400)", strokeOpacity: 0.09, strokeWidth: 1, fill: "none" }));
  if (w > 60 && h > 60) {
    out.push(
      el("rect", {
        x: AT + 24.75,
        y: AT + 24.75,
        width: num(w - 49.5),
        height: num(h - 49.5),
        rx: 2,
        fill: "none",
        stroke: "var(--color-green-400)",
        strokeOpacity: 0.55,
        strokeWidth: 1.5,
        strokeDasharray: "4.5 4.5",
      }),
    );
  }

  // Runs (the canvas's wire layer): every track at its real width (mil → px), the bottom copper under the top.
  const runs = mine.filter((o) => RUNS.has(o.kind) && o.kind !== "ratsnest" && shown(o)).sort((a, b) => rankOf(a.layer) - rankOf(b.layer));
  for (const [layer, list] of groupBy(runs, (o) => o.layer ?? "")) {
    const lines = list.map((o) => {
      const width = o.kind === "track" ? Math.max(1, (o.width ?? 20) * 0.254) : o.width && o.width > 0 ? o.width : 1.7;
      return runSvg(o, colorOf(o), width);
    });
    out.push(el("g", { "data-layer": layer || undefined }, lines.join("")));
  }
  // An airwire (a connection the router found no way for): thin, dashed, muted.
  const air = mine.filter((o) => o.kind === "ratsnest");
  if (air.length) {
    out.push(el("g", { "data-layer": "ratsnest", opacity: 0.75 }, air.map((o) => runSvg(o, "var(--color-text-tertiary)", 0.9, "2 3")).join("")));
  }

  // Everything else over the runs, in stack order: parts and holes, the silkscreen, then the vias.
  const rest = mine.filter((o) => !RUNS.has(o.kind) && shown(o)).sort((a, b) => rankOf(a.layer) - rankOf(b.layer));
  for (const [layer, list] of groupBy(rest, (o) => o.layer ?? "")) {
    const items = list
      .map((o) => (o.kind === "text" ? textObjectSvg(o, colorOf(o)) : glyphSvg(o, { color: colorOf(o), silk })))
      .filter((s): s is string => !!s);
    out.push(el("g", { "data-layer": layer || undefined }, items.join("")));
  }

  // The board's edge: the Board Outline layer's colour, or the canvas's faint edge while that layer is hidden.
  const outline = layers.get("outline");
  out.push(
    el("rect", {
      x: AT + 1,
      y: AT + 1,
      width: num(w - 2),
      height: num(h - 2),
      rx: 3,
      fill: "none",
      stroke: outline?.shown ? outline.color : "var(--color-pcb-outline)",
      strokeOpacity: outline?.shown ? undefined : 0.7,
      strokeWidth: 2,
      "data-layer": outline?.shown ? "outline" : undefined,
    }),
  );

  const box = frameOf(mine, { x: AT, y: AT, w, h });
  const svg = withFallbacks(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(box.w)} ${num(box.h)}" width="${num(box.w)}" height="${num(box.h)}" font-family="var(--font-family-body)">` +
      `<g transform="translate(${num(-box.x)} ${num(-box.y)})">${out.join("")}</g></svg>`,
  );
  const facts = sheetFactsOf(objects, "pcb");
  return { svg, widthMm: Math.round(w) / 10, heightMm: Math.round(h) / 10, parts: facts.parts, nets: facts.nets, width: num2(box.w), height: num2(box.h) };
}

const num2 = (v: number) => Number(num(v));

function groupBy<T>(list: T[], key: (t: T) => string): [string, T[]][] {
  const out: [string, T[]][] = [];
  for (const item of list) {
    const k = key(item);
    const last = out[out.length - 1];
    if (last && last[0] === k) last[1].push(item);
    else out.push([k, [item]]);
  }
  return out;
}

/** The board's rectangle grown to hold whatever reaches past its edge, with a small margin all round. */
function frameOf(objects: CanvasObject[], board: { x: number; y: number; w: number; h: number }) {
  let minX = board.x;
  let minY = board.y;
  let maxX = board.x + board.w;
  let maxY = board.y + board.h;
  for (const o of objects) {
    if (RUNS.has(o.kind)) {
      minX = Math.min(minX, o.x, o.endX ?? o.x);
      maxX = Math.max(maxX, o.x, o.endX ?? o.x);
      minY = Math.min(minY, o.y, o.endY ?? o.y);
      maxY = Math.max(maxY, o.y, o.endY ?? o.y);
      continue;
    }
    if (o.kind === "text") {
      maxX = Math.max(maxX, o.x + 7 + (o.text?.length ?? 4) * 8);
      maxY = Math.max(maxY, o.y + 18);
      continue;
    }
    const r = reachOf(o);
    minX = Math.min(minX, o.x - r.hw);
    maxX = Math.max(maxX, o.x + r.hw);
    minY = Math.min(minY, o.y - r.hh);
    maxY = Math.max(maxY, o.y + r.hh);
  }
  const m = 12;
  return { x: minX - m, y: minY - m, w: maxX - minX + 2 * m, h: maxY - minY + 2 * m };
}
