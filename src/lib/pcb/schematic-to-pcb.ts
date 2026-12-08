// IDEEZA PCB Software — Schematic → PCB 2D converter (v2, native).
//
// A real (if simplified) netlist-driven convert: reads the schematic sheet,
// derives a PIN-LEVEL netlist from wire connectivity, drops a footprint for
// every physical part, auto-places them (connected parts + their decoupling
// caps grouped), and draws a pad-to-pad ratsnest. A separate Auto-Route step
// (routeRatsnest) turns those airwires into copper tracks. This is NOT the
// KiCad pipeline — it runs entirely in-app.
//
// Pipeline:
//   1. nets      — union-find over wire vertices; wire roots whose ends carry
//                  same-named net labels are one net, as in computeNets (a
//                  local label's on its own sheet, as in buildNetlist).
//   2. power     — nets touched by GND / +5V symbols (excluded from ratsnest).
//   3. pins      — each part's schematic pins = wire vertices at its terminals,
//                  each carrying the net (union-find root) it sits on.
//   4. place     — BFS-ordered compact grid; decoupling caps pulled beside the
//                  part they decouple.
//   5. footprints— real land patterns; each pad mapped to a net (pin→pad by
//                  angle) so airwires/tracks land on actual pads.
//   6. ratsnest  — per signal net, an MST of pad-to-pad airwires.

import { landOf, type Land } from "./build-land";
import { icSymbolOf, pinTipOf } from "./ic-symbol";
import { SCHEM_FILTER_ROWS, type CanvasObject } from "./types";

// Physical part kind → footprint reference + land-pattern glyph.
// `name` is what a person reads (the convert dialog lists it); `kind` keys are
// the code's own symbol ids and never reach the UI.
/** Symbol kind → the land pattern the converter gives it. Exported so a part's
 *  detail page can say which footprint it would place. Keyed by *kind*, so it
 *  is the same pattern for every IC regardless of the catalogue's package. */
export const FOOTPRINT: Record<string, { fp: string; glyph: string; name: string }> = {
  resistorBox: { fp: "R_0805", glyph: "fp0805", name: "Resistor" },
  resistor: { fp: "R_0805", glyph: "fp0805", name: "Resistor" },
  capacitor: { fp: "C_0805", glyph: "fp0805", name: "Capacitor" },
  inductor: { fp: "L_0805", glyph: "fp0805", name: "Inductor" },
  diode: { fp: "D_SOD-123", glyph: "fpSOD123", name: "Diode" },
  currentSource: { fp: "SOT-23", glyph: "fpSOT23", name: "Current source" },
  opamp: { fp: "SOIC-8", glyph: "fpSOIC8", name: "Op-amp" },
  ic: { fp: "SOIC-8", glyph: "fpSOIC8", name: "IC" },
  component: { fp: "SOIC-8", glyph: "fpSOIC8", name: "Component" },
};
/** Part-like symbols with no land pattern yet — read out by the convert dialog. */
const PART_NAME: Record<string, string> = { crystal: "Crystal", transistor: "Transistor" };
// Symbols that name a power net (not physical footprints).
const POWER: Record<string, string> = {
  gnd: "GND",
  vcc5v: "+5V",
  vcc3v3: "+3V3",
  vcc: "VCC",
};
// Symbols that NAME the wire net they sit on — computeNets' label namers
// (nets.ts NAMERS, priority 2). Two of these with one name are one net.
const LABEL_KINDS = new Set(["netLabel", "globalLabel", "hierLabel", "net", "netBusLabel", "netFlag", "port"]);
// The labels whose name is one net on EVERY sheet (buildNetlist's global
// namers); the rest name a net on their own sheet only.
const GLOBAL_LABEL_KINDS = new Set(["globalLabel", "hierLabel", "port"]);
// Pad centre offsets (canvas px, relative to footprint centre) — must match the
// land-pattern glyphs drawn in placed-objects.tsx so airwires land on pads.
export const PAD_OFFSETS: Record<string, Pt[]> = {
  fp0805: [{ x: -10, y: 0 }, { x: 10, y: 0 }],
  fpSOD123: [{ x: -10, y: 0 }, { x: 10, y: 0 }],
  fpSOT23: [{ x: -8.5, y: 8.5 }, { x: 8.5, y: 8.5 }, { x: 0, y: -8.5 }],
  fpSOIC8: [
    { x: -14, y: -13.5 }, { x: -14, y: -4.5 }, { x: -14, y: 4.5 }, { x: -14, y: 13.5 },
    { x: 14, y: 13.5 }, { x: 14, y: 4.5 }, { x: 14, y: -4.5 }, { x: 14, y: -13.5 },
  ],
};

