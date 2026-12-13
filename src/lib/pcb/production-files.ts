// A product's production files (dev team's gap list, item 3): what a factory needs to make its board,
// written from the board document the build drew (the same one the PCB tab and its design check read,
// manual/build-load.ts `seedPlanOf`), in one folder for a .zip:
//   Gerber (RS-274X, mm): F_Cu, B_Cu, F_Mask, B_Mask, F_Paste, B_Paste, F_SilkS, B_SilkS, Edge_Cuts
//   Excellon drill: plated holes (vias, through-hole pads) and unplated ones (mounting holes)
//   pick-and-place (the PCB software's own, exporters.ts `buildPickPlace`), the parts list (BOM) and a README.
//
// The PCB software's Gerber export runs KiCad on the server (kicad-export.ts `exportGerberViaKicad`), which a
// browser can't count on; these are written here from the same objects, in the canvas's units: positions in px
// from the board's corner at (60, 60), 10 px a millimetre (the rule DRC and the exporters use); track widths and
// via sizes in mil (drc.ts); a package's pads in px around its centre (build-land.ts). Y turns upward in the
// files, as Gerber and Excellon expect. Pure apart from the types; relative imports only (node:test).

import { landFrom, type Land, type LandPad } from "./build-land";
import { buildPickPlace, collectPcbModel } from "./exporters";
import { PAD_OFFSETS } from "./schematic-to-pcb";
import type { CanvasObject, PcbState } from "./types";
import type { ZipEntry } from "../data/zip";

const BOARD_X0 = 60;
const BOARD_Y0 = 60;
const PX_PER_MM = 10;
const MM_PER_MIL = 0.0254;
/** A track or via without its own size, in mil (drc.ts DEFAULT_WIDTH_MIL). */
const DEFAULT_TRACK_MIL = 8;
const DEFAULT_VIA_MIL = 24;
const DEFAULT_VIA_DRILL_MIL = 12;
/** The solder mask opens this much past each pad, mm (a common fab default). */
const MASK_MARGIN = 0.05;
const OUTLINE_LINE = 0.1;
const SILK_LINE = 0.15;
/** The small pads of a plain chip footprint (exporters.ts draws them the same size), mm. */
const CHIP_PAD = { w: 0.9, h: 1.1 };

/** The part of a board document the files are written from. */
export type BoardDoc = {
  objects?: CanvasObject[];
  pcbBoard?: { width: number; height: number };
};

type Side = "top" | "bottom";
type Pt = { x: number; y: number };
/** A pad in board millimetres (Y down, from the board's corner). */
type FlatPad = { at: Pt; w: number; h: number; rot: number; shape: LandPad["shape"]; drill: number | null; side: Side };

const mmOf = (px: number) => px / PX_PER_MM;
const fmt = (mm: number) => String(Math.round(mm * 1e6));
const dec = (mm: number) => mm.toFixed(3);

function boardSizeMm(doc: BoardDoc): { w: number; h: number } {
  const w = doc.pcbBoard?.width && doc.pcbBoard.width > 0 ? doc.pcbBoard.width : 720;
  const h = doc.pcbBoard?.height && doc.pcbBoard.height > 0 ? doc.pcbBoard.height : 480;
  return { w: mmOf(w), h: mmOf(h) };
}

const pcbObjects = (doc: BoardDoc) => (doc.objects ?? []).filter((o) => (o.scope ?? "schematic") === "pcb");

function turner(deg: number) {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r), s = Math.sin(r);
  return (p: Pt): Pt => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c });
}

/** Every pad on the board, in board millimetres. */
function padsOf(doc: BoardDoc): FlatPad[] {
  const out: FlatPad[] = [];
  for (const o of pcbObjects(doc)) {
    const side: Side = (o.side ?? o.layer) === "bottom" ? "bottom" : "top";
    const rot = o.rotation ?? 0;
    const turn = turner(rot);
    const land: Land | null = o.kind === "fpLand" ? landFrom((o.props as Record<string, unknown> | undefined)?.land) : null;
    if (land) {
      for (const pad of land.pads) {
        const q = turn(pad);
        out.push({
          at: { x: mmOf(o.x + q.x - BOARD_X0), y: mmOf(o.y + q.y - BOARD_Y0) },
          w: mmOf(pad.w),
          h: mmOf(pad.h),
          rot,
          shape: pad.shape,
          drill: pad.drill ? mmOf(pad.drill) : null,
          side,
        });
      }
    }
  }
  return out;
}

