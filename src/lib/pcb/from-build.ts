// A built product's schematic, drawn from its own parts and nets
// (P2-BUILDLOAD-1). The build names parts (bomFor) and part-level wires
// (netsFor) — no pins, no positions, no packages — so the sheet draws one
// symbol per on-board unit and every connection the build names as a short
// wire from a pin to a net label, a supply or a ground. The board is then
// the editor's own Convert of that sheet (lib/manual/build-load.ts), so the
// PCB tab opens on a real board and Generate PCB reproduces it.
//
// It is drawn as a person would hand it over (owner 2026-12-07: "arrange the parts so it looks real"): every IC a
// real symbol (ic-symbol.ts) — a body sized to its pins, the supplies it takes in and its ground on the left, what
// it puts out on the right, its signals on the side that faces the parts it talks to, the pin names inside; a
// supply flag stands over its wire, a ground hangs under it, a signal's name sits on its wire. Each role group is a
// titled block sized to what it holds, the blocks in one row across the page, or in two rows when that lets a small
// build draw larger; a small build is drawn up to 1.6 times its smallest size so it fills its page (geoOf).
//
// Why the geometry is what it is:
// - Convert (schematic-to-pcb.ts) takes an IC symbol's pins at its leads' tips, and a supply within 30 px of a
//   wire's corner as that net's power; ERC (nets.ts computeNets) joins any two nodes within 13 px. So a pin next to
//   a supply or a ground is 40 px from it (the flag then sits 50 px from the other net), signals 20 px apart.
// - A two-terminal part keeps its own symbol and its two pins (Convert's 30 px from its centre); one between a
//   supply and ground stands upright, the supply over it and the ground under it.
//
// Pure and deterministic, relative imports only (node:test).

import {
  bomFor,
  bookedSpec,
  isPassive,
  netsFor,
  offBoard,
  type ArtifactSource,
  type BomRow,
  type NetWire,
} from "../create/build-artifacts";
import type { ConceptPart, ConceptPartCategory } from "../create/concept";
import type { PcbReport } from "../manual/build-load";
import { packageOf } from "./build-land";
import { icSymbolOf, SYM_LEAD, textWidthOf, type IcSymbol, type IcSymbolPin } from "./ic-symbol";
import { pinsOf } from "./nets";
import { SHEET_PAGES } from "./sheet-page";
import type { CanvasObject } from "./types";

// ───────────────────────────── layout order ─────────────────────────────

/** Left to right, the way current travels: what plugs in, what conditions
 *  it, what decides, what it drives. The review's Wiring map
 *  (deliverable-previews.tsx) and the seeded schematic both lay out by it. */
export const WIRING_ROLES: ConceptPartCategory[][] = [
  ["Connector & mech"],
  ["Power Management"],
  ["Microcontroller"],
  ["Sensor", "Actuator", "Display & I/O", "Connectivity", "Passive"],
];

/** Each role group's block title on the sheet, in WIRING_ROLES order. */
export const WIRING_BLOCKS = ["Connectors", "Power", "Controller", "Peripherals"];

// ───────────────────────────── units ─────────────────────────────

/** "M1" → "M", "SW2" → "SW", "FB1" → "FB". */
export function refPrefixOf(ref: string): string {
  return /^[A-Z]+/.exec(ref)?.[0] ?? "";
}

export type BomUnit = {
  /** The unit's own designator — M1 and M2 of the row M1–M2. */
  ref: string;
  row: BomRow;
  part: ConceptPart;
  rowIndex: number;
  /** Hardware or an adapter — on no board, wired to nothing. */
  offBoard: boolean;
};

/** One entry per unit, in BOM order. A counted row (`M1–M2`) is one unit per
 *  designator; a passive keeps its one designator whatever its quantity. */
export function bomUnitsOf(src: ArtifactSource): BomUnit[] {
  const out: BomUnit[] = [];
  bomFor(src).rows.forEach((row, rowIndex) => {
    const part = src.parts[rowIndex];
    const range = /^([A-Z]+)(\d+)–[A-Z]+(\d+)$/.exec(row.ref);
    const refs: string[] = [];
    if (range) for (let n = Number(range[2]); n <= Number(range[3]); n++) refs.push(`${range[1]}${n}`);
    else refs.push(row.ref);
    for (const ref of refs) out.push({ ref, row, part, rowIndex, offBoard: offBoard(row.ref) });
  });
  return out;
}

