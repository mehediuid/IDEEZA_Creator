"use client";

// The canvas while a piece is being built (owner 2026-12-08, on the Schematic tab's "Building the Schematic" box:
// "this loading screen is so bad it isn't worth looking at; Schematic, PCB, 3D — every tab has the same style. Fix it.").
// No box: the piece itself takes shape on the canvas's dot grid, each in its own way — the schematic's symbols placed
// and then their pins joined, the PCB's parts set in their packages and then its tracks routed, the 3D Module's
// enclosure printed layer by layer as it turns, the BOM's rows filled one by one, the Firmware's lines typed. A faint
// guide of the whole piece lies under it and is inked as the build goes; the dots round the pen light up. How far it
// is follows the build's own progress (eased, so a step never jumps); stopped, it holds still where it stopped.
//
// Every colour and size is the design system's, read from its CSS variables (so it follows the theme as it changes):
// dots in border/strong at opacity muted, the guide and frames in icon/disabled, what is drawn in icon/default, the pen
// and the line being drawn in icon/brand, lines at border-width-1 and -2. With "reduce motion" it is drawn still, at
// the build's progress.

import * as React from "react";
import type { BuildItemKind } from "@/lib/create/history";
import { PIECE_NAME } from "@/lib/ai-run/status";
import { SHOW } from "./view";
import { AGENT_TABS } from "./piece-tabs";

/** What each piece is doing while it is built, in the canvas's words. */
export const PIECE_DOING: Record<BuildItemKind, string> = {
  wiring: "Placing each part's symbol and joining their pins.",
  pcb: "Setting the parts in their packages and routing the tracks.",
  "3d": "Shaping the enclosure round the board, with its mount points.",
  assembly: "Putting the board and its parts in place inside the enclosure.",
  parts: "Listing every part with its value, package and count.",
  code: "Writing the starter code for the parts on the board.",
};

/** A piece's name as its tab says it (the agent view's header tabs: BOM, Firmware; else the build's own names). */
export function pieceLabelOf(kind: BuildItemKind): string {
  if (SHOW.tabRows) return PIECE_NAME[kind];
  return AGENT_TABS.find((t) => t.key === kind)?.label ?? PIECE_NAME[kind];
}

export type FormingState = "building" | "stopped" | "waiting" | "failed";

// ---- the pieces, drawn on a grid 20 dots wide and 11 high ----

/** Grid steps across (the stage is 20 × 11, its aspect). */
const COLS = 20;

type Pt = readonly [number, number];
/** frame: the sheet, outlines, silkscreen · line: what is drawn · pad: copper, filled once reached · text / key / dim:
 *  a word as a bar (a name, a keyword, a mark) · */
type Tone = "frame" | "line" | "pad" | "text" | "key" | "dim";
type Stroke = {
  pts: Pt[];
  tone: Tone;
  closed?: boolean;
  /** A filled dot of this radius (in grid steps) at its one point: a junction, a pin-1 mark. */
  dot?: number;
  /** How long it takes against its length: the sheet's frame and small marks go quicker than the drawing. */
  weight?: number;
};

const rect = (x0: number, y0: number, x1: number, y1: number, tone: Tone, weight?: number): Stroke => ({
  pts: [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ],
  closed: true,
  tone,
  weight,
});
const line = (tone: Tone, ...pts: Pt[]): Stroke => ({ pts, tone });
const bar = (x: number, y: number, len: number, tone: Tone = "text", weight?: number): Stroke => ({
  pts: [
    [x, y],
    [x + len, y],
  ],
  tone,
  weight,
});
const ring = (cx: number, cy: number, r: number, tone: Tone, weight?: number): Stroke => ({
  pts: Array.from({ length: 20 }, (_, i) => [cx + r * Math.cos((i / 20) * Math.PI * 2), cy + r * Math.sin((i / 20) * Math.PI * 2)] as Pt),
  closed: true,
  tone,
  weight,
});
const dot = (x: number, y: number, r: number, tone: Tone = "line"): Stroke => ({ pts: [[x, y]], tone, dot: r });
const pad = (x0: number, y0: number, x1: number, y1: number): Stroke => rect(x0, y0, x1, y1, "pad", 0.6);
const roundRect = (x0: number, y0: number, x1: number, y1: number, r: number, tone: Tone, weight?: number): Stroke => {
  const pts: Pt[] = [];
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 4; i += 1) {
      const a = from + (i / 4) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  corner(x0 + r, y0 + r, Math.PI);
  return { pts, closed: true, tone, weight };
};
const ground = (x: number, y: number): Stroke[] => [
  line("line", [x - 0.5, y], [x + 0.5, y]),
  line("line", [x - 0.3, y + 0.3], [x + 0.3, y + 0.3]),
  line("line", [x - 0.1, y + 0.6], [x + 0.1, y + 0.6]),
];