/** The stand-in land patterns' copper and bodies (glyphs.tsx), px around the footprint's centre: what a router keeps
 *  clear of. */
const STAND_IN: Record<string, { pad: { w: number; h: number }; body: { w: number; h: number } }> = {
  fp0805: { pad: { w: 10, h: 16 }, body: { w: 10, h: 18 } },
  fpSOD123: { pad: { w: 9, h: 14 }, body: { w: 12, h: 16 } },
  fpSOT23: { pad: { w: 9, h: 7 }, body: { w: 20, h: 10 } },
  fpSOIC8: { pad: { w: 8, h: 6 }, body: { w: 18, h: 36 } },
};

/** The land a sheet part asks for by its package (a build's part, lib/pcb/build-land.ts), or null. */
export function landOfPart(o: CanvasObject): Land | null {
  return landOf((o.props as Record<string, unknown> | undefined)?.pkg);
}

/** Whether a sheet object becomes a footprint on the board: a part with a land pattern, the converter's own or one
 *  its package names. */
export function isBoardPart(o: CanvasObject): boolean {
  return !!FOOTPRINT[o.kind] || !!landOfPart(o);
}

/** A footprint's shape as a router and a placer need it: every pad (px offsets from the centre, with its size), the
 *  body, any copper keep-out, the board edge it belongs on and the way its tracks leave its pads. */
export type FootprintShape = {
  pads: Array<{ x: number; y: number; w: number; h: number; drill?: number }>;
  body: { x: number; y: number; w: number; h: number };
  /** Whether copper keeps out from under the body on the top: a surface part's does; a through-hole connector's
   *  housing stands over its own pins, and tracks reach them under it. */
  bodyBlocks: boolean;
  keepout: Array<{ x: number; y: number; w: number; h: number }>;
  edge?: Land["edge"];
  fan?: Land["fan"];
  /** Pads of one net on this part are joined inside it (a SOT-223's tab and pin 2): one track reaches them all. */
  tie?: boolean;
};

/** The shape of the footprint a sheet part becomes (unrotated). */
export function footprintShapeOf(o: CanvasObject): FootprintShape | null {
  const land = landOfPart(o);
  if (land) {
    return {
      pads: land.pads.map(({ x, y, w, h, drill }) => ({ x, y, w, h, ...(drill ? { drill } : {}) })),
      body: land.body,
      bodyBlocks: !land.pads.every((q) => q.drill),
      keepout: land.keepout ?? [],
      ...(land.edge ? { edge: land.edge } : {}),
      ...(land.fan ? { fan: land.fan } : {}),
      ...(land.tie ? { tie: true } : {}),
    };
  }
  const info = FOOTPRINT[o.kind];
  if (!info) return null;
  const s = STAND_IN[info.glyph] ?? { pad: { w: 8, h: 8 }, body: { w: 0, h: 0 } };
  return {
    pads: (PAD_OFFSETS[info.glyph] ?? []).map((p) => ({ ...p, ...s.pad })),
    body: { x: 0, y: 0, ...s.body },
    bodyBlocks: true,
    keepout: [],
  };
}