// ───────────────────────────── nets ─────────────────────────────

/** A build net's name on the schematic. Every result passes ERC's net-name
 *  rule (letters, digits, `_ . + -`). */
export function netNameOf(label: string): string {
  const t = label.trim();
  if (t === "VBUS 5V") return "VBUS";
  if (t === "3V3") return "+3V3";
  return t.replace(/[^A-Za-z0-9_.+-]+/g, "_") || "NET";
}

type UnitNet = { name: string; cls: NetWire["cls"]; fed: boolean };

/** The distinct nets on one BOM row's node, in netsFor order. A supply
 *  records whether the unit is fed by it (the wire's `to`) or feeds it. */
function netsOfNode(wires: NetWire[], nodeId: string): UnitNet[] {
  const out: UnitNet[] = [];
  for (const w of wires) {
    if (w.from !== nodeId && w.to !== nodeId) continue;
    const name = netNameOf(w.label);
    if (out.some((n) => n.name === name)) continue;
    out.push({ name, cls: w.cls, fed: w.to === nodeId });
  }
  return out;
}

// ───────────────────────────── symbols ─────────────────────────────

export type SymbolKind = "resistorBox" | "capacitor" | "inductor" | "diode" | "crystal" | "ic";

const TWO_PIN: Record<string, SymbolKind> = {
  R: "resistorBox",
  C: "capacitor",
  L: "inductor",
  FB: "inductor",
  D: "diode",
  Y: "crystal",
};

/** A two-terminal part with at most two nets keeps its own symbol and its two
 *  pins; anything else — or any part with more than two nets — is an `ic`
 *  whose nets start from pin slots. */
export function symbolKindOf(ref: string, netCount: number): SymbolKind {
  const two = TWO_PIN[refPrefixOf(ref)];
  return two && netCount <= 2 ? two : "ic";
}

// ───────────────────────────── IC symbols ─────────────────────────────

/** The sheet's lengths at scale 1, the smallest that keeps Convert's and ERC's distances: signals 20 px apart, 30 px
 *  between a supply or ground and a signal (its flag then stands 40 px from the other net, past Convert's 30 px),
 *  50 px between two supplies or two grounds. */
const BASE = {
  pitch: 20,
  powerGap: 30,
  pairGap: 50,
  /** Room in the body over its first pin and under its last; the body's smallest size. */
  bodyPad: 10,
  minW: 60,
  minH: 40,
  /** How far a lead reaches out of the body. */
  lead: SYM_LEAD,
  /** A supply's or a ground's wire: out from the pin, then up to its flag or down to its ground. */
  run: 20,
  rise: 10,
  /** A signal's wire is at least this long, longer when its name needs the room. */
  signalRun: 30,
  /** A block: its title row, the room round its parts, the gap between its columns and between two parts. */
  head: 34,
  foot: 16,
  pad: 14,
  colGap: 20,
  unitGap: 30,
};
const PIN_FONT = 7;
const LABEL_FONT = 8;
/** The most a small build is drawn larger to fill its page. */
const MAX_SCALE = 1.6;
/** An IC drawn as one footprint: Convert's SOIC-8 has eight pads. */
const MAX_PINS = 8;

type Geo = typeof BASE & { k: number; pinFont: number; labelFont: number };

const round1 = (v: number) => Math.round(v * 10) / 10;

/** The sheet's geometry at scale `k` (owner 2026-12-07: "make it look good"): a small build is drawn larger so it
 *  fills its page and its names read at the page's fit zoom. Every length stays on the 10 px grid and never under
 *  its scale-1 value, so Convert's and ERC's distances hold at any scale; the supply and ground glyphs and the
 *  two-terminal symbols keep their own size. */
export function geoOf(k: number): Geo {
  const out = { k, pinFont: round1(PIN_FONT * k), labelFont: round1(LABEL_FONT * k) } as Geo;
  for (const key of Object.keys(BASE) as (keyof typeof BASE)[]) out[key] = Math.max(BASE[key], Math.round((BASE[key] * k) / 10) * 10);
  return out;
}
const GEO_1 = geoOf(1);

const up10 = (v: number) => Math.ceil(v / 10) * 10;
const up20 = (v: number) => Math.ceil(v / 20) * 20;

/** "+3V3" → "3V3": a pin's name for the supply it puts out. */
const railName = (net: string) => net.replace(/^\+/, "");

type SidePin = IcSymbolPin & { net: UnitNet };