/** The schematic: the sheet and its title block, then each part's symbol, then the wires pin to pin. */
const SCHEMATIC: Stroke[] = [
  rect(0.5, 0.5, 19.5, 10.5, "frame", 0.2),
  rect(14, 8.6, 19.5, 10.5, "frame", 0.3),
  line("frame", [14, 9.55], [19.5, 9.55]),
  line("frame", [16.6, 8.6], [16.6, 9.55]),
  bar(14.4, 9.1, 1.7, "dim", 0.4),
  bar(17, 9.1, 2, "dim", 0.4),
  bar(14.4, 10.05, 3.6, "dim", 0.4),
  // J1, the connector
  rect(1.5, 3, 2.5, 7, "line"),
  line("line", [2.5, 4], [3.5, 4]),
  line("line", [2.5, 5], [3.5, 5]),
  line("line", [2.5, 6], [3.5, 6]),
  bar(1.5, 2.5, 0.8, "dim", 0.5),
  // U1, the controller: body, pin 1, its pins
  rect(8, 2.5, 12, 7.5, "line"),
  dot(8.45, 2.95, 0.1),
  ...[3.5, 4.5, 5.5, 6.5].flatMap((y) => [line("line", [7, y], [8, y]), line("line", [12, y], [13, y])]),
  line("line", [10, 1.5], [10, 2.5]),
  bar(10.6, 8.1, 1.2, "dim", 0.5),
  // R1, C1
  line("line", [4.6, 4], [4.8, 3.7], [5.1, 4.3], [5.4, 3.7], [5.7, 4.3], [5.9, 4]),
  line("line", [5.1, 7.2], [5.9, 7.2]),
  line("line", [5.1, 7.6], [5.9, 7.6]),
  // D1, the light, and what it gives off
  { pts: [[15, 3.1], [15, 3.9], [15.7, 3.5]], closed: true, tone: "line" },
  line("line", [15.7, 3.1], [15.7, 3.9]),
  line("line", [15.5, 2.8], [15.9, 2.4]),
  line("line", [15.85, 2.95], [16.25, 2.55]),
  // U2, the sensor
  rect(15.5, 5.2, 18, 7.6, "line"),
  line("line", [14.5, 5.8], [15.5, 5.8]),
  line("line", [14.5, 7], [15.5, 7]),
  bar(15.5, 8.05, 1, "dim", 0.5),
  ...ground(4, 8.2),
  ...ground(5.5, 8.2),
  ...ground(17, 4.4),
  { pts: [[14, 4.2], [15.2, 4.2], [15.5, 4.5], [15.2, 4.8], [14, 4.8]], closed: true, tone: "line" },
  // the wires
  line("line", [3.5, 4], [4.6, 4]),
  line("line", [5.9, 4], [6.5, 4], [6.5, 3.5], [7, 3.5]),
  line("line", [3.5, 5], [6, 5], [6, 4.5], [7, 4.5]),
  line("line", [3.5, 6], [4, 6], [4, 8.2]),
  line("line", [7, 6.5], [5.5, 6.5], [5.5, 7.2]),
  line("line", [5.5, 7.6], [5.5, 8.2]),
  line("line", [4, 4], [4, 1.5], [10, 1.5]),
  dot(4, 4, 0.14),
  line("line", [13, 3.5], [15, 3.5]),
  line("line", [15.7, 3.5], [17, 3.5], [17, 4.4]),
  line("line", [13, 4.5], [14, 4.5]),
  line("line", [13, 5.5], [13.5, 5.5], [13.5, 5.8], [14.5, 5.8]),
  line("line", [13, 6.5], [14, 6.5], [14, 7], [14.5, 7]),
];

