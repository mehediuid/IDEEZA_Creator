// A built product's board, laid out and routed the way a person would hand it over (owner 2026-12-06: "the PCB
// should look real, everything arranged nicely"; 2026-12-07: "Yes, add footprints"). It is still the editor's own
// Convert of the build's schematic (schematic-to-pcb.ts), so Import Changes keeps every part where it is; only three
// things are added:
//
// - Every part is its real package (build-land.ts) at its real size, placed the way the sheet reads: the schematic's
//   columns (what plugs in · power · the controller · what it drives) become the board's columns left to right, each
//   column's parts top to bottom. A socket sits on the left edge with its opening over it, a radio module's antenna
//   on the top edge; the rest of a column is centred.
// - The board is fitted to its parts and their routing channels (1 mm = 10 px), with a mounting hole in each corner
//   that is clear of the parts and the product's name on the silkscreen.
// - Every net is routed as a two-layer board is — signals first, then the supplies, ground last — by a small grid
//   router that keeps clear of pads, part bodies, an antenna, holes and other nets' copper, with 45° corners. Signals
//   run 0.25 mm wide and the supplies 0.5 mm (0.25 mm into a pad too fine for it), 0.15 mm apart. It stays on the top
//   copper where it can and drops through a via to the bottom copper where tracks would cross. A connection it can't
//   route stays an airwire, as the editor's own Auto-Route would leave it.
//
// Pure and deterministic, relative imports only (node:test).

import { convertWithPads, footprintShapeOf, isBoardPart, type FootprintShape } from "./schematic-to-pcb";
import type { CanvasObject } from "./types";

type Pt = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };

/** The board's top-left corner on the canvas (pcb-canvas.tsx draws the board from here). */
const BOARD_AT = 60;
/** Room between two columns' parts and between two parts in a column: routing channels. */
const COL_GAP = 50;
const ROW_GAP = 40;
/** Margins from the board edge to the parts' area: room for the corner holes, and below for the silkscreen line. */
const SIDE = 40;
const TOP = 30;
const BOTTOM = 44;
/** Copper stays this far from the board edge. */
const EDGE = 10;
const HOLE_INSET = 30;
const HOLE_R = 11;
/** How far a part keeps from a corner hole's side of the board, across or down: the hole's inset, its radius and room. */
const CORNER = HOLE_INSET + HOLE_R + 13;

// The router's grid and clearances (px; 1 mm = 10 px). A signal is 0.25 mm wide and a supply 0.5 mm, copper keeps
// 0.15 mm from other copper; a track's centreline keeps w/2 + 0.15 mm off another net's pad.
const G = 2.5;
/** A mil in board px (1 mm = 10 px): the router claims room for a track at its true width. */
const MIL_PX = 0.254;
const SIGNAL_W = 10 * MIL_PX;
const POWER_W = 20 * MIL_PX;
const GAP = 1.5;
const WIDTHS = [SIGNAL_W, POWER_W] as const;
/** The same widths as the PCB software stores a track's width: in mil (10 mil = 0.254 mm, 20 mil = 0.508 mm). The
 *  router works in px; the tracks it writes carry mil, which the DRC, the 3D board and the exports read (a px number
 *  written as mil made a 0.25 mm signal read as 0.064 mm and fail the design check: owner 2026-12-08). */
const WIDTHS_MIL = [10, 20] as const;
const PAD_CLEAR = WIDTHS.map((w) => w / 2 + GAP);
/** How far a track of width class `t` keeps a track of class `u` off: both half widths and the gap between them (so
 *  two 0.25 mm tracks may pass 0.4 mm apart, as out of a 0.5 mm pitch part's pins). */
const CLAIM = WIDTHS.map((w) => WIDTHS.map((v) => w / 2 + GAP + v / 2));
const BODY_CLEAR = 2;
const TURN = 4 * G;
const MITRE = 5;
// Vias: 24 mil across with a 12 mil drill (the editor's default via, 0.6 mm = 6 px); going through the board costs
// as much as 16 steps.
const VIA_MIL = 24;
const VIA_DRILL_MIL = 12;
const VIA_R = (VIA_MIL * 0.254) / 2;
const VIA_CLAIM = WIDTHS.map((v) => VIA_R + GAP + v / 2);
const VIA_COST = 16 * G;
/** A step's cost by layer [top, bottom] and way [across, up and down]: as two-layer boards are drawn, the top runs
 *  mostly across and the bottom mostly up and down, so the two layers cross instead of crowding each other. */
const STEP: ReadonlyArray<readonly [number, number]> = [
  [1, 1.5],
  [1.6, 1.1],
];
/** How many times one connection may be taken up to make way for another. */
const RIPS = 3;
/** When a connection looks for its way past others' copper, each step over it costs this much more: the way that
 *  takes up the fewest other connections is found, not just the shortest. */
const RIP_STEP = 10 * G;
/** How far past a pad its own way out reaches. */
const FAN_OUT = 10;

export type SeedBoard = {
  /** Footprints, tracks, any airwire left, holes and the silkscreen line — all scope "pcb". */
  objects: CanvasObject[];
  /** The doc's `pcbBoard`, in canvas px. */
  board: { width: number; height: number };
  /** Connections left as airwires (no way found on either layer). */
  airwires: number;
  /** Connections routed as copper. */
  routed: number;
  /** Vias the routing put in, where a track goes to the bottom layer and back. */
  vias: number;
};