/** Which side a unit's signals go out of: towards the parts it talks to. */
export type SignalSide = "left" | "right";

/** The symbol for an IC with these nets, and the nets it has no pin for. Left: the supplies it takes in, its ground
 *  last. Right: what it puts out, then its signals (a sensor's VCC and GND on the left, SDA and SCL on the right, as
 *  its datasheet draws it). `signalSide` is where signals go first; past six they spill onto the other side. */
export function icSymbolFor(
  nets: UnitNet[],
  signalSide: SignalSide,
  g: Geo = GEO_1,
): { sym: IcSymbol; pins: SidePin[]; overflow: UnitNet[] } {
  const fed = nets.filter((n) => n.cls === "power" && n.fed);
  const feeds = nets.filter((n) => n.cls === "power" && !n.fed);
  const grounds = nets.filter((n) => n.cls === "ground");
  const signals = nets.filter((n) => n.cls === "signal");
  // Up to eight pins, the supplies and ground first.
  const order = [...fed.slice(0, 1), ...grounds.slice(0, 1), ...feeds.slice(0, 1), ...signals, ...fed.slice(1), ...feeds.slice(1), ...grounds.slice(1)];
  const kept = new Set(order.slice(0, MAX_PINS));
  const overflow = order.slice(MAX_PINS);
  const nameOf = (n: UnitNet) =>
    n.cls === "ground"
      ? "GND"
      : n.cls === "signal"
        ? n.name
        : n.fed
          ? n === fed[0] ? (feeds.length ? "VIN" : "VCC") : railName(n.name)
          : n === feeds[0] && fed.length ? "VOUT" : railName(n.name);
  const has = (n: UnitNet) => kept.has(n);
  const sig = signals.filter(has);
  // More than six signals on one side spill onto the other.
  const towards = sig.slice(0, 6);
  const away = sig.slice(6);
  const left = [...fed.filter(has), ...(signalSide === "left" ? towards : away), ...grounds.filter(has)];
  const right = [...feeds.filter(has), ...(signalSide === "right" ? towards : away)];

  const gapOf = (a: UnitNet, b: UnitNet) =>
    a.cls === "signal" && b.cls === "signal" ? g.pitch : a.cls !== "signal" && a.cls === b.cls ? g.pairGap : g.powerGap;
  const spanOf = (side: UnitNet[]) => side.slice(1).reduce((s, n, i) => s + gapOf(side[i], n), 0);
  const h = Math.max(g.minH, up20(Math.max(spanOf(left), spanOf(right)) + 2 * g.bodyPad));
  const widest = (side: UnitNet[]) => Math.max(0, ...side.map((n) => textWidthOf(nameOf(n), g.pinFont)));
  const w = Math.max(g.minW, up20(widest(left) + widest(right) + 28 * g.k));

  const pins: SidePin[] = [];
  for (const [side, list] of [["left", left], ["right", right]] as const) {
    let dy = -spanOf(list) / 2;
    list.forEach((net, i) => {
      if (i > 0) dy += gapOf(list[i - 1], net);
      pins.push({ name: nameOf(net), side, dy, net });
    });
  }
  const scaled = g.k > 1 ? { lead: g.lead, font: g.pinFont } : {};
  return { sym: { w, h, pins: pins.map(({ name, side, dy }) => ({ name, side, dy })), ...scaled }, pins, overflow };
}

/** How long a signal's wire is: room for its name over it. */
const signalRunOf = (name: string, g: Geo) => Math.max(g.signalRun, up10(textWidthOf(name, g.labelFont) + 14 * g.k));

/** How far a wire and what ends it reach beyond the pin, for the layout. */
const reachOf = (net: UnitNet, g: Geo) => (net.cls === "signal" ? signalRunOf(net.name, g) : g.run + 12);

// ───────────────────────────── the sheet ─────────────────────────────

/** What the schematic pass reports: PcbReport minus Convert's airwires. */
export type SchematicReport = Omit<PcbReport, "airwires">;

const PER_COLUMN = 4;
const SHEET = "sheet-1";