const ATTACH_R = 30; // px — how close a wire vertex must be to a part terminal
// px — how close a net label must be to a wire to name it: ERC's own node
// join (nets.ts CLUSTER_TOL), so Convert and ERC read one set of nets.
const LABEL_R = 13;
const key = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`;

// Placement region (canvas coords). The editor board sits at (60,60) sized
// 720×480 (pcb-canvas.tsx) with a 24px inner safe area; keep part centres well
// inside so pads never spill over the board edge.
const REGION = { x0: 110, y0: 110, W: 600, H: 360 };
const PITCH_X = 92; // grid column pitch (px)
const PITCH_Y = 90; // grid row pitch (px)

interface Pt { x: number; y: number }

// ── tiny union-find keyed by string ──────────────────────────────────────────
class UF {
  private p = new Map<string, string>();
  find(a: string): string {
    let r = this.p.get(a);
    if (r === undefined) { this.p.set(a, a); return a; }
    while (r !== a) { a = r; r = this.p.get(a) ?? a; }
    return a;
  }
  union(a: string, b: string) {
    const ra = this.find(a), rb = this.find(b);
    if (ra !== rb) this.p.set(ra, rb);
  }
}

// Minimum spanning tree (Prim) over points → list of index pairs.
function mst(pts: Pt[]): Array<[number, number]> {
  const n = pts.length;
  if (n < 2) return [];
  const inTree = new Array(n).fill(false);
  const edges: Array<[number, number]> = [];
  inTree[0] = true;
  const d2 = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  for (let e = 0; e < n - 1; e++) {
    let best = Infinity, bi = -1, bj = -1;
    for (let i = 0; i < n; i++) {
      if (!inTree[i]) continue;
      for (let j = 0; j < n; j++) {
        if (inTree[j]) continue;
        const dd = d2(pts[i], pts[j]);
        if (dd < best) { best = dd; bi = i; bj = j; }
      }
    }
    if (bj === -1) break;
    inTree[bj] = true;
    edges.push([bi, bj]);
  }
  return edges;
}

// Assign each schematic pin to a footprint pad by matching angle around the
// centre; returns the net (root) sitting on each pad index (or undefined).
function matchPinsToPads(pins: Array<{ off: Pt; root: string }>, pads: Pt[]): Array<string | undefined> {
  const padNet: Array<string | undefined> = new Array(pads.length).fill(undefined);
  const used = new Array(pads.length).fill(false);
  const ang = (p: Pt) => Math.atan2(p.y, p.x);
  for (const pin of pins) {
    const pa = ang(pin.off);
    let best = -1, bd = Infinity;
    for (let k = 0; k < pads.length; k++) {
      if (used[k]) continue;
      let d = Math.abs(pa - ang(pads[k]));
      if (d > Math.PI) d = 2 * Math.PI - d;
      if (d < bd) { bd = d; best = k; }
    }
    if (best >= 0) { used[best] = true; padNet[best] = pin.root; }
  }
  return padNet;
}

const norm = (s: string) => s.trim().toUpperCase().replace(/^\+/, "");
const SUPPLY_PIN = /^(VCC|VDD|VDDIO|VLOGIC|3V3|5V|VIN|VBUS|VBAT|VM|VSYS|\d+V\d*)$/;
const GROUND_PIN = /^(GND|VSS|PGND|AGND|DGND)$/;

/** A build part's pins onto its real land: each pin to the pad named for it (VBUS to the VBUS pads, SDA to the
 *  module's SDA pin), a supply or a ground to the pad that takes any, a signal to the nearest free I/O pin, and what is
 *  left to the nearest pad that names nothing. A wire-to-board connector takes its pins in order. */
function matchPinsToLand(pins: Array<{ off: Pt; root: string; name?: string }>, land: Land): Array<string | undefined> {
  const pads = land.pads;
  const net: Array<string | undefined> = new Array(pads.length).fill(undefined);
  const used = new Array(pads.length).fill(false);
  const fns = pads.map((q) => (q.fn ?? []).map(norm));
  const take = (k: number, root: string) => {
    used[k] = true;
    net[k] = root;
    // A socket's two VBUS (or GND) pads are one pin twice over.
    if (land.tie && fns[k].length) fns.forEach((f, j) => { if (!used[j] && f[0] === fns[k][0]) { used[j] = true; net[j] = root; } });
  };
  const ang = (p: Pt) => Math.atan2(p.y, p.x);
  const nearest = (pin: { off: Pt }, ok: (k: number) => boolean) => {
    const pa = ang(pin.off);
    let best = -1, bd = Infinity;
    pads.forEach((q, k) => {
      if (used[k] || !ok(k)) return;
      let d = Math.abs(pa - ang(q));
      if (d > Math.PI) d = 2 * Math.PI - d;
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  };
  if (land.seq) {
    const order = pads.map((q, k) => ({ n: q.n, k })).sort((a, b) => a.n - b.n);
    pins.forEach((pin, i) => { if (order[i]) take(order[i].k, pin.root); });
    return net;
  }
  const left: typeof pins = [];
  for (const pin of pins) {
    const name = pin.name ? norm(pin.name) : "";
    const k = name ? fns.findIndex((f, j) => !used[j] && f.includes(name)) : -1;
    if (k >= 0) take(k, pin.root);
    else left.push(pin);
  }
  const rest: typeof pins = [];
  for (const pin of left) {
    const name = pin.name ? norm(pin.name) : "";
    const tag = SUPPLY_PIN.test(name) ? "VCC" : GROUND_PIN.test(name) ? "GND" : name ? "IO" : "";
    const k = tag ? nearest(pin, (j) => fns[j].includes(tag)) : -1;
    if (k >= 0) take(k, pin.root);
    else rest.push(pin);
  }
  for (const pin of rest) {
    let k = nearest(pin, (j) => fns[j].length === 0);
    if (k < 0) k = nearest(pin, () => true);
    if (k >= 0) take(k, pin.root);
  }
  return net;
}

// BFS-ordered compact grid placement (connected parts adjacent). Deterministic.
function autoPlace(n: number, edges: Array<[number, number]>): Pt[] {
  const { x0, y0, W, H } = REGION;
  const cx = x0 + W / 2, cy = y0 + H / 2;
  const pos: Pt[] = new Array(n);
  if (n === 0) return pos;

  const adj: Array<Set<number>> = Array.from({ length: n }, () => new Set<number>());
  for (const [a, b] of edges) { adj[a].add(b); adj[b].add(a); }
  const deg = adj.map((s) => s.size);

  const seen = new Array(n).fill(false);
  const order: number[] = [];
  for (const start of [...Array(n).keys()].sort((a, b) => deg[b] - deg[a])) {
    if (seen[start]) continue;
    const q = [start];
    seen[start] = true;
    while (q.length) {
      const u = q.shift()!;
      order.push(u);
      for (const v of [...adj[u]].sort((a, b) => deg[b] - deg[a])) {
        if (!seen[v]) { seen[v] = true; q.push(v); }
      }
    }
  }

  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  const gw = (cols - 1) * PITCH_X, gh = (Math.ceil(n / cols) - 1) * PITCH_Y;
  const sx = cx - gw / 2, sy = cy - gh / 2;
  order.forEach((partIdx, seq) => {
    const c = seq % cols, r = Math.floor(seq / cols);
    pos[partIdx] = {
      x: Math.round((sx + c * PITCH_X) / 10) * 10,
      y: Math.round((sy + r * PITCH_Y) / 10) * 10,
    };
  });
  return pos;
}

/** One footprint the convert will place, for the confirm dialog's list. */
export interface ConvertPlanRow {
  designator: string;
  /** The symbol it came from, in the app's own words (not a kind id). */
  symbol: string;
  footprint: string;
}

/** What a convert is about to do — built in the same pass that does it, so the
 *  dialog's list can't drift from the result. */
export interface ConvertPlan {
  rows: ConvertPlanRow[];
  /** Power nets, named from the supply symbols. Excluded from the ratsnest. */
  powerNets: string[];
  /** Part-like symbols with no land pattern yet, by kind. */
  noFootprint: Array<{ symbol: string; count: number }>;
  /** Parts the converter had to name itself (no designator on the symbol). */
  autoNamed: number;
}

export interface ConvertResult {
  objects: CanvasObject[]; // footprints + ratsnest (scope: "pcb")
  parts: number;
  nets: number;
  airwires: number;
  plan: ConvertPlan;
}

/** One placed footprint's pads, as convertSchematicToPcb lands them, with its shape (sizes, body, keep-out). */
export interface ConvertPads {
  designator: string;
  glyph: string;
  at: Pt;
  pads: Array<Pt & { net?: string; power: boolean; w: number; h: number; drill?: number }>;
  shape: FootprintShape;
}

export interface ConvertOpts {
  /** Where each part lands, in place of the compact grid — the sheet's part and its index among the parts. A
   *  build's seeded board lays its parts out the way its schematic reads (lib/pcb/seed-board.ts). */
  placeAt?: (part: CanvasObject, index: number) => Pt;
}

/**
 * Build PCB 2D objects (footprints + pad-to-pad ratsnest) from the schematic.
 * Only schematic-scoped objects are read; the result is scope:"pcb" tagged
 * props.gen="convert" so a re-convert replaces the previous output.
 * `sheets` is the schematic's sheet list, in order: an object with no
 * `sheetId` is on the first, and a local net sharing its name with another
 * net is named with its sheet's number, as buildNetlist names it.
 */
export function convertSchematicToPcb(
  src: CanvasObject[],
  sheets: readonly { id: string }[] = [],
  opts: ConvertOpts = {},
): ConvertResult {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { pads, ...result } = convertWithPads(src, sheets, opts);
  return result;
}

/** convertSchematicToPcb, plus every footprint's pads where they landed, each with the net it carries (power nets
 *  too, by their supply's name; a signal net by its airwires' name) — what a router needs beyond the airwires,
 *  which skip power. */
export function convertWithPads(
  src: CanvasObject[],
  sheets: readonly { id: string }[] = [],
  opts: ConvertOpts = {},
): ConvertResult & { pads: ConvertPads[] } {
  const sch = src.filter((o) => (o.scope ?? "schematic") === "schematic");
  const wires = sch.filter((o) => o.kind === "wire" || o.kind === "bus");
  const parts = sch.filter(isBoardPart);
  const powerSyms = sch.filter((o) => POWER[o.kind]);
  const sheetOf = (o: CanvasObject) => o.sheetId ?? sheets[0]?.id ?? "";

  // 1. nets — union-find over wire vertices.
  const uf = new UF();
  for (const w of wires) uf.union(key(w.x, w.y), key(w.endX ?? w.x, w.endY ?? w.y));
  const verts: Array<Pt & { sheet: string }> = [];
  for (const w of wires) {
    verts.push({ x: w.x, y: w.y, sheet: sheetOf(w) });
    verts.push({ x: w.endX ?? w.x, y: w.endY ?? w.y, sheet: sheetOf(w) });
  }

  // 1b. net labels — a label names the wire it sits on (a wire end within
  //     LABEL_R, else a point along the wire), on its own sheet, and every
  //     wire root a name reaches is one net: a local label's on its sheet,
  //     a global label's on every sheet (R3-34, as buildNetlist). Without
  //     this a label-drawn sheet converted with no airwires, although ERC's
  //     netlist joined the labels.
  const firstOfName = new Map<string, string>(); // label net → a vertex key on it
  const labelAt = (lb: CanvasObject): string | null => {
    const sheet = sheetOf(lb);
    let best: string | null = null, bd = LABEL_R * LABEL_R;
    for (const v of verts) {
      if (v.sheet !== sheet) continue;
      const d = (v.x - lb.x) ** 2 + (v.y - lb.y) ** 2;
      if (d <= bd) { bd = d; best = key(v.x, v.y); }
    }
    if (best) return best;
    for (const w of wires) {
      if (sheetOf(w) !== sheet) continue;
      const ax = w.x, ay = w.y, bx = w.endX ?? w.x, by = w.endY ?? w.y;
      const abx = bx - ax, aby = by - ay, L2 = abx * abx + aby * aby;
      if (L2 < 1) continue;
      const t = ((lb.x - ax) * abx + (lb.y - ay) * aby) / L2;
      if (t < 0 || t > 1) continue;
      if ((ax + t * abx - lb.x) ** 2 + (ay + t * aby - lb.y) ** 2 <= LABEL_R * LABEL_R) return key(ax, ay);
    }
    return null;
  };
  // `sheet` is null for a global label.
  const labelled: Array<{ at: string; name: string; sheet: string | null }> = [];
  for (const lb of sch) {
    const name = LABEL_KINDS.has(lb.kind) ? (lb.text ?? "").trim() : "";
    if (!name) continue;
    const at = labelAt(lb);
    if (!at) continue;
    const sheet = GLOBAL_LABEL_KINDS.has(lb.kind) ? null : sheetOf(lb);
    labelled.push({ at, name, sheet });
    const net = sheet === null ? name : `${sheet}\u0000${name}`;
    const first = firstOfName.get(net);
    if (first === undefined) firstOfName.set(net, at);
    else uf.union(at, first);
  }
  // Each net's label, once every label has joined its roots (first label wins).
  const rootLabel = new Map<string, { name: string; sheet: string | null }>();
  for (const l of labelled) {
    const root = uf.find(l.at);
    if (!rootLabel.has(root)) rootLabel.set(root, l);
  }
  // Two nets of one name stay two on the board: a local one takes its
  // sheet's number, "2:SDA", as buildNetlist names it.
  const netsOfName = new Map<string, number>();
  for (const { name } of rootLabel.values()) netsOfName.set(name, (netsOfName.get(name) ?? 0) + 1);
  const sheetOrder = sheets.map((s) => s.id);
  const sheetNo = (id: string) => {
    if (!sheetOrder.includes(id)) sheetOrder.push(id);
    return sheetOrder.indexOf(id) + 1;
  };
  const rootName = new Map<string, string>();
  for (const [root, { name, sheet }] of rootLabel) {
    rootName.set(root, sheet !== null && netsOfName.get(name)! > 1 ? `${sheetNo(sheet)}:${name}` : name);
  }

  // 2. power nets — a root is power if a power symbol sits on one of its verts.
  //    A supply's own text names it (a `vcc5v` reading "VBUS" is VBUS), as it
  //    does in computeNets; a bare one is the symbol's default.
  const rootPower = new Map<string, string>();
  for (const ps of powerSyms) {
    const name = (ps.text && ps.text.trim()) || POWER[ps.kind];
    for (const v of verts) {
      if ((v.x - ps.x) ** 2 + (v.y - ps.y) ** 2 <= ATTACH_R * ATTACH_R) {
        rootPower.set(uf.find(key(v.x, v.y)), name);
      }
    }
  }

  // 3. pins — for each part, the nearest wire vertex per net-root at its
  //    terminals becomes a pin carrying that net.
  const partPins: Array<Array<{ off: Pt; root: string; name?: string }>> = parts.map((p) => {
    const best = new Map<string, { d: number; v: Pt; name?: string }>(); // root → closest vertex
    // An IC drawn as a full symbol (ic-symbol.ts) has its pins at its leads' tips, farther out than ATTACH_R:
    // each tip takes the wire that starts on it.
    const sym = icSymbolOf(p.props as Record<string, unknown> | undefined);
    if (sym) {
      const a = ((p.rotation ?? 0) * Math.PI) / 180;
      const c = Math.cos(a), sn = Math.sin(a);
      for (const pin of sym.pins) {
        const t = pinTipOf(sym, pin);
        const tip = { x: p.x + t.dx * c - t.dy * sn, y: p.y + t.dx * sn + t.dy * c };
        for (const v of verts) {
          const d = (v.x - tip.x) ** 2 + (v.y - tip.y) ** 2;
          if (d > LABEL_R * LABEL_R) continue;
          const root = uf.find(key(v.x, v.y));
          const prev = best.get(root);
          if (!prev || d < prev.d) best.set(root, { d, v, name: pin.name });
        }
      }
      return [...best.entries()].map(([root, { v, name }]) => ({ off: { x: v.x - p.x, y: v.y - p.y }, root, ...(name ? { name } : {}) }));
    }
    for (const v of verts) {
      const d = (v.x - p.x) ** 2 + (v.y - p.y) ** 2;
      if (d > ATTACH_R * ATTACH_R) continue;
      const root = uf.find(key(v.x, v.y));
      const prev = best.get(root);
      if (!prev || d < prev.d) best.set(root, { d, v });
    }
    return [...best.entries()].map(([root, { v }]) => ({ off: { x: v.x - p.x, y: v.y - p.y }, root }));
  });
  const partRoots = partPins.map((pins) => new Set(pins.map((p) => p.root)));

  // 4. placement graph — signal cliques + decoupling-cap→nearest-IC edges.
  const partsByRoot = new Map<string, number[]>();
  partRoots.forEach((roots, pi) => {
    for (const root of roots) (partsByRoot.get(root) ?? partsByRoot.set(root, []).get(root)!).push(pi);
  });
  const edges: Array<[number, number]> = [];
  for (const [, idxs] of partsByRoot) {
    for (let a = 0; a < idxs.length; a++) {
      for (let b = a + 1; b < idxs.length; b++) edges.push([idxs[a], idxs[b]]);
    }
  }
  // Power-only parts (decoupling caps): tie each to its nearest non-power part
  // so placement keeps it beside the IC/part it decouples.
  const powerOnly = partRoots.map((r) => r.size > 0 && [...r].every((x) => rootPower.has(x)));
  parts.forEach((p, i) => {
    if (!powerOnly[i]) return;
    let best = -1, bd = Infinity;
    parts.forEach((q, j) => {
      if (i === j || powerOnly[j] || partRoots[j].size === 0) return;
      const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
      if (d < bd) { bd = d; best = j; }
    });
    if (best >= 0) edges.push([i, best]);
  });

  const pos = opts.placeAt ? parts.map((p, i) => opts.placeAt!(p, i)) : autoPlace(parts.length, edges);

  // 5. footprints + pad→net table.
  const out: CanvasObject[] = [];
  const padAbs: Pt[][] = [];      // per part → absolute pad positions
  const padNet: Array<Array<string | undefined>> = []; // per part → net per pad
  const planRows: ConvertPlanRow[] = [];
  let autoNamed = 0;
  const glyphs: string[] = [];
  parts.forEach((p, i) => {
    const land = landOfPart(p);
    const info = FOOTPRINT[p.kind];
    const named = !!(p.text && p.text.trim());
    if (!named) autoNamed++;
    const desig = (p.text && p.text.trim()) || `${p.kind[0].toUpperCase()}${i + 1}`;
    const fp = land ? land.fp : info.fp;
    const glyph = land ? "fpLand" : info.glyph;
    glyphs.push(glyph);
    planRows.push({ designator: desig, symbol: info?.name ?? PART_NAME[p.kind] ?? "Part", footprint: fp });
    const pads: Pt[] = land ? land.pads : PAD_OFFSETS[info.glyph] ?? [];
    padNet.push(land ? matchPinsToLand(partPins[i], land) : matchPinsToPads(partPins[i], pads));
    padAbs.push(pads.map((o) => ({ x: pos[i].x + o.x, y: pos[i].y + o.y })));
    out.push({
      id: `pcb-fp-${desig}-${i}`,
      kind: glyph,
      x: pos[i].x,
      y: pos[i].y,
      rotation: 0,
      text: desig,
      footprint: fp,
      comment: desig,
      side: "top",
      layer: "top",
      scope: "pcb",
      // Cross-probe link back to the schematic symbol this footprint came from.
      sourceId: p.id,
      // A real land carries its own pads, body and silkscreen, so every view draws the one the board was routed to.
      props: { gen: "convert", value: desig, footprint: fp, ...(land ? { land, package: land.name } : {}) },
    });
  });

  // 6. ratsnest — group pads by net (skip power), MST of pad-to-pad airwires.
  const netPads = new Map<string, Pt[]>();
  padNet.forEach((nets, i) => {
    nets.forEach((root, k) => {
      if (!root || rootPower.has(root)) return;
      (netPads.get(root) ?? netPads.set(root, []).get(root)!).push(padAbs[i][k]);
    });
  });
  // Airwires carry their net's label, else an automatic N1, N2… (counted
  // over the unnamed nets only, so a label-free sheet reads as before).
  let airwires = 0, netNo = 0, unnamed = 0;
  const signalName = new Map<string, string>();
  for (const [root, pts] of netPads) {
    if (pts.length < 2) continue;
    netNo++;
    const netName = rootName.get(root) ?? `N${++unnamed}`;
    signalName.set(root, netName);
    for (const [a, b] of mst(pts)) {
      out.push({
        id: `pcb-rats-${root}-${airwires}`,
        kind: "ratsnest",
        x: pts[a].x, y: pts[a].y, endX: pts[b].x, endY: pts[b].y,
        net: netName,
        scope: "pcb",
        props: { gen: "convert" },
      });
      airwires++;
    }
  }

  // Part-like symbols the converter has no land pattern for — they stay on the
  // sheet, so the dialog says so rather than losing them quietly.
  const partKinds = new Set(SCHEM_FILTER_ROWS.find((r) => r.key === "fsPart")?.kinds ?? []);
  const missing = new Map<string, number>();
  for (const o of sch) {
    if (partKinds.has(o.kind) && !isBoardPart(o)) {
      const name = PART_NAME[o.kind] ?? o.kind;
      missing.set(name, (missing.get(name) ?? 0) + 1);
    }
  }

  const pads: ConvertPads[] = parts.map((p, i) => {
    const shape = footprintShapeOf(p)!;
    return {
      designator: planRows[i].designator,
      glyph: glyphs[i],
      at: pos[i],
      shape,
      pads: padAbs[i].map((pt, k) => {
        const root = padNet[i][k];
        const power = !!root && rootPower.has(root);
        const net = !root ? undefined : power ? rootPower.get(root) : signalName.get(root);
        const { w, h, drill } = shape.pads[k];
        return { x: pt.x, y: pt.y, w, h, ...(drill ? { drill } : {}), ...(net ? { net } : {}), power };
      }),
    };
  });

  return {
    objects: out,
    pads,
    parts: parts.length,
    nets: netNo,
    airwires,
    plan: {
      rows: planRows,
      powerNets: [...new Set(rootPower.values())].sort(),
      noFootprint: [...missing].map(([symbol, count]) => ({ symbol, count })),
      autoNamed,
    },
  };
}

export interface RouteResult {
  objects: CanvasObject[]; // footprints kept + ratsnest replaced by tracks
  routed: number;
}

/** What the Auto Routing dialog actually changes about a run. */
export interface RouteOpts {
  /** Route only these nets (undefined = every airwire on the board). */
  nets?: Set<string>;
  /** Per-net width in the board's own units — net-class widths. Falls back to
   *  the `trackWidth` argument when it returns 0/undefined. */
  widthForNet?: (net: string | undefined) => number | undefined;
  /** Mitre the L corner into a 45° diagonal instead of a right angle. */
  mitre?: boolean;
}

/** How long a 45° mitre leg is, as a fraction of the shorter L leg. */
const MITRE_RATIO = 0.35;

/**
 * Auto-route: turn every ratsnest airwire into an orthogonal (L-shaped) copper
 * track on the top layer, and drop the airwires. Simplified direct routing (no
 * collision avoidance) — the grid placement keeps most routes clean.
 */
export function routeRatsnest(objects: CanvasObject[], trackWidth: number, opts: RouteOpts = {}): RouteResult {
  // Airwires outside the run's scope stay airwires — they are not "kept" copper
  // and must not be dropped, or an unrouted net would silently disappear.
  const inScope = (r: CanvasObject) => !opts.nets || opts.nets.has(r.net ?? "");
  const kept = objects.filter((o) => o.kind !== "ratsnest" || !inScope(o));
  const rats = objects.filter((o) => o.kind === "ratsnest" && inScope(o));
  let routed = 0;
  const tracks: CanvasObject[] = [];
  for (const r of rats) {
    const x1 = r.x, y1 = r.y, x2 = r.endX ?? r.x, y2 = r.endY ?? r.y;
    const w = opts.widthForNet?.(r.net) || trackWidth;
    const seg = (ax: number, ay: number, bx: number, by: number) => {
      if (ax === bx && ay === by) return;
      tracks.push({
        id: `pcb-trk-${routed}-${tracks.length}`,
        kind: "track",
        x: ax, y: ay, endX: bx, endY: by,
        net: r.net,
        width: w,
        layer: "top",
        scope: "pcb",
        props: { gen: "route" },
      });
    };
    const dx = x2 - x1, dy = y2 - y1;
    // Mitred corner: stop the horizontal leg short, cut across at 45°, then
    // finish vertically — real geometry, not a cosmetic flag.
    const m = opts.mitre ? Math.min(Math.abs(dx), Math.abs(dy)) * MITRE_RATIO : 0;
    if (m > 0.5) {
      const sx = Math.sign(dx), sy = Math.sign(dy);
      seg(x1, y1, x2 - sx * m, y1);
      seg(x2 - sx * m, y1, x2, y1 + sy * m);
      seg(x2, y1 + sy * m, x2, y2);
    } else {
      // L-route: horizontal then vertical (a straight line when aligned).
      seg(x1, y1, x2, y1);
      seg(x2, y1, x2, y2);
    }
    routed++;
  }
  return { objects: [...kept, ...tracks], routed };
}

/**
 * Turn the tracks a previous auto-route generated back into airwires, so a
 * re-route can redo them with the current settings. Segments of one airwire
 * share the `pcb-trk-<airwire>-<n>` id prefix the router stamps, so the pair of
 * endpoints is recovered exactly.
 */
export function unrouteGenerated(objects: CanvasObject[], nets?: Set<string>): { objects: CanvasObject[]; freed: number } {
  const isGen = (o: CanvasObject) =>
    o.kind === "track" && (o.props as Record<string, unknown> | undefined)?.gen === "route" &&
    (!nets || nets.has(o.net ?? ""));
  const gen = objects.filter(isGen);
  if (!gen.length) return { objects, freed: 0 };
  const groups = new Map<string, CanvasObject[]>();
  for (const t of gen) {
    const key = t.id.replace(/-(\d+)$/, "");
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(t);
  }
  const rats: CanvasObject[] = [];
  let n = 0;
  for (const [key, segs] of groups) {
    const first = segs[0], last = segs[segs.length - 1];
    rats.push({
      id: `pcb-rats-re${n++}-${key}`,
      kind: "ratsnest",
      x: first.x, y: first.y,
      endX: last.endX ?? last.x, endY: last.endY ?? last.y,
      net: first.net,
      scope: "pcb",
      props: { gen: "route" },
    });
  }
  return { objects: [...objects.filter((o) => !isGen(o)), ...rats], freed: rats.length };
}

/** What Import Changes From Schematic is about to do — built by the same pass
 *  that does it (store's action consumes this very plan), so the confirm
 *  dialog's counts can't drift from the result (UIUX-104). */
export interface ImportChangesPlan {
  /** Fresh footprints, with the placement/rotation/side of parts already on
   *  the board kept (matched by `sourceId`). */
  merged: CanvasObject[];
  /** The rest of the fresh convert output (the rebuilt ratsnest). */
  rest: CanvasObject[];
  /** Parts on the sheet that have no footprint on the board yet. */
  added: ConvertPlanRow[];
  /** Designators of board parts whose schematic symbol is gone. */
  removedDesignators: string[];
  kept: number;
}

export function planImportChanges(src: CanvasObject[], sheets: readonly { id: string }[] = []): ImportChangesPlan {
  const { objects: generated, plan } = convertSchematicToPcb(src, sheets);
  const genFoot = generated.filter((o) => o.props?.gen === "convert" && o.sourceId);
  const rest = generated.filter((o) => !(o.props?.gen === "convert" && o.sourceId));
  const existing = src.filter((o) => o.props?.gen === "convert" && o.sourceId);
  const bySource = new Map(existing.map((o) => [o.sourceId as string, o]));
  const added: ConvertPlanRow[] = [];
  let kept = 0;
  // plan.rows and genFoot come out of the same per-part loop, so index i is
  // the same part in both.
  const merged = genFoot.map((g, i) => {
    const old = bySource.get(g.sourceId as string);
    if (!old) {
      added.push(plan.rows[i] ?? { designator: g.text ?? "?", symbol: g.kind, footprint: g.footprint ?? "" });
      return g;
    }
    kept++;
    return { ...g, x: old.x, y: old.y, rotation: old.rotation, side: old.side, layer: old.layer };
  });
  const liveSources = new Set(genFoot.map((g) => g.sourceId));
  const removedDesignators = existing
    .filter((o) => !liveSources.has(o.sourceId))
    .map((o) => o.text || o.comment || "?");
  return { merged, rest, added, removedDesignators, kept };
}