const snap = (v: number, to = 5) => Math.round(v / to) * to;
const up10 = (v: number) => Math.ceil(v / 10) * 10;

/** The sheet's parts as Convert lists them, in columns, each column top to bottom. The build's sheet gives each part
 *  its place on the board (`props.board`: column and place in it, in reading order), whatever row or column it sits
 *  in on the sheet; any other sheet's columns go by their x, top to bottom by y. */
function columnsOf(parts: CanvasObject[]): number[][] {
  const placeOf = (p: CanvasObject) => {
    const b = (p.props as Record<string, unknown> | undefined)?.board as { col?: unknown; at?: unknown } | undefined;
    return b && typeof b.col === "number" && typeof b.at === "number" ? { col: b.col, at: b.at } : null;
  };
  const placed = parts.length > 0 && parts.every((p) => placeOf(p));
  const keyOf = (p: CanvasObject) => (placed ? placeOf(p)!.col : Math.round(p.x));
  const orderOf = (p: CanvasObject) => (placed ? placeOf(p)!.at : p.y);
  const keys = [...new Set(parts.map(keyOf))].sort((a, b) => a - b);
  return keys.map((key) =>
    parts
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => keyOf(p) === key)
      .sort((a, b) => orderOf(a.p) - orderOf(b.p))
      .map(({ i }) => i),
  );
}

/** How far a footprint reaches from its centre each way: its pads, its body and any keep-out. */
function reachOf(s: FootprintShape): { l: number; r: number; t: number; b: number } {
  const boxes: Box[] = [s.body, ...s.keepout, ...s.pads];
  return {
    l: Math.max(...boxes.map((q) => -(q.x - q.w / 2))),
    r: Math.max(...boxes.map((q) => q.x + q.w / 2)),
    t: Math.max(...boxes.map((q) => -(q.y - q.h / 2))),
    b: Math.max(...boxes.map((q) => q.y + q.h / 2)),
  };
}

/** The build's board, from its schematic, with `label` (the product's name) on its silkscreen. */
export function seedBoardOf(sheet: CanvasObject[], label: string): SeedBoard {
  const parts = sheet.filter((o) => (o.scope ?? "schematic") === "schematic" && isBoardPart(o));
  const shapes = parts.map((p) => footprintShapeOf(p)!);
  const reach = shapes.map(reachOf);
  const cols = columnsOf(parts);
  // A socket belongs on the left edge only in the first column, an antenna on the top edge only as its column's
  // first part; anywhere else the part is placed as any other.
  const edgeOf = (i: number, c: number, r: number) => {
    const side = shapes[i].edge?.side;
    return side === "left" && c === 0 ? "left" : side === "top" && r === 0 ? "top" : null;
  };
  cols.forEach((col) => col.sort((a, b) => (shapes[b].edge?.side === "top" ? 1 : 0) - (shapes[a].edge?.side === "top" ? 1 : 0)));

  // Across: each column as wide as its widest part, a channel between columns; a socket's front past the left edge.
  const x: number[] = new Array(parts.length);
  let left = BOARD_AT + SIDE;
  let right = left;
  cols.forEach((col, c) => {
    const inner = col.filter((i, r) => edgeOf(i, c, r) !== "left");
    const w = Math.max(0, ...inner.map((i) => reach[i].l + reach[i].r));
    for (const [r, i] of col.entries()) {
      if (edgeOf(i, c, r) === "left") {
        const front = shapes[i].body.x - shapes[i].body.w / 2;
        x[i] = snap(BOARD_AT - (shapes[i].edge?.overhang ?? 0) - front);
      } else {
        x[i] = snap(left + (w - (reach[i].l + reach[i].r)) / 2 + reach[i].l);
      }
      right = Math.max(right, x[i] + reach[i].r);
    }
    left = right + COL_GAP;
  });
  const width = up10(right + SIDE - BOARD_AT);

  // Down: each column's parts one under another; a column led by an antenna starts at the top edge, the others are
  // centred in the parts' area. A column whose parts reach a side's corner holes keeps clear of them above and below,
  // as a board keeps its four mounting holes.
  const colH = cols.map((col) => col.reduce((s, i) => s + reach[i].t + reach[i].b, 0) + ROW_GAP * Math.max(0, col.length - 1));
  const topped = cols.map((col, c) => col.length > 0 && edgeOf(col[0], c, 0) === "top");
  const cornered = cols.map((col) =>
    col.some((i) => x[i] - reach[i].l < BOARD_AT + CORNER || x[i] + reach[i].r > BOARD_AT + width - CORNER),
  );
  const above = (c: number) => (cornered[c] ? Math.max(TOP, CORNER) : TOP);
  const below = (c: number) => (cornered[c] ? Math.max(BOTTOM, CORNER) : BOTTOM);
  const toppedTop = (col: number[]) => {
    const s = shapes[col[0]];
    return -(s.body.y - s.body.h / 2) - reach[col[0]].t; // ≤ 0: anything reaching higher than the body's top
  };
  const height = up10(
    Math.max(
      120,
      ...cols.map((col, c) => (topped[c] ? toppedTop(col) + colH[c] + below(c) : above(c) + colH[c] + below(c))),
    ),
  );
  const y: number[] = new Array(parts.length);
  cols.forEach((col, c) => {
    let at = topped[c]
      ? BOARD_AT + (shapes[col[0]].edge?.overhang ? -shapes[col[0]].edge!.overhang : 0) + toppedTop(col)
      : BOARD_AT + above(c) + (height - above(c) - below(c) - colH[c]) / 2;
    for (const i of col) {
      y[i] = snap(at + reach[i].t);
      at += reach[i].t + reach[i].b + ROW_GAP;
    }
  });
  // An antenna's body top on the top edge exactly (snapping may move it a little).
  cols.forEach((col, c) => {
    if (!topped[c]) return;
    const s = shapes[col[0]];
    const shift = BOARD_AT - (y[col[0]] + s.body.y - s.body.h / 2);
    for (const i of col) y[i] += shift;
  });

  const conv = convertWithPads(sheet, [], { placeAt: (_p, i) => ({ x: x[i], y: y[i] }) });
  const footprints = conv.objects.filter((o) => o.kind !== "ratsnest");

  // A corner hole where no part reaches it.
  const clear = (h: Pt) =>
    parts.every((_, i) => {
      const r = reach[i];
      const dx = Math.max(0, Math.abs(h.x - (x[i] + (r.r - r.l) / 2)) - (r.l + r.r) / 2);
      const dy = Math.max(0, Math.abs(h.y - (y[i] + (r.b - r.t) / 2)) - (r.t + r.b) / 2);
      return Math.hypot(dx, dy) > HOLE_R + 12;
    });
  const holes: Pt[] =
    width >= 250 && height >= 180
      ? [
          { x: BOARD_AT + HOLE_INSET, y: BOARD_AT + HOLE_INSET },
          { x: BOARD_AT + width - HOLE_INSET, y: BOARD_AT + HOLE_INSET },
          { x: BOARD_AT + HOLE_INSET, y: BOARD_AT + height - HOLE_INSET },
          { x: BOARD_AT + width - HOLE_INSET, y: BOARD_AT + height - HOLE_INSET },
        ].filter(clear)
      : [];

  // The name on the silkscreen, bottom left between the corner holes; the router keeps copper off it.
  const silk = {
    x: BOARD_AT + (holes.length ? HOLE_INSET + HOLE_R + 8 : EDGE),
    y: BOARD_AT + height - 26,
    text: label.toUpperCase(),
  };
  const silkBox = { x: silk.x, y: silk.y, w: silk.text.length * 8 + 12, h: 18 };
  const routedOut = routeBoard(conv.pads, holes, silkBox, { width, height });

  const extras: CanvasObject[] = [
    ...holes.map((h, i) => ({
      id: `pcb-hole-${i + 1}`,
      kind: "mountingHole",
      x: h.x,
      y: h.y,
      layer: "top",
      scope: "pcb" as const,
      props: { gen: "seed" },
    })),
    {
      id: "pcb-silk-name",
      kind: "text",
      ...silk,
      layer: "topSilk",
      scope: "pcb",
      props: { gen: "seed" },
    },
  ];

  return {
    objects: [...footprints, ...routedOut.objects, ...extras],
    board: { width, height },
    airwires: routedOut.airwires,
    routed: routedOut.routed,
    vias: routedOut.vias,
  };
}