// schem-canvas.tsx draws the page from (60, 60) inside a 26 px zone border, and the title block in its bottom-left
// corner, so the blocks stop above it.
const PAGE_AT = 60;
const ZONE = 26;
const INSET = 14;
/** Room left at the bottom of the frame for the title block. */
const TITLE_ROOM = 104;
/** Between two blocks, and between two rows of blocks: at least the first, at most the second. */
const BLOCK_GAP = [16, 60] as const;
const ROW_GAP = [20, 60] as const;
/** Between two blocks of a grid (two rows). */
const GRID_GAP = 20;
/** Smallest page first: a small build reads on A4, a big one takes a bigger sheet instead of running off it. */
const PAGES = ["A4", "A3", "A2", "A1", "A0"];

/** The page's drawing area inside its frame, above the title block. */
function areaOf(size: string) {
  const page = SHEET_PAGES[size];
  return {
    left: PAGE_AT + ZONE + INSET,
    right: PAGE_AT + page.w - ZONE - INSET,
    top: PAGE_AT + ZONE + INSET,
    bottom: PAGE_AT + page.h - ZONE - TITLE_ROOM,
  };
}

const at10 = (v: number) => Math.round(v / 10) * 10;

/** A unit as the sheet draws it: its symbol and how far it reaches from its centre each way. */
type Drawn = {
  u: BomUnit;
  nets: UnitNet[];
  kind: SymbolKind;
  ic: ReturnType<typeof icSymbolFor> | null;
  /** A two-terminal part between a supply and ground stands upright. */
  upright: boolean;
  l: number;
  r: number;
  t: number;
  b: number;
};

/** The build's schematic on Sheet 1, the page size it takes, and what it holds. Ids run obj_1…obj_N in drawing
 *  order, so the PCB store's id counter re-seeds past them. */