/** A plain chip footprint's pads (fp0805 …), which carry no land: the exporters' own offsets. */
function chipPadsOf(doc: BoardDoc, offsets: Partial<Record<string, readonly Pt[]>>): FlatPad[] {
  const out: FlatPad[] = [];
  for (const o of pcbObjects(doc)) {
    const list = offsets[o.kind];
    if (!list) continue;
    const turn = turner(o.rotation ?? 0);
    for (const off of list) {
      const q = turn(off);
      out.push({
        at: { x: mmOf(o.x + q.x - BOARD_X0), y: mmOf(o.y + q.y - BOARD_Y0) },
        w: CHIP_PAD.w,
        h: CHIP_PAD.h,
        rot: o.rotation ?? 0,
        shape: "rect",
        drill: null,
        side: (o.side ?? o.layer) === "bottom" ? "bottom" : "top",
      });
    }
  }
  return out;
}

/** One Gerber file being written: apertures are made as they are first needed. */
class Gerber {
  private apertures = new Map<string, number>();
  private defs: string[] = [];
  private body: string[] = [];
  private current = "";
  constructor(private readonly title: string, private readonly fn: string, private readonly H: number) {}

  private aperture(key: string, def: string): void {
    let d = this.apertures.get(key);
    if (d === undefined) {
      d = 10 + this.apertures.size;
      this.apertures.set(key, d);
      this.defs.push(`%ADD${d}${def}*%`);
    }
    if (this.current !== key) {
      this.body.push(`D${d}*`);
      this.current = key;
    }
  }
  private xy(p: Pt): string {
    return `X${fmt(p.x)}Y${fmt(this.H - p.y)}`;
  }
  circle(d: number): void {
    const v = Math.max(0.01, d);
    this.aperture(`C${v.toFixed(4)}`, `C,${v.toFixed(4)}`);
  }
  line(a: Pt, b: Pt): void {
    this.body.push(`${this.xy(a)}D02*`, `${this.xy(b)}D01*`);
  }
  flash(p: Pt): void {
    this.body.push(`${this.xy(p)}D03*`);
  }
  /** A filled polygon (G36/G37): a rectangle pad at any angle. */
  region(pts: Pt[]): void {
    this.body.push("G36*", `${this.xy(pts[0])}D02*`, ...pts.slice(1).map((p) => `${this.xy(p)}D01*`), `${this.xy(pts[0])}D01*`, "G37*");
  }
  arcCircle(c: Pt, r: number): void {
    // A full circle as one counter-clockwise arc from its right-hand point.
    const start = { x: c.x + r, y: c.y };
    this.body.push("G75*", `${this.xy(start)}D02*`, "G03*", `${this.xy(start)}I${fmt(-r)}J0D01*`, "G01*");
  }
  /** One pad, grown by `grow` mm on every side. */
  pad(p: FlatPad, grow = 0): void {
    const w = p.w + grow * 2, h = p.h + grow * 2;
    if (p.shape === "round") {
      this.circle(Math.max(w, h));
      this.flash(p.at);
      return;
    }
    if (p.shape === "oval") {
      const d = Math.min(w, h);
      const half = (Math.max(w, h) - d) / 2;
      const turn = turner(p.rot);
      const along = w >= h ? { x: half, y: 0 } : { x: 0, y: half };
      const q = turn(along);
      this.circle(d);
      if (half <= 0) this.flash(p.at);
      else this.line({ x: p.at.x - q.x, y: p.at.y - q.y }, { x: p.at.x + q.x, y: p.at.y + q.y });
      return;
    }
    const turn = turner(p.rot);
    const corners = [
      { x: -w / 2, y: -h / 2 },
      { x: w / 2, y: -h / 2 },
      { x: w / 2, y: h / 2 },
      { x: -w / 2, y: h / 2 },
    ].map((c) => {
      const q = turn(c);
      return { x: p.at.x + q.x, y: p.at.y + q.y };
    });
    this.region(corners);
  }
  text(): string {
    return [
      `G04 ${this.title}*`,
      `%TF.FileFunction,${this.fn}*%`,
      "%FSLAX46Y46*%",
      "%MOMM*%",
      "%LPD*%",
      "G01*",
      ...this.defs,
      ...this.body,
      "M02*",
      "",
    ].join("\n");
  }
}

type Silk = { side: Side; draw: (g: Gerber, H: number) => void };