// ───────────────────────────── the router ─────────────────────────────

/** Prim's tree over a net's nodes (each one or more joined pads), as the pad pairs it joins, in the order it grows:
 *  two nodes meet at their nearest pads. */
function treeOf<P extends Pt>(nodes: P[][]): Array<[P, P]> {
  const n = nodes.length;
  if (n < 2) return [];
  const inTree = new Array(n).fill(false);
  inTree[0] = true;
  const out: Array<[P, P]> = [];
  const d = (a: Pt, b: Pt) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  for (let e = 0; e < n - 1; e++) {
    let best = Infinity, pick: [P, P] | null = null, bj = -1;
    for (let i = 0; i < n; i++) {
      if (!inTree[i]) continue;
      for (let j = 0; j < n; j++) {
        if (inTree[j]) continue;
        for (const a of nodes[i])
          for (const b of nodes[j]) {
            const dd = d(a, b);
            if (dd < best) { best = dd; pick = [a, b]; bj = j; }
          }
      }
    }
    inTree[bj] = true;
    out.push(pick!);
  }
  return out;
}

const treeLength = (nodes: Pt[][]) => treeOf(nodes).reduce((s, [a, b]) => s + Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 0);

/** Distance from p to the segment a–b. */
function segDist(p: Pt, a: Pt, b: Pt): number {
  const abx = b.x - a.x, aby = b.y - a.y;
  const L2 = abx * abx + aby * aby;
  const t = L2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / L2));
  return Math.hypot(a.x + t * abx - p.x, a.y + t * aby - p.y);
}

/** Distance between the segments a–b and c–d (0 where they cross). */
function segSegDist(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const cross = (o: Pt, p: Pt, q: Pt) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}