/** The PCB: the board and its holes, each part's package and pads, then the tracks with their 45° corners. */
const PCB: Stroke[] = [
  roundRect(1, 0.8, 19, 10.2, 0.7, "line", 0.3),
  ...[
    [1.9, 1.7],
    [18.1, 1.7],
    [1.9, 9.3],
    [18.1, 9.3],
  ].map(([x, y]) => ring(x, y, 0.35, "frame", 0.5)),
  // J1, the USB-C socket at the edge
  rect(1, 4, 3, 6.6, "frame"),
  ...[4.5, 5.3, 6.1].map((y) => pad(3.2, y - 0.17, 3.7, y + 0.17)),
  bar(1.3, 3.45, 0.9, "dim", 0.5),
  // U1, the controller in its package
  rect(8, 3, 12, 7, "frame"),
  dot(8.45, 3.45, 0.12, "frame"),
  ...[3.7, 4.5, 5.3, 6.1].flatMap((y) => [pad(7.3, y - 0.17, 7.85, y + 0.17), pad(12.15, y - 0.17, 12.7, y + 0.17)]),
  ...[8.7, 9.5, 10.3, 11.1].flatMap((x) => [pad(x - 0.17, 2.3, x + 0.17, 2.85), pad(x - 0.17, 7.15, x + 0.17, 7.7)]),
  bar(12.4, 2.55, 0.8, "dim", 0.5),
  // J2, the header
  rect(16.4, 2.9, 17.6, 8.1, "frame"),
  ...[3.5, 4.5, 5.5, 6.5, 7.5].map((y) => ({ ...ring(17, y, 0.28, "pad"), weight: 0.6 })),
  bar(16.4, 2.4, 0.9, "dim", 0.5),
  // the small parts
  pad(5, 2, 5.4, 2.4),
  pad(5.8, 2, 6.2, 2.4),
  pad(14, 2, 14.4, 2.4),
  pad(14.8, 2, 15.2, 2.4),
  pad(5, 8, 5.4, 8.4),
  pad(5.8, 8, 6.2, 8.4),
  pad(14, 8, 14.4, 8.4),
  pad(14.8, 8, 15.2, 8.4),
  bar(7.2, 9.55, 5.6, "dim", 0.4),
  // the tracks
  line("line", [3.7, 4.5], [7.3, 4.5]),
  line("line", [3.7, 5.3], [7.3, 5.3]),
  line("line", [3.7, 6.1], [4.6, 6.1], [5.2, 6.7], [5.2, 8]),
  line("line", [7.3, 3.7], [6.8, 3.7], [6, 2.9], [6, 2.4]),
  line("line", [7.3, 6.1], [6.8, 6.1], [6, 6.9], [6, 8]),
  line("line", [12.7, 3.7], [15.5, 3.7], [15.7, 3.5], [16.72, 3.5]),
  line("line", [12.7, 4.5], [16.72, 4.5]),
  line("line", [12.7, 5.3], [15.2, 5.3], [15.4, 5.5], [16.72, 5.5]),
  line("line", [12.7, 6.1], [15.2, 6.1], [15.6, 6.5], [16.72, 6.5]),
  line("line", [11.1, 2.3], [11.2, 2.2], [14, 2.2]),
  line("line", [11.1, 7.7], [11.6, 8.2], [14, 8.2]),
  line("line", [15.2, 8.2], [16, 8.2], [16.72, 7.5]),
  line("line", [8.7, 7.7], [8.7, 8.9]),
  ring(8.7, 9.12, 0.22, "line", 0.6),
  line("line", [9.5, 2.3], [9.5, 1.55]),
  ring(9.5, 1.33, 0.22, "line", 0.6),
];