export function schematicFromBuild(src: ArtifactSource): {
  objects: CanvasObject[];
  report: SchematicReport;
  page: string;
} {
  const nets = netsFor(src);
  const units = bomUnitsOf(src);
  const onBoard = units.filter((u) => !u.offBoard);

  // What each unit draws, and its reach.
  const drawnOf = (u: BomUnit, g: Geo): Drawn => {
    const unitNets = netsOfNode(nets.wires, u.row.ref);
    const kind = symbolKindOf(u.ref, unitNets.length);
    if (kind === "ic") {
      const ic = icSymbolFor(unitNets, "right", g);
      const { w, h } = ic.sym;
      const side = (s: "left" | "right") => {
        const list = ic.pins.filter((p) => p.side === s);
        return list.length ? g.lead + Math.max(...list.map((p) => reachOf(p.net, g))) : 0;
      };
      const valueW = textWidthOf(u.row.name, g.labelFont);
      // A supply's flag stands over its pin (its name on top), a ground hangs under it: room for both.
      const flagTop = Math.max(0, ...ic.pins.filter((p) => p.net.cls === "power").map((p) => g.rise + 28 - p.dy));
      const groundFoot = Math.max(0, ...ic.pins.filter((p) => p.net.cls === "ground").map((p) => p.dy + g.rise + 12));
      return {
        u,
        nets: unitNets,
        kind,
        ic,
        upright: false,
        l: w / 2 + side("left"),
        r: Math.max(w / 2 + side("right"), valueW - w / 2 + 4),
        t: Math.max(h / 2 + 18 * g.k, flagTop),
        b: Math.max(h / 2 + 18 * g.k, groundFoot),
      };
    }
    const two = unitNets.slice(0, 2);
    const upright = two.length === 2 && two.some((n) => n.cls === "power") && two.some((n) => n.cls === "ground");
    const lead = Math.max(...pinsOf({ id: "", kind, x: 0, y: 0 }).map((p) => Math.abs(p.x)));
    if (upright) return { u, nets: unitNets, kind, ic: null, upright, l: 40, r: 24, t: lead + g.run + 28, b: lead + g.run + 10 };
    const reach = (n: UnitNet | undefined) => lead + (n ? reachOf(n, g) : 0);
    return { u, nets: unitNets, kind, ic: null, upright, l: reach(two[0]), r: reach(two[1]), t: 24, b: 24 };
  };

  // Columns: one per role group, in BOM order, up to `perColumn` to a column; a block per group.
  type Column = { units: Drawn[]; l: number; r: number; h: number };
  type Block = { title: string; columns: Column[]; w: number; h: number };
  const groups = WIRING_ROLES.map((roles) => onBoard.filter((u) => roles.includes(u.row.category)));
  const blocksOf = (g: Geo, perColumn: number): Block[] => {
    const out: Block[] = [];
    groups.forEach((units, gi) => {
      if (!units.length) return;
      const group = units.map((u) => drawnOf(u, g));
      const columns: Column[] = [];
      for (let i = 0; i < group.length; i += perColumn) {
        const list = group.slice(i, i + perColumn);
        columns.push({
          units: list,
          l: Math.max(...list.map((d) => d.l)),
          r: Math.max(...list.map((d) => d.r)),
          h: list.reduce((s, d) => s + d.t + d.b, 0) + g.unitGap * (list.length - 1),
        });
      }
      const w = columns.reduce((s, c) => s + c.l + c.r, 0) + g.colGap * (columns.length - 1) + 2 * g.pad;
      const h = g.head + Math.max(...columns.map((c) => c.h)) + g.foot;
      out.push({ title: WIRING_BLOCKS[gi], columns, w: up10(w), h: up10(h) });
    });
    return out;
  };
  // The blocks in one row, or in two (the first half over the second) when that lets a small build draw larger.
  const rowsOf = (bs: Block[], rows: number): Block[][] =>
    rows === 1 || bs.length < 2 ? [bs] : [bs.slice(0, Math.ceil(bs.length / 2)), bs.slice(Math.ceil(bs.length / 2))];
  const rowWOf = (bs: Block[], gap: number) => bs.reduce((s, b) => s + b.w, 0) + gap * Math.max(0, bs.length - 1);
  const tallestOf = (bs: Block[]) => Math.max(0, ...bs.map((b) => b.h));
  const sizeOf = (rs: Block[][]) => ({
    w: Math.max(...rs.map((r) => rowWOf(r, BLOCK_GAP[0]))),
    h: rs.reduce((s, r) => s + tallestOf(r), 0) + ROW_GAP[0] * (rs.length - 1),
  });
  const roomOf = (size: string) => {
    const a = areaOf(size);
    return { w: a.right - a.left, h: a.bottom - a.top };
  };
  const fits = (rs: Block[][], size: string) => {
    const z = sizeOf(rs);
    const room = roomOf(size);
    return z.w <= room.w && z.h <= room.h;
  };
  // The smallest page that holds the blocks in one row at scale 1, stacking each group's parts as high as the page
  // lets them. Those columns are the board's (each part keeps its place in them below, so the board is the same
  // however the sheet arranges its parts); then, on that page, the arrangement that draws the parts largest.
  let page = PAGES[PAGES.length - 1];
  let boardPer = 1;
  search: for (const size of PAGES) {
    for (let n = PER_COLUMN; n >= 1; n--) {
      if (fits(rowsOf(blocksOf(GEO_1, n), 1), size)) {
        page = size;
        boardPer = n;
        break search;
      }
    }
  }
  const boardAt = new Map<string, { col: number; at: number }>();
  let boardCols = 0;
  for (const units of groups) {
    units.forEach((u, i) => boardAt.set(u.ref, { col: boardCols + Math.floor(i / boardPer), at: i % boardPer }));
    boardCols += Math.ceil(units.length / boardPer);
  }
  const scaleOf = (rs: Block[][]) => {
    if (!fits(rs, page)) return 0;
    const z = sizeOf(rs);
    const room = roomOf(page);
    return Math.min(MAX_SCALE, Math.floor(Math.min(room.w / z.w, room.h / z.h) * 10) / 10);
  };
  // Largest first; on a tie one row (it reads left to right in one line), then the board's own columns.
  let pick = { per: boardPer, rows: 1, k: Math.max(1, scaleOf([blocksOf(GEO_1, boardPer)])) };
  for (let n = PER_COLUMN; n >= 1; n--) {
    for (const r of [1, 2]) {
      const rs = rowsOf(blocksOf(GEO_1, n), r);
      if (r > 1 && rs.length < 2) continue;
      const k = scaleOf(rs);
      const better = k > pick.k || (k === pick.k && r < pick.rows) || (k === pick.k && r === pick.rows && n === boardPer && pick.per !== boardPer);
      if (better) pick = { per: n, rows: r, k };
    }
  }
  // The two-terminal symbols and the supply glyphs keep their size, so step down until the larger drawing fits.
  let g = geoOf(pick.k);
  let rows = rowsOf(blocksOf(g, pick.per), pick.rows);
  while (g.k > 1 && !fits(rows, page)) {
    g = geoOf(round1(g.k - 0.1));
    rows = rowsOf(blocksOf(g, pick.per), pick.rows);
  }
  if (!fits(rows, page)) rows = rowsOf(blocksOf(GEO_1, PER_COLUMN), 1);
  const area = areaOf(page);
  const room = roomOf(page);
  const freeH = room.h - rows.reduce((s, r) => s + tallestOf(r), 0);
  const rowGap = Math.max(ROW_GAP[0], Math.min(ROW_GAP[1], Math.floor(freeH / (rows.length + 1) / 10) * 10));
  const allH = rows.reduce((s, r) => s + tallestOf(r), 0) + rowGap * (rows.length - 1);
  let rowTop = at10(area.top + Math.max(0, (room.h - allH) / 2));

  const objects: CanvasObject[] = [];
  let n = 0;
  const nextId = () => `obj_${++n}`;
  const drawn = new Set<string>();
  const overflow: SchematicReport["overflow"] = [];
  let genericIcs = 0;
  let outsideFrame = 0;
  const schematicOnly: string[] = [];
  const wire = (x: number, y: number, endX: number, endY: number) =>
    objects.push({ id: nextId(), kind: "wire", x, y, endX, endY, scope: "schematic", sheetId: SHEET });

  /** A net's wire from a pin at (px, py) going `dir`, ended by its supply flag, ground or name. */
  const connect = (px: number, py: number, dir: "left" | "right" | "up" | "down", net: UnitNet) => {
    drawn.add(net.name);
    const s = dir === "left" || dir === "up" ? -1 : 1;
    if (net.cls === "signal") {
      const run = signalRunOf(net.name, g);
      const across = dir === "left" || dir === "right";
      const ex = across ? px + s * run : px;
      const ey = across ? py : py + s * run;
      wire(px, py, ex, ey);
      objects.push({
        id: nextId(),
        kind: "net",
        x: ex,
        y: ey,
        text: net.name,
        scope: "schematic",
        sheetId: SHEET,
        props: { side: dir === "left" ? "left" : "right", ...(g.k > 1 ? { size: g.labelFont } : {}) },
      });
      return;
    }
    const ground = net.cls === "ground";
    let fx = px;
    let fy = py;
    if (dir === "left" || dir === "right") {
      // Out from the pin, then up to the flag or down to the ground.
      fx = px + s * g.run;
      wire(px, py, fx, py);
      fy = py + (ground ? g.rise : -g.rise);
      wire(fx, py, fx, fy);
    } else {
      fy = py + s * g.run;
      wire(px, py, px, fy);
    }
    objects.push(
      ground
        ? { id: nextId(), kind: "gnd", x: fx, y: fy, scope: "schematic", sheetId: SHEET }
        : { id: nextId(), kind: "vcc5v", x: fx, y: fy, text: net.name, scope: "schematic", sheetId: SHEET },
    );
  };

  // Two rows sit as a grid: both rows as wide as the wider one, their left edges in line. One row spreads its blocks
  // across the page. The frames of a row are as tall as each other when what they hold is about as tall.
  const grid = rows.length > 1;
  const gridW = Math.max(...rows.map((r) => rowWOf(r, GRID_GAP)));
  for (const blocks of rows) {
    const even = (room.w - rowWOf(blocks, 0)) / (blocks.length + 1);
    const gap = grid ? GRID_GAP : even < 20 ? BLOCK_GAP[0] : Math.min(BLOCK_GAP[1], Math.floor(even / 10) * 10);
    const extra = grid ? gridW - rowWOf(blocks, GRID_GAP) : 0;
    const each = Math.floor(extra / blocks.length / 10) * 10;
    const tallest = tallestOf(blocks);
    const level = Math.min(...blocks.map((b) => b.h)) >= 0.6 * tallest;
    const frames = blocks.map((b, i) => ({
      w: b.w + each + (i === blocks.length - 1 ? extra - each * blocks.length : 0),
      h: level ? tallest : b.h,
    }));
    // A row of blocks on the row's one middle line.
    const middle = rowTop + tallest / 2;
    rowTop += tallest + rowGap;
    let x0 = at10(area.left + Math.max(0, (room.w - (grid ? gridW : rowWOf(blocks, gap))) / 2));
  for (const [bi, block] of blocks.entries()) {
    const frame = frames[bi];
    // The block: a thin dashed frame and its title, drawn as the sheet's own lines and text (no net touches them).
    const top = at10(middle - frame.h / 2);
    const corners = [
      { x: x0, y: top },
      { x: x0 + frame.w, y: top },
      { x: x0 + frame.w, y: top + frame.h },
      { x: x0, y: top + frame.h },
    ];
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % corners.length];
      objects.push({ id: nextId(), kind: "line", x: p.x, y: p.y, endX: q.x, endY: q.y, width: 1, scope: "schematic", sheetId: SHEET, props: { source: "build", block: block.title, dash: true } });
    });
    objects.push({ id: nextId(), kind: "text", x: x0 + 6, y: top + 6, text: block.title, scope: "schematic", sheetId: SHEET, props: { source: "build", block: block.title } });

    // What the block holds, centred in its frame.
    let cx0 = x0 + g.pad + (frame.w - block.w) / 2;
    for (const col of block.columns) {
      const x = at10(cx0 + col.l);
      const inside = frame.h - g.head - g.foot;
      let y0 = top + g.head + (inside - col.h) / 2;

      for (const d of col.units) {
        const y = at10(y0 + d.t);
        y0 += d.t + d.b + g.unitGap;
        if (x - d.l < area.left - INSET || x + d.r > area.right + INSET || y - d.t < area.top - INSET || y + d.b > area.bottom + INSET) outsideFrame++;
        const u = d.u;
        const passive = isPassive(u.row);
        // The package the part really comes in (build-land.ts): the board draws and routes that land.
        const pkg = packageOf(u.part.name, u.row.category, u.ref, d.ic ? d.ic.pins.length : 2);
        const symbol: CanvasObject = {
          id: nextId(),
          kind: d.kind,
          x,
          y,
          ...(d.upright ? { rotation: 90 } : {}),
          text: u.ref,
          comment: u.row.name,
          scope: "schematic",
          sheetId: SHEET,
          props: {
            source: "build",
            category: u.row.category,
            value: u.row.name,
            ...(passive ? { qty: u.row.qty } : {}),
            ...(d.ic ? { sym: d.ic.sym } : {}),
            ...(pkg ? { pkg } : {}),
            board: boardAt.get(u.ref),
          },
        };
        objects.push(symbol);

        if (d.ic) {
          if (!pkg) genericIcs++;
          for (const p of d.ic.pins) {
            const sx = p.side === "left" ? -1 : 1;
            const px = x + sx * (d.ic.sym.w / 2 + g.lead);
            const py = y + p.dy;
            // The pin itself, at its lead's tip: the symbol draws the lead, so the pin draws nothing.
            objects.push({
              id: nextId(),
              kind: "pin",
              x: px,
              y: py,
              scope: "schematic",
              sheetId: SHEET,
              props: { source: "build", owner: symbol.id, pin: p.name, lead: true },
            });
            connect(px, py, p.side, p.net);
          }
          if (d.ic.overflow.length) overflow.push({ ref: u.ref, nets: d.ic.overflow.map((e) => e.name) });
        } else {
          if (d.kind === "crystal" && !pkg) schematicOnly.push(`${u.ref} ${u.row.name}`);
          const pins = pinsOf(symbol);
          const two = d.nets.slice(0, 2);
          if (d.upright) {
            // pins[0] is the top one once upright: the supply over it, the ground under it.
            const supply = two.find((t) => t.cls === "power")!;
            const ground = two.find((t) => t.cls === "ground")!;
            connect(pins[0].x, pins[0].y, "up", supply);
            connect(pins[1].x, pins[1].y, "down", ground);
          } else {
            two.forEach((net, i) => connect(pins[i].x, pins[i].y, i === 0 ? "left" : "right", net));
          }
        }
      }
      cx0 += col.l + col.r + g.colGap;
    }
    x0 += frame.w + gap;
  }
  }

  const offRows = bomFor(src).rows.filter((r) => offBoard(r.ref));
  const board = bookedSpec(src)?.board ?? null;
  const netOrder: string[] = [];
  for (const w of nets.wires) {
    const name = netNameOf(w.label);
    if (drawn.has(name) && !netOrder.includes(name)) netOrder.push(name);
  }
  return {
    objects,
    page,
    report: {
      units: onBoard.length,
      nets: netOrder,
      genericIcs,
      schematicOnly,
      offBoard: offRows.map((r) => `${r.ref} ${r.name}`),
      estimated: [...new Set(onBoard.filter((u) => isPassive(u.row)).map((u) => u.row.ref))],
      overflow,
      outsideFrame,
      boardMm: board ? { w: board.w, h: board.h } : null,
    },
  };
}

/** The symbol an object carries (re-exported for the sheet's readers). */
export { icSymbolOf };