/** A binary min-heap of [cost, state]. */
class Heap {
  private c: number[] = [];
  private s: number[] = [];
  get size() { return this.c.length; }
  push(cost: number, state: number) {
    const c = this.c, s = this.s;
    let i = c.length;
    c.push(cost); s.push(state);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (c[p] <= cost) break;
      c[i] = c[p]; s[i] = s[p]; i = p;
    }
    c[i] = cost; s[i] = state;
  }
  pop(): number {
    const c = this.c, s = this.s;
    const top = s[0];
    const lc = c.pop()!, ls = s.pop()!;
    if (c.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i, mc = lc;
        if (l < c.length && c[l] < mc) { m = l; mc = c[l]; }
        if (r < c.length && c[r] < mc) { m = r; mc = c[r]; }
        if (m === i) break;
        c[i] = c[m]; s[i] = s[m]; i = m;
      }
      c[i] = lc; s[i] = ls;
    }
    return top;
  }
}

const DIRS: ReadonlyArray<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function routeBoard(
  placed: ReturnType<typeof convertWithPads>["pads"],
  holes: Pt[],
  silk: Box,
  board: { width: number; height: number },
): { objects: CanvasObject[]; airwires: number; routed: number; vias: number } {
  const ox = BOARD_AT + EDGE, oy = BOARD_AT + EDGE;
  const nx = Math.floor((board.width - 2 * EDGE) / G) + 1;
  const ny = Math.floor((board.height - 2 * EDGE) / G) + 1;
  const N = nx * ny;
  const px = (i: number) => ox + (i % nx) * G;
  const py = (i: number) => oy + Math.floor(i / nx) * G;
  const cellOf = (p: Pt) => {
    const i = Math.max(0, Math.min(nx - 1, Math.round((p.x - ox) / G)));
    const j = Math.max(0, Math.min(ny - 1, Math.round((p.y - oy) / G)));
    return j * nx + i;
  };
  /** Every cell whose point is within `r` of the box (cx, cy, w, h), or of the segment a–b. */
  const cellsNearBox = (cx: number, cy: number, w: number, h: number, r: number, each: (cell: number) => void) => {
    const x0 = Math.max(0, Math.floor((cx - w / 2 - r - ox) / G)), x1 = Math.min(nx - 1, Math.ceil((cx + w / 2 + r - ox) / G));
    const y0 = Math.max(0, Math.floor((cy - h / 2 - r - oy) / G)), y1 = Math.min(ny - 1, Math.ceil((cy + h / 2 + r - oy) / G));
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const dx = Math.max(0, Math.abs(ox + i * G - cx) - w / 2), dy = Math.max(0, Math.abs(oy + j * G - cy) - h / 2);
        if (dx * dx + dy * dy <= r * r + 1e-9) each(j * nx + i);
      }
  };
  const cellsNearSeg = (a: Pt, b: Pt, r: number, each: (cell: number) => void) => {
    const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r - ox) / G)), x1 = Math.min(nx - 1, Math.ceil((Math.max(a.x, b.x) + r - ox) / G));
    const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - r - oy) / G)), y1 = Math.min(ny - 1, Math.ceil((Math.max(a.y, b.y) + r - oy) / G));
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) if (segDist({ x: ox + i * G, y: oy + j * G }, a, b) <= r) each(j * nx + i);
  };

  // The nets, by name, each pad with its own size; a pad with no net is still copper nothing may touch.
  // A net's pads come in nodes: one pad, or the pads of one net a part joins inside itself (a SOT-223's tab and pin 2,
  // a USB-C socket's two VBUS pads), which a track reaches at whichever is nearer.
  type NetPad = Pt & { w: number; h: number; tht: boolean };
  const nets: Array<{ net: string; power: boolean; nodes: NetPad[][] }> = [];
  const netIndex = new Map<string, number>();
  for (const fp of placed) {
    const joined = new Map<number, NetPad[]>();
    for (const pad of fp.pads) {
      if (!pad.net) continue;
      let k = netIndex.get(pad.net);
      if (k === undefined) { k = nets.length; netIndex.set(pad.net, k); nets.push({ net: pad.net, power: pad.power, nodes: [] }); }
      const p: NetPad = { x: pad.x, y: pad.y, w: pad.w, h: pad.h, tht: !!pad.drill };
      const node = fp.shape.tie ? joined.get(k) : undefined;
      if (node) node.push(p);
      else {
        const fresh = [p];
        nets[k].nodes.push(fresh);
        if (fp.shape.tie) joined.set(k, fresh);
      }
    }
  }

  // Static obstacles. Surface pads and the surface parts' bodies are on the top, a through-hole pad on both layers;
  // holes and an antenna's keep-out go through both layers; a via keeps off the bodies, the holes, the silkscreen line
  // and every pad. A pad's surround belongs to its net (-2 where two nets or an unconnected pad meet), reckoned on
  // each layer for each track width.
  const blockTop = new Uint8Array(N);
  const blockBody = new Uint8Array(N);
  const blockBottom = new Uint8Array(N);
  const blockVia = new Uint8Array(N);
  const padOwner = [WIDTHS.map(() => new Int32Array(N).fill(-1)), WIDTHS.map(() => new Int32Array(N).fill(-1))];
  for (const fp of placed) {
    const b = fp.shape.body;
    if (b.w > 0 && b.h > 0) {
      cellsNearBox(fp.at.x + b.x, fp.at.y + b.y, b.w, b.h, BODY_CLEAR, (c) => {
        if (fp.shape.bodyBlocks) blockBody[c] = 1;
        blockVia[c] = 1;
      });
    }
    for (const k of fp.shape.keepout)
      cellsNearBox(fp.at.x + k.x, fp.at.y + k.y, k.w, k.h, GAP, (c) => { blockTop[c] = 1; blockBottom[c] = 1; blockVia[c] = 1; });
  }
  for (const h of holes)
    cellsNearBox(h.x, h.y, 0, 0, HOLE_R + PAD_CLEAR[1], (c) => { blockTop[c] = 1; blockBottom[c] = 1; blockVia[c] = 1; });
  cellsNearBox(silk.x + silk.w / 2, silk.y + silk.h / 2, silk.w, silk.h, POWER_W / 2, (c) => { blockTop[c] = 1; blockVia[c] = 1; });
  for (const fp of placed)
    for (const pad of fp.pads) {
      // A pad is copper on the top even where it reaches under its part's body (a module's castellated edge).
      cellsNearBox(pad.x, pad.y, pad.w, pad.h, 0, (c) => { blockBody[c] = 0; });
      const owner = pad.net ? netIndex.get(pad.net)! : -2;
      for (const L of pad.drill ? [0, 1] : [0])
        WIDTHS.forEach((_, t) =>
          cellsNearBox(pad.x, pad.y, pad.w, pad.h, PAD_CLEAR[t], (c) => {
            const own = padOwner[L][t];
            own[c] = own[c] === -1 || own[c] === owner ? owner : -2;
          }),
        );
      cellsNearBox(pad.x, pad.y, pad.w, pad.h, PAD_CLEAR[1] + VIA_R, (c) => { blockVia[c] = 1; });
    }
  // Each pad keeps a short way out (a fan-out) — straight out from its part's body, or sideways from a row of pins —
  // so no other net's track can pass close enough to shut it in. Its own lane, the grid line nearest the pad's centre
  // line from the centre out, is the pad's whatever lies around it: on a 0.4–0.5 mm pitch the grid can't sit on the
  // pins, but the track's first stretch is moved onto the pad's own centre line (astar `fit`), where it clears its
  // neighbours as a hand-routed fan-out does.
  const fanOwn = [new Int32Array(N).fill(-1), new Int32Array(N).fill(-1)];
  for (const fp of placed) {
    const bx = fp.at.x + fp.shape.body.x, by = fp.at.y + fp.shape.body.y;
    for (const pad of fp.pads) {
      if (!pad.net) continue;
      const k = netIndex.get(pad.net)!;
      const dx = pad.x - bx, dy = pad.y - by;
      // A long pad points out of its part (a module's castellated edge, a gull-wing lead); a square or round one goes
      // out the nearer side of the part's body, measured against the body's own half-size.
      const bw = Math.max(fp.shape.body.w, 1) / 2, bh = Math.max(fp.shape.body.h, 1) / 2;
      const along = fp.shape.fan
        ? fp.shape.fan === "x"
        : pad.w > pad.h * 1.3 ? true : pad.h > pad.w * 1.3 ? false : Math.abs(dx) / bw >= Math.abs(dy) / bh;
      const sx = along ? Math.sign(dx) || -1 : 0, sy = along ? 0 : Math.sign(dy) || 1;
      // A pad under its part's body (a coin cell's centre contact) keeps its lane out to the body's edge.
      const underBy = fp.shape.bodyBlocks
        ? (along ? bx + sx * bw - pad.x : by + sy * bh - pad.y) * (along ? sx : sy) + BODY_CLEAR + G
        : 0;
      const reach = (along ? pad.w : pad.h) / 2 + FAN_OUT / 2;
      // The way out leaves from under the part's own body too (a small sensor's pads sit under its edge).
      cellsNearBox(pad.x + sx * reach, pad.y + sy * reach, along ? FAN_OUT : pad.w, along ? pad.h : FAN_OUT, 0, (c) => { blockBody[c] = 0; });
      for (const L of pad.drill ? [0, 1] : [0])
        for (const own of padOwner[L])
          cellsNearBox(pad.x + sx * reach, pad.y + sy * reach, along ? FAN_OUT : pad.w, along ? pad.h : FAN_OUT, 0, (c) => {
            if (own[c] === -1) own[c] = k;
          });
      const ci = Math.round((pad.x - ox) / G), cj = Math.round((pad.y - oy) / G);
      const steps = Math.ceil(Math.max((along ? pad.w : pad.h) / 2 + FAN_OUT, underBy) / G);
      for (let d = 0; d <= steps; d++) {
        const i = ci + sx * d, j = cj + sy * d;
        if (i < 0 || j < 0 || i >= nx || j >= ny) break;
        const c = j * nx + i;
        blockBody[c] = 0;
        for (const L of pad.drill ? [0, 1] : [0]) {
          fanOwn[L][c] = fanOwn[L][c] === -1 || fanOwn[L][c] === k ? k : -2;
          for (const own of padOwner[L]) own[c] = fanOwn[L][c] === k ? k : own[c];
        }
      }
    }
  }
  // Cells other nets' tracks keep, on each layer, for a track of each width class.
  const trackOwner = [WIDTHS.map(() => new Int32Array(N).fill(-1)), WIDTHS.map(() => new Int32Array(N).fill(-1))];

  // Signals first (shortest first), then supplies, ground last: the short, tight connections get the straight runs.
  const base = nets
    .map((n, k) => ({ k, rank: n.net === "GND" ? 2 : n.power ? 1 : 0, len: treeLength(n.nodes) }))
    .sort((a, b) => a.rank - b.rank || a.len - b.len || a.k - b.k);

  // A search state is (cell, layer, heading): ((cell * 2 + layer) * 4 + heading).
  const cost = new Float64Array(N * 8);
  const from = new Int32Array(N * 8);

  // Every connection of every net (a tree over its pads), in that order. A supply runs 0.5 mm wide unless one of its
  // pads is narrower than that.
  type Run = { layer: number; pts: Pt[] };
  const edges = base.flatMap(({ k }) =>
    treeOf(nets[k].nodes).map(([a, b]) => {
      const wide = nets[k].power && Math.min(a.w, a.h, b.w, b.h) >= POWER_W;
      return { k, a, b, t: wide ? 1 : 0, rips: 0 };
    }),
  );
  const routes: Array<Run[] | null> = edges.map(() => null);

  const claim = (layer: number, u: number, k: number) => (c: number) => {
    const own = trackOwner[layer][u];
    own[c] = own[c] === -1 || own[c] === k ? k : -2;
  };
  const lay = (e: number) => {
    const runs = routes[e]!, { k, t } = edges[e];
    runs.forEach((run, r) => {
      WIDTHS.forEach((_, u) => {
        for (let s = 0; s < run.pts.length - 1; s++) cellsNearSeg(run.pts[s], run.pts[s + 1], CLAIM[t][u], claim(run.layer, u, k));
        if (r < runs.length - 1) {
          const v = run.pts[run.pts.length - 1];
          cellsNearBox(v.x, v.y, 0, 0, VIA_CLAIM[u], (c) => { claim(0, u, k)(c); claim(1, u, k)(c); });
        }
      });
    });
  };
  const rebuild = () => {
    for (const layer of trackOwner) for (const own of layer) own.fill(-1);
    routes.forEach((r, e) => { if (r) lay(e); });
  };
  const commit = (e: number, runs: Run[]) => {
    routes[e] = runs.map((r) => ({ layer: r.layer, pts: mitred(r.pts, (p, q) => clearCut(p, q, r.layer, e)) }));
    lay(e);
  };
  /** Whether a corner's 45° cut p–q keeps clear of every other net's pad, track and via: the cut runs inside the
   *  corner the grid kept clear, so near a pad or a track it may come too close. */
  const clearCut = (p: Pt, q: Pt, layer: number, e: number) => {
    const { k, t } = edges[e];
    const half = WIDTHS[t] / 2;
    const len = Math.hypot(q.x - p.x, q.y - p.y), n = Math.max(1, Math.ceil(len / 0.5));
    for (const fp of placed)
      for (const pad of fp.pads) {
        if ((pad.net && netIndex.get(pad.net) === k) || (layer === 1 && !pad.drill)) continue;
        for (let i = 0; i <= n; i++) {
          const x = p.x + ((q.x - p.x) * i) / n, y = p.y + ((q.y - p.y) * i) / n;
          const gx = Math.max(0, Math.abs(x - pad.x) - pad.w / 2), gy = Math.max(0, Math.abs(y - pad.y) - pad.h / 2);
          if (Math.hypot(gx, gy) < half + GAP - 1e-6) return false;
        }
      }
    return routes.every((runs, o) => {
      if (!runs || o === e || edges[o].k === k) return true;
      const apart = half + WIDTHS[edges[o].t] / 2 + GAP;
      return runs.every(
        (r, ri) =>
          (r.layer !== layer || r.pts.every((a, j) => j === 0 || segSegDist(p, q, r.pts[j - 1], a) >= apart - 1e-6)) &&
          (ri === runs.length - 1 || segDist(r.pts[r.pts.length - 1], p, q) >= VIA_R + GAP + half - 1e-6),
      );
    });
  };
  /** The connections of other nets whose copper lies in the way of `way` (closer than the clearance). */
  const inTheWay = (way: Run[], k: number, t: number): number[] => {
    const hit: number[] = [];
    const viasOf = (runs: Run[]) => runs.slice(0, -1).map((r) => r.pts[r.pts.length - 1]);
    const wayVias = viasOf(way);
    routes.forEach((runs, e) => {
      if (!runs || edges[e].k === k) return;
      const apart = (WIDTHS[t] + WIDTHS[edges[e].t]) / 2 + GAP;
      const theirVias = viasOf(runs);
      const near = way.some((w) =>
        runs.some(
          (r) =>
            r.layer === w.layer &&
            w.pts.some((p, i) => i > 0 && r.pts.some((q, j) => j > 0 && segSegDist(w.pts[i - 1], p, r.pts[j - 1], q) < apart)),
        ) ||
        theirVias.some((v) => w.pts.some((p, i) => i > 0 && segDist(v, w.pts[i - 1], p) < VIA_R + GAP + WIDTHS[t] / 2)),
      ) || wayVias.some((v) => runs.some((r) => r.pts.some((q, j) => j > 0 && segDist(v, r.pts[j - 1], q) < VIA_R + GAP + WIDTHS[edges[e].t] / 2)));
      if (near) hit.push(e);
    });
    return hit;
  };

  // Route each connection in turn. When one finds no way, look for its way past the other nets' copper only, take
  // up the connections in that way (rip up), route it, and route those again after (each at most RIPS times):
  // the way a person reroutes a crowded corner.
  const queue = edges.map((_, e) => e);
  const failed: number[] = [];
  for (let guard = edges.length * 12; queue.length && guard > 0; guard--) {
    const e = queue.shift()!;
    const { k, a, b, t } = edges[e];
    const runs = astar(a, b, k, t);
    if (runs) { commit(e, runs); continue; }
    const free = edges[e].rips < RIPS ? astar(a, b, k, t, true) : null;
    const victims = free ? inTheWay(free, k, t) : [];
    if (!victims.length) { failed.push(e); continue; }
    edges[e].rips++;
    for (const v of victims) { routes[v] = null; edges[v].rips++; }
    rebuild();
    const again = astar(a, b, k, t);
    if (again) commit(e, again);
    else queue.push(e);
    queue.push(...victims);
  }
  failed.push(...queue);
  failed.sort((x, y) => x - y);

  // The copper, connection by connection; what still has no way stays an airwire, power and ground too, so the
  // board never hides a missing connection.
  const objects: CanvasObject[] = [];
  let routed = 0, vias = 0;
  routes.forEach((runs, e) => {
    if (!runs) return;
    const net = nets[edges[e].k].net;
    let seg = 0;
    runs.forEach((run, r) => {
      for (let s = 0; s < run.pts.length - 1; s++) {
        const p = run.pts[s], q = run.pts[s + 1];
        if (p.x === q.x && p.y === q.y) continue;
        objects.push({
          // One airwire's segments share `pcb-trk-<n>`, so the editor's Re-route can give it back whole.
          id: `pcb-trk-${e}-${seg++}`,
          kind: "track",
          x: p.x, y: p.y, endX: q.x, endY: q.y,
          net,
          width: WIDTHS_MIL[edges[e].t],
          layer: run.layer === 0 ? "top" : "bottom",
          scope: "pcb",
          props: { gen: "route" },
        });
      }
      // Where the run ends and the next begins, a via takes the track through the board.
      if (r < runs.length - 1) {
        const v = run.pts[run.pts.length - 1];
        objects.push({
          id: `pcb-via-${e}-${r}`,
          kind: "via",
          x: v.x, y: v.y,
          rotation: 0,
          net,
          width: VIA_MIL,
          drill: VIA_DRILL_MIL,
          layer: "multi",
          startLayer: "top",
          endLayer: "bottom",
          scope: "pcb",
          props: { gen: "route" },
        });
        vias++;
      }
    });
    routed++;
  });
  failed.forEach((e, i) =>
    objects.push({
      id: `pcb-rats-seed-${i}`,
      kind: "ratsnest",
      x: edges[e].a.x, y: edges[e].a.y, endX: edges[e].b.x, endY: edges[e].b.y,
      net: nets[edges[e].k].net,
      scope: "pcb",
      props: { gen: "convert" },
    }),
  );
  return { objects, airwires: failed.length, routed, vias };

  /** The way from pad a to pad b for net k at track width WIDTHS[t], fewest turns and vias first: runs of corner
   *  points, one per layer stretch (the first and last on the top, ending on the pads' own centres). */
  function astar(a: Pt & { tht?: boolean }, b: Pt & { tht?: boolean }, k: number, t: number, pastTracks = false): Run[] | null {
    const s = cellOf(a), tc = cellOf(b);
    const top = padOwner[0][t], bottom = padOwner[1][t];
    // A pad's own lane is its track's even where another net's track passes close (the track is moved onto the pad's
    // centre line); a via is wider than a track, so it gets no such leave.
    const mine = (L: number, c: number, via = false) =>
      pastTracks || trackOwner[L][t][c] === -1 || trackOwner[L][t][c] === k || (!via && fanOwn[L][c] === k);
    const open = (c: number, L: number, via = false) =>
      L === 0
        ? !blockTop[c] && !blockBody[c] && (top[c] === -1 || top[c] === k) && mine(0, c, via)
        : !blockBottom[c] && (bottom[c] === -1 || bottom[c] === k) && mine(1, c, via);
    // A via needs its own cell and the four around it clear on both layers.
    const viaOk = (c: number) => {
      if (blockVia[c]) return false;
      const ci = c % nx;
      for (const n of [c, c - 1, c + 1, c - nx, c + nx]) {
        if (n < 0 || n >= N || (n === c - 1 && ci === 0) || (n === c + 1 && ci === nx - 1)) continue;
        if (!open(n, 0, true) || !open(n, 1, true)) return false;
      }
      return true;
    };
    // A surface pad is reached on the top; a through-hole pad on either layer.
    const starts = a.tht ? [0, 1] : [0];
    const ends = b.tht ? [0, 1] : [0];
    if (!starts.some((L) => open(s, L)) || !ends.some((L) => open(tc, L))) return null;
    cost.fill(Infinity);
    from.fill(-1);
    const tx = tc % nx, ty = Math.floor(tc / nx);
    const h = (c: number) => (Math.abs((c % nx) - tx) + Math.abs(Math.floor(c / nx) - ty)) * G;
    const heap = new Heap();
    for (const L of starts) {
      if (!open(s, L)) continue;
      for (let d = 0; d < 4; d++) { const st = ((s * 2 + L) << 2) | d; cost[st] = L ? VIA_COST / 2 : 0; heap.push(cost[st] + h(s), st); }
    }
    let end = -1;
    while (heap.size) {
      const st = heap.pop();
      const d = st & 3, L = (st >> 2) & 1, c = st >> 3;
      if (c === tc && (L === 0 || b.tht)) { end = st; break; }
      const here = cost[st];
      // Through the board, same heading.
      if (viaOk(c)) {
        const ns = ((c * 2 + (1 - L)) << 2) | d;
        const nc = here + VIA_COST;
        if (nc < cost[ns]) { cost[ns] = nc; from[ns] = st; heap.push(nc + h(c), ns); }
      }
      const ci = c % nx, cj = Math.floor(c / nx);
      for (let nd = 0; nd < 4; nd++) {
        const ni = ci + DIRS[nd][0], nj = cj + DIRS[nd][1];
        if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
        const n = nj * nx + ni;
        if (!open(n, L)) continue;
        const ns = ((n * 2 + L) << 2) | nd;
        const past = pastTracks && !(trackOwner[L][t][n] === -1 || trackOwner[L][t][n] === k || fanOwn[L][n] === k);
        const nc = here + G * STEP[L][nd >> 1] + (nd === d ? 0 : TURN) + (past ? RIP_STEP : 0);
        if (nc < cost[ns]) { cost[ns] = nc; from[ns] = st; heap.push(nc + h(n), ns); }
      }
    }
    if (end < 0) return null;
    const chain: Array<{ c: number; L: number }> = [];
    for (let st = end; st >= 0; st = from[st]) chain.push({ c: st >> 3, L: (st >> 2) & 1 });
    chain.reverse();
    // Split at the vias (the same cell on both layers), then keep only the corners of each stretch.
    const runs: Array<{ layer: number; cells: number[] }> = [];
    for (const { c, L } of chain) {
      const last = runs[runs.length - 1];
      if (!last || last.layer !== L) runs.push({ layer: L, cells: [c] });
      else last.cells.push(c);
    }
    const out = runs.map(({ layer, cells }) => {
      const pts: Pt[] = [{ x: px(cells[0]), y: py(cells[0]) }];
      for (let i = 1; i < cells.length - 1; i++) {
        const p = cells[i - 1], c = cells[i], n = cells[i + 1];
        if (c - p !== n - c) pts.push({ x: px(c), y: py(c) });
      }
      if (cells.length > 1) pts.push({ x: px(cells[cells.length - 1]), y: py(cells[cells.length - 1]) });
      return { layer, pts };
    });
    // The ends sit on the pads' own centres: the first and last runs move onto them (a grid cell is off by ≤ G/2).
    const fit = (pts: Pt[], end: Pt, i: number, j: number) => {
      const p = pts[i], q = pts[j];
      if (pts.length > 1 && p.y === q.y) { p.y = end.y; if (pts.length > 2) q.y = end.y; }
      else if (pts.length > 1 && p.x === q.x) { p.x = end.x; if (pts.length > 2) q.x = end.x; }
      p.x = end.x; p.y = end.y;
    };
    const first = out[0].pts, last = out[out.length - 1].pts;
    fit(first, a, 0, 1);
    if (last.length > 1) fit(last, b, last.length - 1, last.length - 2);
    // An end run of one straight piece between its pad and a via leans once its pad end moved: the via moves with
    // it, and so does the same via at the end of the neighbouring run (with that run's corner, if it lines up).
    const straighten = (ri: number, viaAtStart: boolean) => {
      const run = out[ri].pts;
      if (run.length !== 2) return;
      const [p, q] = run;
      if (p.x === q.x || p.y === q.y) return;
      const via = viaAtStart ? p : q, pad = viaAtStart ? q : p;
      const axis: "x" | "y" = Math.abs(p.x - q.x) >= Math.abs(p.y - q.y) ? "y" : "x";
      const old = via[axis];
      via[axis] = pad[axis];
      const nb = out[viaAtStart ? ri - 1 : ri + 1].pts;
      const i = viaAtStart ? nb.length - 1 : 0, j = viaAtStart ? nb.length - 2 : 1;
      nb[i][axis] = pad[axis];
      if (nb.length > 2 && nb[j][axis] === old) nb[j][axis] = pad[axis];
    };
    if (out.length > 1) {
      straighten(0, false);
      straighten(out.length - 1, true);
    }
    return out;
  }
}