function silkOf(doc: BoardDoc): Silk[] {
  const out: Silk[] = [];
  for (const o of pcbObjects(doc)) {
    if (o.kind !== "fpLand") continue;
    const land = landFrom((o.props as Record<string, unknown> | undefined)?.land);
    if (!land) continue;
    const side: Side = (o.side ?? o.layer) === "bottom" ? "bottom" : "top";
    const turn = turner(o.rotation ?? 0);
    const at = (p: Pt): Pt => {
      const q = turn(p);
      return { x: mmOf(o.x + q.x - BOARD_X0), y: mmOf(o.y + q.y - BOARD_Y0) };
    };
    for (const s of land.silk) {
      if (s.k === "line") out.push({ side, draw: (g) => (g.circle(SILK_LINE), g.line(at({ x: s.x1, y: s.y1 }), at({ x: s.x2, y: s.y2 }))) });
      else if (s.k === "rect") {
        const c = [
          { x: s.x - s.w / 2, y: s.y - s.h / 2 },
          { x: s.x + s.w / 2, y: s.y - s.h / 2 },
          { x: s.x + s.w / 2, y: s.y + s.h / 2 },
          { x: s.x - s.w / 2, y: s.y + s.h / 2 },
        ].map(at);
        out.push({ side, draw: (g) => (g.circle(SILK_LINE), c.forEach((p, i) => g.line(p, c[(i + 1) % 4]))) });
      } else if (s.k === "circle") out.push({ side, draw: (g) => (g.circle(SILK_LINE), g.arcCircle(at({ x: s.x, y: s.y }), mmOf(s.r))) });
      else out.push({ side, draw: (g) => (g.circle(mmOf(s.r) * 2), g.flash(at({ x: s.x, y: s.y }))) });
    }
  }
  return out;
}

type Hole = { at: Pt; d: number };

/** The plated holes (vias, through-hole pads) and the unplated ones (mounting holes). */
function holesOf(doc: BoardDoc, pads: FlatPad[]): { plated: Hole[]; unplated: Hole[] } {
  const plated: Hole[] = [];
  const unplated: Hole[] = [];
  for (const p of pads) if (p.drill) plated.push({ at: p.at, d: p.drill });
  for (const o of pcbObjects(doc)) {
    const at = { x: mmOf(o.x - BOARD_X0), y: mmOf(o.y - BOARD_Y0) };
    if (o.kind === "via") plated.push({ at, d: (o.drill ?? DEFAULT_VIA_DRILL_MIL) * MM_PER_MIL });
    else if (o.kind === "mountingHole") unplated.push({ at, d: mmOf(o.drill && o.drill > 0 ? o.drill : 30) });
  }
  return { plated, unplated };
}

/** An Excellon drill file (mm, decimal coordinates), Y upward like the Gerbers. */
export function excellonOf(holes: Hole[], H: number, plated: boolean): string {
  const sizes = [...new Set(holes.map((h) => h.d.toFixed(3)))].sort((a, b) => Number(a) - Number(b));
  const lines = ["M48", `; ${plated ? "Plated" : "Unplated"} holes, made by IDEEZA`, "FMAT,2", "METRIC,TZ"];
  sizes.forEach((s, i) => lines.push(`T${i + 1}C${s}`));
  lines.push("%", "G90", "G05");
  sizes.forEach((s, i) => {
    lines.push(`T${i + 1}`);
    for (const h of holes) if (h.d.toFixed(3) === s) lines.push(`X${dec(h.at.x)}Y${dec(H - h.at.y)}`);
  });
  lines.push("T0", "M30", "");
  return lines.join("\n");
}

/** True when the document holds a board with at least one part on it: only then are there files to make. */
export function hasBoard(doc: BoardDoc | null | undefined): doc is BoardDoc {
  return !!doc?.pcbBoard && pcbObjects(doc).some((o) => o.kind === "fpLand" || o.kind === "track");
}

export type ProductionFile = { name: string; text: string };

/** Every production file, named as a factory expects them (`<base>-F_Cu.gbr` …). `bomCsv`: the parts list
 *  (product-deliverables.tsx `fileFor("parts")`). */