/** The BOM: its heads, then a row per part — the part's mark, its name, value, package and count, then its tick. */
const BOM: Stroke[] = (() => {
  const out: Stroke[] = [bar(2.4, 1.2, 0.9, "dim", 0.4), bar(4, 1.2, 1.8, "dim", 0.4), bar(11, 1.2, 2, "dim", 0.4), bar(16.2, 1.2, 1, "dim", 0.4)];
  out.push(line("frame", [1, 1.9], [19, 1.9]));
  const rows: { mark: "chip" | "res" | "cap" | "led" | "conn"; name: number; pkg: number }[] = [
    { mark: "chip", name: 5.4, pkg: 2.6 },
    { mark: "chip", name: 4.2, pkg: 2.2 },
    { mark: "res", name: 3.2, pkg: 1.6 },
    { mark: "cap", name: 3.6, pkg: 1.6 },
    { mark: "led", name: 2.8, pkg: 1.4 },
    { mark: "conn", name: 4.6, pkg: 2.4 },
    { mark: "conn", name: 3.8, pkg: 2 },
  ];
  rows.forEach((r, i) => {
    const y = 2.8 + i * 1.15;
    if (r.mark === "chip") out.push(rect(1.05, y - 0.32, 1.75, y + 0.32, "line", 0.5));
    if (r.mark === "res") out.push({ ...line("line", [1, y], [1.15, y - 0.25], [1.35, y + 0.25], [1.55, y - 0.25], [1.75, y]), weight: 0.5 });
    if (r.mark === "cap") out.push(line("line", [1.25, y - 0.32], [1.25, y + 0.32]), line("line", [1.55, y - 0.32], [1.55, y + 0.32]));
    if (r.mark === "led") out.push({ pts: [[1.05, y - 0.32], [1.05, y + 0.32], [1.65, y]], closed: true, tone: "line", weight: 0.5 });
    if (r.mark === "conn") out.push(rect(1.05, y - 0.32, 1.75, y + 0.32, "line", 0.5), dot(1.4, y, 0.09));
    out.push(bar(2.4, y, 0.9, "key"), bar(4, y, r.name), bar(11, y, r.pkg, "dim"), bar(16.2, y, 0.4));
    out.push({ ...line("line", [18.3, y], [18.55, y + 0.25], [19, y - 0.25]), weight: 0.8 });
    if (i < rows.length - 1) out.push(line("frame", [1, y + 0.58], [19, y + 0.58]));
  });
  return out;
})();

/** The firmware: line numbers and the gutter, then each line typed in turn (a keyword, a name, its marks). */
const FIRMWARE: Stroke[] = (() => {
  const out: Stroke[] = [{ ...line("frame", [2.4, 0.6], [2.4, 10.4]), weight: 0.2 }];
  const lines: [number, [Tone, number][]][] = [
    [0, [["key", 2.4], ["text", 4.6]]],
    [0, [["key", 2.4], ["text", 3.6]]],
    [0, []],
    [0, [["key", 1.4], ["text", 2.6], ["dim", 0.6], ["dim", 0.3]]],
    [1, [["text", 2.8], ["dim", 0.3], ["text", 1.8], ["dim", 0.6], ["text", 2.4], ["dim", 0.5]]],
    [1, [["text", 3.4], ["dim", 0.3], ["text", 2.2], ["dim", 0.6], ["text", 3], ["dim", 0.5]]],
    [0, [["dim", 0.3]]],
    [0, []],
    [0, [["key", 1.4], ["text", 2], ["dim", 0.6], ["dim", 0.3]]],
    [1, [["key", 0.9], ["dim", 0.3], ["text", 3.2], ["dim", 0.6], ["dim", 0.3]]],
    [2, [["text", 3], ["dim", 0.3], ["text", 2], ["dim", 0.6], ["text", 4], ["dim", 0.5]]],
    [0, [["dim", 0.3]]],
  ];
  lines.forEach(([indent, tokens], i) => {
    const y = 1.1 + i * 0.83;
    out.push(bar(1.6 - (i >= 9 ? 0.3 : 0), y, i >= 9 ? 0.6 : 0.3, "dim", 0.3));
    let x = 3.2 + indent;
    for (const [tone, len] of tokens) {
      out.push(bar(x, y, len, tone));
      x += len + 0.35;
    }
  });
  return out;
})();

const SCENES: Partial<Record<BuildItemKind, { strokes: Stroke[]; pen: "dot" | "caret" }>> = {
  wiring: { strokes: SCHEMATIC, pen: "dot" },
  pcb: { strokes: PCB, pen: "dot" },
  parts: { strokes: BOM, pen: "dot" },
  code: { strokes: FIRMWARE, pen: "caret" },
};

// ---- drawing ----

type Ink = { dot: string; quiet: string; ink: string; pen: string; thin: number; thick: number; muted: number };