/** Each right-angle corner cut across at 45°, as a board's tracks are drawn. */
function mitred(pts: Pt[], clear: (p: Pt, q: Pt) => boolean = () => true): Pt[] {
  if (pts.length < 3) return pts;
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = out[out.length - 1], c = pts[i], n = pts[i + 1];
    const l1 = Math.hypot(c.x - p.x, c.y - p.y), l2 = Math.hypot(n.x - c.x, n.y - c.y);
    if (l1 < 1e-6 || l2 < 1e-6) { out.push(c); continue; }
    // The full cut, else half of it, else the corner as it is: whichever keeps clear of the copper around it.
    let cut: [Pt, Pt] | null = null;
    for (const m of [Math.min(MITRE, l1 / 2, l2 / 2), Math.min(MITRE, l1 / 2, l2 / 2) / 2]) {
      if (m < 1) break;
      const a = { x: c.x - ((c.x - p.x) / l1) * m, y: c.y - ((c.y - p.y) / l1) * m };
      const b = { x: c.x + ((n.x - c.x) / l2) * m, y: c.y + ((n.y - c.y) / l2) * m };
      if (clear(a, b)) { cut = [a, b]; break; }
    }
    if (!cut) { out.push(c); continue; }
    out.push(cut[0], cut[1]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