export function productionFilesOf(
  doc: BoardDoc,
  base: string,
  opts: { bomCsv?: string | null; productName?: string } = {},
): ProductionFile[] {
  const { w: W, h: H } = boardSizeMm(doc);
  const pads = [...padsOf(doc), ...chipPadsOf(doc, PAD_OFFSETS)];
  const g = (layer: string, fn: string) => new Gerber(`${opts.productName ?? base} ${layer}`, fn, H);
  const copper: Record<Side, Gerber> = { top: g("F_Cu", "Copper,L1,Top"), bottom: g("B_Cu", "Copper,L2,Bot") };
  const mask: Record<Side, Gerber> = { top: g("F_Mask", "Soldermask,Top"), bottom: g("B_Mask", "Soldermask,Bot") };
  const paste: Record<Side, Gerber> = { top: g("F_Paste", "Paste,Top"), bottom: g("B_Paste", "Paste,Bot") };
  const silk: Record<Side, Gerber> = { top: g("F_SilkS", "Legend,Top"), bottom: g("B_SilkS", "Legend,Bot") };
  const edge = g("Edge_Cuts", "Profile,NP");

  for (const o of pcbObjects(doc)) {
    if (o.kind === "track") {
      const side: Side = (o.layer ?? "top") === "bottom" ? "bottom" : "top";
      copper[side].circle((o.width ?? DEFAULT_TRACK_MIL) * MM_PER_MIL);
      copper[side].line(
        { x: mmOf(o.x - BOARD_X0), y: mmOf(o.y - BOARD_Y0) },
        { x: mmOf((o.endX ?? o.x) - BOARD_X0), y: mmOf((o.endY ?? o.y) - BOARD_Y0) },
      );
    } else if (o.kind === "via") {
      const at = { x: mmOf(o.x - BOARD_X0), y: mmOf(o.y - BOARD_Y0) };
      for (const side of ["top", "bottom"] as const) {
        copper[side].circle((o.width ?? DEFAULT_VIA_MIL) * MM_PER_MIL);
        copper[side].flash(at);
      }
    }
  }
  for (const p of pads) {
    const sides: Side[] = p.drill ? ["top", "bottom"] : [p.side];
    for (const side of sides) {
      copper[side].pad(p);
      mask[side].pad(p, MASK_MARGIN);
      if (!p.drill) paste[side].pad(p);
    }
  }
  for (const s of silkOf(doc)) s.draw(silk[s.side], H);

  // The board's edge: the outline the maker drew, else the board's own rectangle.
  const model = collectPcbModel({ objects: doc.objects ?? [], pcbBoard: doc.pcbBoard, selectedIds: [] } as unknown as PcbState);
  const outline = model.outline;
  edge.circle(OUTLINE_LINE);
  if (outline?.shape === "circle") edge.arcCircle({ x: outline.x, y: outline.y }, outline.r);
  else {
    const pts =
      outline?.shape === "poly"
        ? outline.pts
        : outline?.shape === "rect"
          ? [
              { x: outline.x, y: outline.y },
              { x: outline.x + outline.w, y: outline.y },
              { x: outline.x + outline.w, y: outline.y + outline.h },
              { x: outline.x, y: outline.y + outline.h },
            ]
          : [
              { x: 0, y: 0 },
              { x: W, y: 0 },
              { x: W, y: H },
              { x: 0, y: H },
            ];
    pts.forEach((p, i) => edge.line(p, pts[(i + 1) % pts.length]));
  }

  const holes = holesOf(doc, pads);
  const files: ProductionFile[] = [
    { name: `${base}-F_Cu.gbr`, text: copper.top.text() },
    { name: `${base}-B_Cu.gbr`, text: copper.bottom.text() },
    { name: `${base}-F_Mask.gbr`, text: mask.top.text() },
    { name: `${base}-B_Mask.gbr`, text: mask.bottom.text() },
    { name: `${base}-F_Paste.gbr`, text: paste.top.text() },
    { name: `${base}-B_Paste.gbr`, text: paste.bottom.text() },
    { name: `${base}-F_SilkS.gbr`, text: silk.top.text() },
    { name: `${base}-B_SilkS.gbr`, text: silk.bottom.text() },
    { name: `${base}-Edge_Cuts.gbr`, text: edge.text() },
    { name: `${base}-PTH.drl`, text: excellonOf(holes.plated, H, true) },
    { name: `${base}-NPTH.drl`, text: excellonOf(holes.unplated, H, false) },
    { name: `${base}-pick-and-place.csv`, text: buildPickPlace(model, "CSV").text + "\n" },
  ];
  if (opts.bomCsv) files.push({ name: `${base}-bom.csv`, text: opts.bomCsv });
  files.push({ name: "README.txt", text: readmeOf(opts.productName ?? base, W, H, model.comps.length, holes, files.map((f) => f.name)) });
  return files;
}

function readmeOf(name: string, W: number, H: number, parts: number, holes: { plated: Hole[]; unplated: Hole[] }, names: string[]): string {
  return [
    `${name}: production files`,
    "Made by IDEEZA from the board in this browser.",
    "",
    `Board: ${W.toFixed(1)} × ${H.toFixed(1)} mm, 2 copper layers`,
    `Parts placed: ${parts}`,
    `Holes: ${holes.plated.length} plated, ${holes.unplated.length} unplated`,
    "Units: millimetres. Origin: the board's bottom-left corner.",
    "",
    "Files",
    ...names.map((n) => `- ${n}`),
    "",
    "Open the Gerbers in a Gerber viewer and check them before you order.",
    "",
  ].join("\n");
}

/** The files as zip entries in one folder. */
export function productionZipEntries(files: ProductionFile[], folder: string): ZipEntry[] {
  return files.map((f) => ({ name: `${folder}/${f.name}`, data: f.text }));
}