function inkOf(el: Element): Ink {
  const s = getComputedStyle(el);
  const v = (name: string) => s.getPropertyValue(name).trim();
  const num = (name: string, fallback: number) => {
    const n = parseFloat(v(name));
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  return {
    dot: v("--color-border-strong") || "gray",
    quiet: v("--color-icon-disabled") || "gray",
    ink: v("--color-icon-default") || "gray",
    pen: v("--color-icon-brand") || "violet",
    thin: num("--border-width-1", 1),
    thick: num("--border-width-2", 2),
    muted: num("--opacity-muted", 0.6),
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const segLen = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function lengthOf(s: Stroke): number {
  if (s.dot) return 0.5 * (s.weight ?? 1);
  let n = 0;
  for (let i = 1; i < s.pts.length; i += 1) n += segLen(s.pts[i - 1], s.pts[i]);
  if (s.closed) n += segLen(s.pts[s.pts.length - 1], s.pts[0]);
  return n * (s.weight ?? 1);
}

/** The points of a stroke up to a share of it (0–1), and where that share ends. */
function partOf(s: Stroke, share: number): { pts: Pt[]; end: Pt } {
  const all = s.closed ? [...s.pts, s.pts[0]] : s.pts;
  let total = 0;
  for (let i = 1; i < all.length; i += 1) total += segLen(all[i - 1], all[i]);
  let left = total * share;
  const pts: Pt[] = [all[0]];
  for (let i = 1; i < all.length; i += 1) {
    const len = segLen(all[i - 1], all[i]);
    if (left >= len) {
      pts.push(all[i]);
      left -= len;
      continue;
    }
    const k = len ? left / len : 0;
    const end: Pt = [all[i - 1][0] + (all[i][0] - all[i - 1][0]) * k, all[i - 1][1] + (all[i][1] - all[i - 1][1]) * k];
    pts.push(end);
    return { pts, end };
  }
  return { pts, end: all[all.length - 1] };
}

type Look = { color: string; width: number; alpha: number; cap: CanvasLineCap; fill: boolean };

function lookOf(tone: Tone, ink: Ink, u: number): Look {
  const barW = Math.max(ink.thick, u * 0.2);
  switch (tone) {
    case "frame":
      return { color: ink.quiet, width: ink.thin, alpha: 1, cap: "butt", fill: false };
    case "pad":
      return { color: ink.ink, width: ink.thin, alpha: 1, cap: "butt", fill: true };
    case "text":
      return { color: ink.ink, width: barW, alpha: ink.muted, cap: "round", fill: false };
    case "key":
      return { color: ink.pen, width: barW, alpha: ink.muted, cap: "round", fill: false };
    case "dim":
      return { color: ink.quiet, width: barW, alpha: 1, cap: "round", fill: false };
    default:
      return { color: ink.ink, width: ink.thick, alpha: 1, cap: "round", fill: false };
  }
}

function path(ctx: CanvasRenderingContext2D, pts: Pt[], at: (p: Pt) => Pt, closed: boolean) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = at(p);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (closed) ctx.closePath();
}

/** Draws a piece at a share (0–1) of its strokes; the rest is the faint guide. Returns the pen's place. */
function drawStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  lengths: number[],
  total: number,
  share: number,
  at: (p: Pt) => Pt,
  u: number,
  ink: Ink,
  guide: number,
  inking: boolean,
): Pt | null {
  let reached = share * total;
  let pen: Pt | null = null;
  ctx.lineJoin = "round";
  strokes.forEach((s, i) => {
    const len = lengths[i];
    const look = lookOf(s.tone, ink, u);
    const done = reached >= len;
    const part = done ? 1 : Math.max(0, reached / (len || 1));
    reached -= len;
    // The guide: what is still to come, faint.
    if (!done && guide > 0) {
      ctx.globalAlpha = guide;
      if (s.dot) {
        ctx.fillStyle = ink.quiet;
        const [x, y] = at(s.pts[0]);
        ctx.beginPath();
        ctx.arc(x, y, s.dot * u, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = ink.quiet;
        ctx.lineWidth = look.cap === "round" && s.tone !== "line" ? look.width : ink.thin;
        ctx.lineCap = look.cap;
        path(ctx, s.pts, at, !!s.closed);
        ctx.stroke();
      }
    }
    if (part <= 0) return;
    const drawing = !done;
    const color = drawing && inking ? ink.pen : look.color;
    ctx.globalAlpha = drawing && inking ? 1 : look.alpha;
    if (s.dot) {
      ctx.fillStyle = color;
      const [x, y] = at(s.pts[0]);
      ctx.beginPath();
      ctx.arc(x, y, s.dot * u * (done ? 1 : part), 0, Math.PI * 2);
      ctx.fill();
      if (drawing) pen = s.pts[0];
      return;
    }
    const shown = done ? { pts: s.pts, end: s.pts[s.pts.length - 1] } : partOf(s, part);
    if (done && look.fill) {
      ctx.fillStyle = color;
      path(ctx, s.pts, at, true);
      ctx.fill();
      return;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = look.width;
    ctx.lineCap = look.cap;
    path(ctx, shown.pts, at, done && !!s.closed);
    ctx.stroke();
    if (drawing) pen = shown.end;
  });
  ctx.globalAlpha = 1;
  return pen;
}

// ---- the 3D Module: an enclosure printed layer by layer round its board, turning slowly ----

type P3 = readonly [number, number, number];
const BOX = { hx: 4, hz: 2.5, h: 3, board: 0.6 };

function box(y: number, hx = BOX.hx, hz = BOX.hz): P3[] {
  return [
    [-hx, y, -hz],
    [hx, y, -hz],
    [hx, y, hz],
    [-hx, y, hz],
  ];
}

function drawModule(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  angle: number,
  share: number,
  t: number,
  ink: Ink,
  guide: number,
  inking: boolean,
): [number, number] | null {
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  const proj = (p: P3): [number, number, number] => {
    const X = p[0] * c - p[2] * sn;
    const Z = p[0] * sn + p[2] * c;
    return [cx + X * s, cy - p[1] * s * 0.92 + Z * s * 0.42, Z];
  };
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // An edge: drawn behind (away from the eye) at the muted level, so the box reads as a solid.
  const edge = (a: P3, b: P3, color: string, width: number, alpha = 1) => {
    const pa = proj(a);
    const pb = proj(b);
    const back = (pa[2] + pb[2]) / 2 < -0.6;
    ctx.globalAlpha = alpha * (back ? ink.muted * 0.75 : 1);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pa[0], pa[1]);
    ctx.lineTo(pb[0], pb[1]);
    ctx.stroke();
  };
  const loop = (pts: P3[], color: string, width: number, alpha = 1, upTo = 1): [number, number] | null => {
    const n = pts.length;
    const segs = n * upTo;
    let end: [number, number] | null = null;
    for (let i = 0; i < n; i += 1) {
      if (segs <= i) break;
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const k = Math.min(1, segs - i);
      const m: P3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      edge(a, m, color, width, alpha);
      const pm = proj(m);
      end = [pm[0], pm[1]];
    }
    return end;
  };
  const on = (p: P3): [number, number] => {
    const q = proj(p);
    return [q[0], q[1]];
  };

  // The guide: the whole box, faint.
  if (guide > 0) {
    ctx.save();
    ctx.globalAlpha = guide;
    loop(box(0), ink.quiet, ink.thin, guide);
    loop(box(BOX.h), ink.quiet, ink.thin, guide);
    for (const p of box(0)) edge(p, [p[0], BOX.h, p[2]], ink.quiet, ink.thin, guide);
    ctx.restore();
  }

  const color = (drawing: boolean) => (drawing && inking ? ink.pen : ink.ink);
  let pen: [number, number] | null = null;

  // 1 · the floor.
  const floor = smooth(0, 1, share / 0.12);
  if (share > 0) pen = loop(box(0), color(floor < 1), ink.thick, 1, floor);
  if (share < 0.12) return pen;

  // 2 · the posts, the board on them and its chip.
  const boardShare = Math.min(1, (share - 0.12) / 0.24);
  const posts = box(BOX.board, 3, 1.7).map((p) => [p[0], 0, p[2]] as P3);
  for (const p of posts) edge(p, [p[0], BOX.board * Math.min(1, boardShare * 3), p[2]], ink.ink, ink.thick);
  if (boardShare > 0.33) {
    const k = (boardShare - 0.33) / 0.67;
    pen = loop(box(BOX.board, 3, 1.7), color(k < 1), ink.thick, 1, Math.min(1, k * 1.4)) ?? pen;
    if (k > 0.7) loop(box(BOX.board, 1, 0.8), ink.ink, ink.thin, 1, Math.min(1, (k - 0.7) / 0.3));
  }
  if (share < 0.36) return pen;

  // 3 · the walls, a layer at a time: the printed layers faint, the one being laid in the pen's colour.
  const wall = Math.min(1, (share - 0.36) / 0.5);
  const height = BOX.h * wall;
  for (let y = 0.3; y < height - 0.05; y += 0.3) loop(box(y), ink.quiet, ink.thin, ink.muted);
  for (const p of box(0)) edge(p, [p[0], height, p[2]], ink.ink, ink.thick);
  // The port on the front, once the wall is high enough to show it.
  if (height > 1.7) {
    const front = (x: number, y: number): P3 => [x, y, BOX.hz];
    const port: P3[] = [front(-1.2, 0.9), front(1.2, 0.9), front(1.2, 1.7), front(-1.2, 1.7)];
    loop(port, ink.ink, ink.thin);
  }
  const layer = box(height);
  loop(layer, color(wall < 1), ink.thick);
  if (wall < 1) {
    // The nozzle goes round the layer it lays.
    const k = (t * 0.32) % 1;
    const at = k * 4;
    const i = Math.floor(at);
    const a = layer[i % 4];
    const b = layer[(i + 1) % 4];
    const f = at - i;
    return on([a[0] + (b[0] - a[0]) * f, a[1], a[2] + (b[2] - a[2]) * f]);
  }
  if (share < 0.86) return pen;

  // 4 · the lid and its seam.
  const lid = Math.min(1, (share - 0.86) / 0.14);
  pen = loop(box(BOX.h), color(lid < 1), ink.thick, 1, lid);
  if (lid > 0.6) loop(box(BOX.h - 0.35), ink.ink, ink.thin, 1, (lid - 0.6) / 0.4);
  return lid < 1 ? pen : null;
}

/** The forming canvas, behind the panel: the dot grid over the whole panel, the piece drawn in `stage` (the box the
 *  panel keeps above its words, 20 × 11 grid steps), the dots under `words` kept quiet so they read. */
export function PieceForming({
  kind,
  progress,
  state,
  stage,
  words,
}: {
  kind: BuildItemKind;
  progress: number;
  state: FormingState;
  stage: React.RefObject<HTMLElement | null>;
  words: React.RefObject<HTMLElement | null>;
}) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  // What the drawing follows, read each frame (the loop is set up once per piece).
  const live = React.useRef({ progress, state });
  const redraw = React.useRef<() => void>(() => {});

  React.useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const still = () => reduced.matches || live.current.state !== "building";
    const scene = SCENES[kind];
    const lengths = scene ? scene.strokes.map(lengthOf) : [];
    const total = lengths.reduce((n, l) => n + l, 0) || 1;
    let ink = inkOf(canvas);
    let w = 0;
    let h = 0;
    let st = { x: 0, y: 0, w: 1, h: 1 };
    let wd = { x: 0, y: 0, w: 0, h: 0 };
    let shown = live.current.progress;
    let angle = -0.6;
    let raf = 0;
    let last = 0;
    // Where the pen was last frame: the dots round it light (drawn before the piece, so they sit under it).
    const penAt = { current: null as [number, number] | null };

    const draw = (t: number, moving: boolean) => {
      ctx.clearRect(0, 0, w, h);
      if (!w || !h) return;
      const { state: now } = live.current;
      const u = st.w / COLS;
      const share = now === "failed" || now === "waiting" ? 0 : Math.min(1, Math.max(0, shown / 100));
      const guide = now === "waiting" ? 0.32 : now === "failed" ? 0.12 : 0.16;
      const inking = moving && now === "building";
      const at = (p: Pt): Pt => [st.x + p[0] * u, st.y + p[1] * u];

      // The dots: the drawing's own grid, over the whole panel, quiet at the edges and under the words.
      const cx = st.x + st.w / 2;
      const cy = st.y + st.h / 2;
      const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) || 1;
      const x0 = st.x - Math.ceil(st.x / u) * u;
      const y0 = st.y - Math.ceil(st.y / u) * u;
      const lit = penAt.current;
      for (let x = x0; x <= w; x += u) {
        for (let y = y0; y <= h; y += u) {
          const edge = 1 - smooth(0.5, 1.02, Math.hypot(x - cx, y - cy) / far);
          if (edge <= 0) continue;
          const inWords =
            wd.w > 0 &&
            x > wd.x - u * 0.6 &&
            x < wd.x + wd.w + u * 0.6 &&
            y > wd.y - u * 0.6 &&
            y < wd.y + wd.h + u * 0.6;
          if (inWords) continue;
          ctx.globalAlpha = ink.muted * edge * 0.8;
          ctx.fillStyle = ink.dot;
          ctx.beginPath();
          ctx.arc(x, y, ink.thin, 0, Math.PI * 2);
          ctx.fill();
          if (inking && lit) {
            const near = Math.exp(-((Math.hypot(x - lit[0], y - lit[1]) / (u * 2.2)) ** 2));
            if (near > 0.04) {
              ctx.globalAlpha = Math.min(1, near) * edge;
              ctx.fillStyle = ink.pen;
              ctx.beginPath();
              ctx.arc(x, y, ink.thin * (1 + near * 0.8), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      ctx.globalAlpha = 1;

      let pen: Pt | [number, number] | null = null;
      if (scene) {
        const p = drawStrokes(ctx, scene.strokes, lengths, total, share, at, u, ink, guide, inking);
        pen = p ? at(p) : null;
      } else {
        const s = Math.min(st.w / 12, st.h / 7.4);
        pen = drawModule(ctx, cx, cy + (BOX.h * s * 0.92) / 2 - s * 0.2, s, angle, share, t, ink, guide, inking);
      }
      penAt.current = pen ? [pen[0], pen[1]] : null;

      // The pen: a dot (a caret in the code) where the line is being drawn.
      if (inking && pen) {
        ctx.fillStyle = ink.pen;
        ctx.strokeStyle = ink.pen;
        if (scene?.pen === "caret") {
          const on = (Math.sin(t * 6) + 1) / 2 > 0.25;
          if (on) {
            ctx.globalAlpha = 1;
            ctx.lineWidth = ink.thick;
            ctx.lineCap = "butt";
            ctx.beginPath();
            ctx.moveTo(pen[0] + ink.thick * 2, pen[1] - u * 0.32);
            ctx.lineTo(pen[0] + ink.thick * 2, pen[1] + u * 0.32);
            ctx.stroke();
          }
        } else {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(pen[0], pen[1], ink.thick * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.35 * (0.6 + 0.4 * Math.sin(t * 4));
          ctx.lineWidth = ink.thin;
          ctx.beginPath();
          ctx.arc(pen[0], pen[1], ink.thick * 3 + Math.sin(t * 4) * ink.thick * 0.6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };
    const size = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = box.width;
      h = box.height;
      const sb = stage.current?.getBoundingClientRect();
      st = sb ? { x: sb.left - box.left, y: sb.top - box.top, w: sb.width || 1, h: sb.height || 1 } : { x: 0, y: 0, w, h };
      const wb = words.current?.getBoundingClientRect();
      wd = wb ? { x: wb.left - box.left, y: wb.top - box.top, w: wb.width, h: wb.height } : { x: 0, y: 0, w: 0, h: 0 };
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (still()) {
        shown = live.current.progress;
        draw(0, false);
      }
    };
    const loop = (now: number) => {
      const t = now / 1000;
      const dt = last ? Math.min(0.05, t - last) : 1 / 60;
      last = t;
      const target = live.current.progress;
      // Eased toward the build's progress; a piece tried again starts over at once.
      shown = target < shown - 1 ? target : shown + (target - shown) * (1 - Math.exp(-dt * 2.4));
      angle += dt * 0.16;
      draw(t, true);
      raf = window.requestAnimationFrame(loop);
    };
    const run = () => {
      window.cancelAnimationFrame(raf);
      last = 0;
      if (still()) {
        shown = live.current.progress;
        draw(0, false);
      } else raf = window.requestAnimationFrame(loop);
    };
    redraw.current = run;

    size();
    run();
    const resized = new ResizeObserver(size);
    resized.observe(canvas);
    if (stage.current) resized.observe(stage.current);
    if (words.current) resized.observe(words.current);
    const themed = new MutationObserver(() => {
      ink = inkOf(canvas);
      if (still()) draw(0, false);
    });
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    reduced.addEventListener("change", run);
    return () => {
      window.cancelAnimationFrame(raf);
      resized.disconnect();
      themed.disconnect();
      reduced.removeEventListener("change", run);
      redraw.current = () => {};
    };
  }, [kind, stage, words]);

  // A new state (stopped, going on) starts or stops the motion; a new progress while still is drawn at once.
  React.useEffect(() => {
    live.current = { progress, state };
    redraw.current();
  }, [state, progress]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
