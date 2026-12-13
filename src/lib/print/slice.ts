// The slicer (owner, 2026-12-10: our own slicer, in the browser, no credits): lays the printed parts out on
// the printer's plate, cuts each into layers and fills every layer the way a filament printer lays it down —
// walls round each outline (outer wall last, its seam where the maker asked), solid floors and tops, sparse
// infill between in the pattern asked, a skirt and a brim when asked, a raft under everything when asked,
// supports under overhangs steeper than the threshold. Every value comes from the settings' full set (tuneOf:
// Quality, Strength, Speed, Support, Others, Filament, Machine), and the paths it returns are what the Layers
// view draws and what gcode.ts writes, so the time, grams, cost and file all come from the same lines.
//
// Coordinates are the plate's, millimetres, origin at the plate's front-left corner, z up.
//
// Pure, relative imports only (node:test).

import { meshSize, type Mesh, type PrintPart } from "./parts";
import {
  OBJECT_DEFAULT,
  tuneOf,
  type ObjectTune,
  type Printer,
  type PrintSettings,
  type Seam,
  type Tune,
} from "./profiles";

export type PathKind =
  | "outer"
  | "inner"
  | "top"
  | "solid"
  | "sparse"
  | "support"
  | "brim"
  | "skirt"
  | "raft";

/** One run of the nozzle: a closed loop or polyline, or (`segs`) separate two-point lines; `w` its line width. */
export type Path = {
  kind: PathKind;
  pts: number[];
  closed: boolean;
  segs?: boolean;
  w: number;
};

export type Layer = { z: number; h: number; paths: Path[] };

/** A turn about the plate's z axis, degrees (0–359.9). */
export type Rot = number;

/** Where a placed part is wrong: past the plate's edge, or on top of another part. */
export type Clash = "off" | "overlap";

export type Placed = {
  /** `<partId>#<copy>`: the key a move is kept under. */
  key: string;
  partId: string;
  name: string;
  copy: number;
  /** Centre of the footprint on the plate. */
  x: number;
  y: number;
  rot: Rot;
  /** The part's size along its own sides (its scale and its turn about x and y applied), before it is turned on the
   *  plate. */
  size: [number, number, number];
  /** What it covers on the plate once turned: x × y. */
  footprint: [number, number];
  /** Moved by hand (settings.moves), not where the layout put it. */
  moved: boolean;
  clash: Clash | null;
};

/** Seconds a plate spends on each kind of line, and travelling between them. */
export type TimeByKind = Partial<Record<PathKind | "travel", number>>;

export type PlateResult = {
  placed: Placed[];
  /** The parts' triangles where they sit on this plate (for the Plate view and the 3MF). */
  meshes: { partId: string; copy: number; mesh: Mesh }[];
  layers: Layer[];
  seconds: number;
  byKind: TimeByKind;
  filamentMm: number;
  grams: number;
  /** What the filament costs, US dollars. */
  cost: number;
};

export type TooBig = {
  partId: string;
  name: string;
  size: [number, number, number];
};

export type SliceResult = {
  plates: PlateResult[];
  /** A part moved past the plate's edge or onto another: nothing prints until it is moved back. */
  clash: Clash | null;
  tooBig: TooBig[];
  /** The largest scale (%) at which every part fits, when some don't at 100 %. */
  fitScale: number | null;
  lineWidth: number;
  layerHeight: number;
  firstLayer: number;
  /** Every value the print used. */
  tune: Tune;
};

export type SliceInput = {
  parts: { part: PrintPart; mesh: Mesh }[];
  printer: Printer;
  settings: PrintSettings;
};

const FILAMENT_AREA = Math.PI * 0.875 * 0.875;
const RAD = Math.PI / 180;

// ───────────────────────── a part's own changes ─────────────────────────

/** The mesh at its size along each side and turned about x then y, centred on x = y = 0, standing on z = 0. */
export function objectMesh(
  mesh: Mesh,
  k: number,
  o: ObjectTune = OBJECT_DEFAULT,
): Mesh {
  const sx = (k * o.scale[0]) / 100;
  const sy = (k * o.scale[1]) / 100;
  const sz = (k * o.scale[2]) / 100;
  const cx = Math.cos(o.rx * RAD),
    snx = Math.sin(o.rx * RAD);
  const cy = Math.cos(o.ry * RAD),
    sny = Math.sin(o.ry * RAD);
  const plain = sx === 1 && sy === 1 && sz === 1 && o.rx === 0 && o.ry === 0;
  if (plain) return mesh;
  const out = new Float32Array(mesh.length);
  for (let i = 0; i < mesh.length; i += 3) {
    const x = mesh[i] * sx;
    const y = mesh[i + 1] * sy;
    const z = mesh[i + 2] * sz;
    // About x, then about y.
    const y1 = y * cx - z * snx;
    const z1 = y * snx + z * cx;
    out[i] = x * cy + z1 * sny;
    out[i + 1] = y1;
    out[i + 2] = -x * sny + z1 * cy;
  }
  return recentred(out);
}

/** Centred on x = y = 0 by its footprint, its lowest point on z = 0. */
function recentred(m: Float32Array): Float32Array {
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let i = 0; i < m.length; i += 3) {
    if (m[i] < minX) minX = m[i];
    if (m[i] > maxX) maxX = m[i];
    if (m[i + 1] < minY) minY = m[i + 1];
    if (m[i + 1] > maxY) maxY = m[i + 1];
    if (m[i + 2] < minZ) minZ = m[i + 2];
  }
  const dx = (minX + maxX) / 2,
    dy = (minY + maxY) / 2;
  for (let i = 0; i < m.length; i += 3) {
    m[i] -= dx;
    m[i + 1] -= dy;
    m[i + 2] -= minZ;
  }
  return m;
}

/** Area of the faces hanging over at less than `angle` from flat (and not on the plate): what would need support. */
export function overhangArea(m: Mesh, angle: number): number {
  const lim = -Math.cos(angle * RAD);
  let a = 0;
  for (let t = 0; t < m.length; t += 9) {
    if (Math.min(m[t + 2], m[t + 5], m[t + 8]) < 0.3) continue;
    const ux = m[t + 3] - m[t],
      uy = m[t + 4] - m[t + 1],
      uz = m[t + 5] - m[t + 2];
    const vx = m[t + 6] - m[t],
      vy = m[t + 7] - m[t + 1],
      vz = m[t + 8] - m[t + 2];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len && nz / len < lim) a += len / 2;
  }
  return a;
}

/** The way up that needs the least support (then the lowest): each of the six sides tried flat on the plate. */
/** The way up with the most of the part flat on the plate (a slicer's Lay flat): each of the six sides tried. */
export function layFlat(mesh: Mesh): { rx: number; ry: number } {
  const tries: [number, number][] = [
    [0, 0],
    [90, 0],
    [180, 0],
    [270, 0],
    [0, 90],
    [0, 270],
  ];
  let best = tries[0];
  let most = -1;
  for (const [rx, ry] of tries) {
    const m = objectMesh(mesh, 1, { scale: [100, 100, 100], rx, ry });
    let a = 0;
    for (let t = 0; t < m.length; t += 9) {
      if (Math.max(m[t + 2], m[t + 5], m[t + 8]) > 0.05) continue;
      const ux = m[t + 3] - m[t],
        uy = m[t + 4] - m[t + 1];
      const vx = m[t + 6] - m[t],
        vy = m[t + 7] - m[t + 1];
      a += Math.abs(ux * vy - uy * vx) / 2;
    }
    if (a > most + 1e-6) {
      most = a;
      best = [rx, ry];
    }
  }
  return { rx: best[0], ry: best[1] };
}

export function autoOrient(
  mesh: Mesh,
  angle: number,
): { rx: number; ry: number } {
  const tries: [number, number][] = [
    [0, 0],
    [90, 0],
    [180, 0],
    [270, 0],
    [0, 90],
    [0, 270],
  ];
  let best = tries[0];
  let score = Infinity;
  for (const [rx, ry] of tries) {
    const m = objectMesh(mesh, 1, { scale: [100, 100, 100], rx, ry });
    const s = overhangArea(m, angle) + meshSize(m)[2] * 0.01;
    if (s < score - 1e-6) {
      score = s;
      best = [rx, ry];
    }
  }
  return { rx: best[0], ry: best[1] };
}

// ───────────────────────── layout ─────────────────────────

/** The mesh turned about its own centre (the parts stand centred on x = y = 0) by `rot` degrees. */
function turnZ(mesh: Mesh, rot: number): Mesh {
  if (!rot) return mesh;
  const c = Math.cos(rot * RAD),
    s = Math.sin(rot * RAD);
  const q = Math.abs(rot % 90) < 1e-6;
  const out = new Float32Array(mesh.length);
  for (let i = 0; i < mesh.length; i += 3) {
    const x = mesh[i],
      y = mesh[i + 1];
    out[i] = q ? Math.round((x * c - y * s) * 1e4) / 1e4 : x * c - y * s;
    out[i + 1] = q ? Math.round((x * s + y * c) * 1e4) / 1e4 : x * s + y * c;
    out[i + 2] = mesh[i + 2];
  }
  return q ? out : recentred(out);
}

function moved(mesh: Mesh, x: number, y: number): Mesh {
  const out = new Float32Array(mesh.length);
  for (let i = 0; i < mesh.length; i += 3) {
    out[i] = mesh[i] + x;
    out[i + 1] = mesh[i + 1] + y;
    out[i + 2] = mesh[i + 2];
  }
  return out;
}

/** A part's footprint on the plate, l × w, once turned a quarter turn (the arrange step's own turns). */
export function footprintOf(
  size: readonly number[],
  rot: number,
): [number, number] {
  return Math.abs(rot % 180) === 90 ? [size[1], size[0]] : [size[0], size[1]];
}

/** A move kept for a part: where its centre sits and its turn. */
export type Move = { x: number; y: number; rot: Rot };

/** Each placed part checked against the plate's edge and the others (a hand move can put it on either). */
function clashesOf(
  placed: { x: number; y: number; fp: [number, number] }[],
  printer: Printer,
): (Clash | null)[] {
  const [X, Y] = printer.plate;
  const boxes = placed.map((p) => [
    p.x - p.fp[0] / 2,
    p.y - p.fp[1] / 2,
    p.x + p.fp[0] / 2,
    p.y + p.fp[1] / 2,
  ]);
  const E = 0.01;
  return boxes.map(([x0, y0, x1, y1], i) => {
    if (x0 < -E || y0 < -E || x1 > X + E || y1 > Y + E) return "off";
    const hit = boxes.some(
      ([a0, b0, a1, b1], j) =>
        j !== i && x0 < a1 - E && a0 < x1 - E && y0 < b1 - E && b0 < y1 - E,
    );
    return hit ? "overlap" : null;
  });
}

type Item = {
  part: PrintPart;
  mesh: Mesh;
  size: [number, number, number];
  copy: number;
};

/** Rows across the plate, a new plate when the rows run out; each part turned 90° only if that is how it fits. The
 *  margin and gap leave room for a brim, skirt or raft round each part. */
function arrange(
  items: Item[],
  printer: Printer,
  apron: number,
): {
  plates: { item: Item; x: number; y: number; rot: Rot }[][];
  tooBig: Item[];
} {
  const [X, Y, Z] = printer.plate;
  const MARGIN = Math.max(8, apron + 2);
  const GAP = Math.max(8, apron * 2 + 2);
  const W = X - 2 * MARGIN;
  const D = Y - 2 * MARGIN;
  const tooBig: Item[] = [];
  const fits: { item: Item; l: number; w: number; rot: Rot }[] = [];
  for (const item of items) {
    const [l, w, h] = item.size;
    if (h > Z) tooBig.push(item);
    else if (l <= W && w <= D) fits.push({ item, l, w, rot: 0 });
    else if (w <= W && l <= D) fits.push({ item, l: w, w: l, rot: 90 });
    else tooBig.push(item);
  }
  fits.sort((a, b) => b.w - a.w || b.l - a.l);
  const plates: { item: Item; x: number; y: number; rot: Rot }[][] = [];
  let plate: {
    item: Item;
    x: number;
    y: number;
    rot: Rot;
    l: number;
    w: number;
  }[] = [];
  let cx = 0;
  let cy = 0;
  let rowDepth = 0;
  const close = () => {
    if (!plate.length) return;
    // Centre the plate's group on the plate.
    const minX = Math.min(...plate.map((p) => p.x - p.l / 2));
    const maxX = Math.max(...plate.map((p) => p.x + p.l / 2));
    const minY = Math.min(...plate.map((p) => p.y - p.w / 2));
    const maxY = Math.max(...plate.map((p) => p.y + p.w / 2));
    const dx = X / 2 - (minX + maxX) / 2;
    const dy = Y / 2 - (minY + maxY) / 2;
    plates.push(
      plate.map((p) => ({
        item: p.item,
        x: p.x + dx,
        y: p.y + dy,
        rot: p.rot,
      })),
    );
    plate = [];
  };
  for (const f of fits) {
    if (cx > 0 && cx + f.l > W) {
      cx = 0;
      cy += rowDepth + GAP;
      rowDepth = 0;
    }
    if (cy > 0 && cy + f.w > D) {
      close();
      cx = 0;
      cy = 0;
      rowDepth = 0;
    }
    plate.push({
      item: f.item,
      x: MARGIN + cx + f.l / 2,
      y: MARGIN + cy + f.w / 2,
      rot: f.rot,
      l: f.l,
      w: f.w,
    });
    cx += f.l + GAP;
    rowDepth = Math.max(rowDepth, f.w);
  }
  close();
  return { plates, tooBig };
}

// ───────────────────────── geometry ─────────────────────────

/** A closed outline, x,y pairs, material on its left (outer loops counter-clockwise, holes clockwise). */
type Loop = number[];

function area(l: Loop): number {
  let a = 0;
  const n = l.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++)
    a += l[j * 2] * l[i * 2 + 1] - l[i * 2] * l[j * 2 + 1];
  return a / 2;
}

function reversed(l: Loop): Loop {
  const out: number[] = [];
  for (let i = l.length / 2 - 1; i >= 0; i--) out.push(l[i * 2], l[i * 2 + 1]);
  return out;
}

function inside(l: Loop, x: number, y: number): boolean {
  let c = false;
  const n = l.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const yi = l[i * 2 + 1];
    const yj = l[j * 2 + 1];
    if (yi > y !== yj > y) {
      const xi = l[i * 2];
      const xj = l[j * 2];
      if (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
  }
  return c;
}

type Box = [number, number, number, number];
function boxOf(l: Loop): Box {
  let a = Infinity,
    b = Infinity,
    c = -Infinity,
    d = -Infinity;
  for (let i = 0; i < l.length; i += 2) {
    if (l[i] < a) a = l[i];
    if (l[i] > c) c = l[i];
    if (l[i + 1] < b) b = l[i + 1];
    if (l[i + 1] > d) d = l[i + 1];
  }
  return [a, b, c, d];
}

/** Points a hair apart or in a straight line dropped. */
function tidy(l: Loop): Loop {
  const out: number[] = [];
  const n = l.length / 2;
  for (let i = 0; i < n; i++) {
    const x = l[i * 2];
    const y = l[i * 2 + 1];
    const m = out.length;
    if (m >= 2 && Math.hypot(x - out[m - 2], y - out[m - 1]) < 0.05) continue;
    if (m >= 4) {
      const ax = out[m - 4],
        ay = out[m - 3],
        bx = out[m - 2],
        by = out[m - 1];
      const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (Math.abs(cross) < 1e-4) {
        out[m - 2] = x;
        out[m - 1] = y;
        continue;
      }
    }
    out.push(x, y);
  }
  if (
    out.length >= 4 &&
    Math.hypot(out[0] - out[out.length - 2], out[1] - out[out.length - 1]) <
      0.05
  )
    out.length -= 2;
  // Round the join too: a point on the straight line between its neighbours where the loop closes (a cut starts
  // mid-edge) would put a wall's corner too near the edge beside it.
  for (let guard = 0; guard < 4 && out.length >= 8; guard++) {
    const m = out.length / 2;
    let dropped = false;
    for (let i = 0; i < m && out.length >= 8; i++) {
      const n = out.length / 2;
      const p = (i + n - 1) % n,
        q = (i + 1) % n;
      if (i >= n) break;
      const ax = out[p * 2],
        ay = out[p * 2 + 1],
        bx = out[i * 2],
        by = out[i * 2 + 1],
        cx = out[q * 2],
        cy = out[q * 2 + 1];
      const l1 = Math.hypot(bx - ax, by - ay),
        l2 = Math.hypot(cx - bx, cy - by);
      const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
      if (
        l1 &&
        l2 &&
        Math.abs(cross) / (l1 * l2) < 1e-6 &&
        (bx - ax) * (cx - bx) + (by - ay) * (cy - by) > 0
      ) {
        out.splice(i * 2, 2);
        dropped = true;
        i--;
      }
    }
    if (!dropped) break;
  }
  return out.length >= 6 ? out : [];
}

/** The triangle soup cut at each height: the outlines of every layer. */
function section(mesh: Mesh, zc: number[]): Loop[][] {
  const n = zc.length;
  const buckets: number[][] = Array.from({ length: n }, () => []);
  const first = zc[0];
  const step = n > 1 ? zc[1] - zc[0] : 1;
  for (let t = 0; t < mesh.length; t += 9) {
    const a = mesh[t + 2],
      b = mesh[t + 5],
      c = mesh[t + 8];
    const lo = Math.min(a, b, c);
    const hi = Math.max(a, b, c);
    let i = Math.max(0, Math.floor((lo - first) / step) - 1);
    while (i < n && zc[i] < lo) i++;
    for (; i < n && zc[i] <= hi; i++) buckets[i].push(t);
  }
  const key = (x: number, y: number) =>
    `${Math.round(x * 1e3)},${Math.round(y * 1e3)}`;
  return buckets.map((tris, li) => {
    const z = zc[li];
    const segs: number[] = [];
    for (const t of tris) {
      const pts: number[] = [];
      for (let e = 0; e < 3; e++) {
        const p = t + e * 3;
        const q = t + ((e + 1) % 3) * 3;
        const zp = mesh[p + 2] === z ? z + 1e-6 : mesh[p + 2];
        const zq = mesh[q + 2] === z ? z + 1e-6 : mesh[q + 2];
        if (zp > z !== zq > z) {
          const k = (z - zp) / (zq - zp);
          pts.push(
            mesh[p] + (mesh[q] - mesh[p]) * k,
            mesh[p + 1] + (mesh[q + 1] - mesh[p + 1]) * k,
          );
        }
      }
      if (pts.length === 4) segs.push(pts[0], pts[1], pts[2], pts[3]);
    }
    // Join the cuts end to end into loops.
    const m = segs.length / 4;
    const at = new Map<string, number[]>();
    for (let s = 0; s < m; s++) {
      for (const e of [0, 1]) {
        const k = key(segs[s * 4 + e * 2], segs[s * 4 + e * 2 + 1]);
        const list = at.get(k);
        if (list) list.push(s * 2 + e);
        else at.set(k, [s * 2 + e]);
      }
    }
    const used = new Uint8Array(m);
    const loops: Loop[] = [];
    for (let s0 = 0; s0 < m; s0++) {
      if (used[s0]) continue;
      used[s0] = 1;
      const loop = [segs[s0 * 4], segs[s0 * 4 + 1]];
      let x = segs[s0 * 4 + 2];
      let y = segs[s0 * 4 + 3];
      const start = key(loop[0], loop[1]);
      for (let guard = 0; guard < m; guard++) {
        const k = key(x, y);
        if (k === start) break;
        loop.push(x, y);
        const next = (at.get(k) ?? []).find((end) => !used[end >> 1]);
        if (next === undefined) break;
        const s = next >> 1;
        used[s] = 1;
        const other = (next & 1) === 0 ? 1 : 0;
        x = segs[s * 4 + other * 2];
        y = segs[s * 4 + other * 2 + 1];
      }
      const t = tidy(loop);
      if (t.length && Math.abs(area(t)) > 0.5) loops.push(t);
    }
    // Outer loops counter-clockwise, holes clockwise: by how many others hold each.
    const boxes = loops.map(boxOf);
    return loops.map((l, i) => {
      let depth = 0;
      for (let j = 0; j < loops.length; j++) {
        if (j === i) continue;
        const b = boxes[j];
        if (l[0] < b[0] || l[0] > b[2] || l[1] < b[1] || l[1] > b[3]) continue;
        if (inside(loops[j], l[0], l[1])) depth++;
      }
      const ccw = area(l) > 0;
      return depth % 2 === 0 ? (ccw ? l : reversed(l)) : ccw ? reversed(l) : l;
    });
  });
}

/** Moves each edge `d` to its left (into the material); null when the outline closes up. */
function offset(l: Loop, d: number): Loop | null {
  const n = l.length / 2;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n;
    const q = (i + 1) % n;
    const x = l[i * 2],
      y = l[i * 2 + 1];
    let e1x = x - l[p * 2],
      e1y = y - l[p * 2 + 1];
    let e2x = l[q * 2] - x,
      e2y = l[q * 2 + 1] - y;
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    e1x /= l1;
    e1y /= l1;
    e2x /= l2;
    e2y /= l2;
    const n1x = -e1y,
      n1y = e1x,
      n2x = -e2y,
      n2y = e2x;
    const den = 1 + n1x * n2x + n1y * n2y;
    if (den < 0.3) {
      out.push(x + n1x * d, y + n1y * d, x + n2x * d, y + n2y * d);
    } else {
      out.push(x + ((n1x + n2x) * d) / den, y + ((n1y + n2y) * d) / den);
    }
  }
  const a0 = area(l);
  const a1 = area(out);
  if (Math.sign(a0) !== Math.sign(a1) || Math.abs(a1) < 0.2) return null;
  // A hole grows and an outline shrinks inward; the other way round means it turned inside out.
  if (d > 0 && Math.abs(a1) > Math.abs(a0) && a0 > 0) return null;
  return out;
}

function segDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax,
    dy = by - ay;
  const len = dx * dx + dy * dy;
  let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

/** Whether an offset outline keeps `d` clear of every outline of its region (else it runs into the next wall). */
function clear(off: Loop, region: Loop[], d: number): boolean {
  const n = off.length / 2;
  const step = Math.max(1, Math.floor(n / 24));
  for (let i = 0; i < n; i += step) {
    const x = off[i * 2],
      y = off[i * 2 + 1];
    for (const l of region) {
      const m = l.length / 2;
      for (let a = 0, b = m - 1; a < m; b = a++) {
        if (
          segDist(x, y, l[b * 2], l[b * 2 + 1], l[a * 2], l[a * 2 + 1]) <
          d * 0.97 - 0.01
        )
          return false;
      }
    }
  }
  return true;
}

/** Parallel lines `s` apart at `angle` inside the loops (even-odd), as separate segments, every other one turned. */
function fill(loops: Loop[], s: number, angle: number): number[] {
  const c = Math.cos(angle),
    sn = Math.sin(angle);
  const rot = loops.map((l) => {
    const r: number[] = [];
    for (let i = 0; i < l.length; i += 2)
      r.push(l[i] * c + l[i + 1] * sn, -l[i] * sn + l[i + 1] * c);
    return r;
  });
  let y0 = Infinity,
    y1 = -Infinity;
  for (const r of rot)
    for (let i = 1; i < r.length; i += 2) {
      if (r[i] < y0) y0 = r[i];
      if (r[i] > y1) y1 = r[i];
    }
  const out: number[] = [];
  let flip = false;
  for (let y = Math.ceil(y0 / s) * s + s * 0.5; y < y1; y += s) {
    const xs: number[] = [];
    for (const r of rot) {
      const m = r.length / 2;
      for (let a = 0, b = m - 1; a < m; b = a++) {
        const ya = r[a * 2 + 1],
          yb = r[b * 2 + 1];
        if (ya > y !== yb > y)
          xs.push(r[a * 2] + ((r[b * 2] - r[a * 2]) * (y - ya)) / (yb - ya));
      }
    }
    xs.sort((p, q) => p - q);
    const row: number[] = [];
    for (let k = 0; k + 1 < xs.length; k += 2)
      if (xs[k + 1] - xs[k] > 0.3) row.push(xs[k], xs[k + 1]);
    if (flip) row.reverse();
    flip = !flip;
    for (let k = 0; k + 1 < row.length; k += 2) {
      const xa = row[k],
        xb = row[k + 1];
      out.push(
        xa * c - y * sn,
        xa * sn + y * c,
        xb * c - y * sn,
        xb * sn + y * c,
      );
    }
  }
  return out;
}

// ───────────────────────── one part ─────────────────────────

type PartLayers = Path[][];

/** X-Y compensation: the outline grown (or shrunk) by `contourComp`, holes by `holeComp`; the first layer's outline
 *  pulled in by `elephantFoot` (it spreads under the nozzle). A loop the change would close is kept as it was. */
function compensate(loops: Loop[], t: Tune, first: boolean): Loop[] {
  const outer = -t.contourComp + (first ? t.elephantFoot : 0);
  const hole = t.holeComp;
  if (!outer && !hole) return loops;
  return loops.map((l) => {
    const d = area(l) > 0 ? outer : hole;
    if (!d) return l;
    return offset(l, d) ?? l;
  });
}

/** A loop turned to start where the seam goes: at the back, lined up layer on layer (the back-left), nearest the last
 *  stop, or anywhere (random, the same every slice). */
function seamed(
  l: Loop,
  mode: Seam,
  layer: number,
  ix: number,
  last: [number, number],
): Loop {
  const n = l.length / 2;
  let best = 0;
  if (mode === "random") {
    best = Math.abs(Math.imul(layer * 7919 + ix * 104729 + 1, 2654435761)) % n;
  } else {
    let score = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = l[i * 2],
        y = l[i * 2 + 1];
      const s =
        mode === "back"
          ? y * 1000 - x
          : mode === "aligned"
            ? y - x
            : -Math.hypot(x - last[0], y - last[1]);
      if (s > score + 1e-9) {
        score = s;
        best = i;
      }
    }
  }
  return best ? [...l.slice(best * 2), ...l.slice(0, best * 2)] : l;
}

/** Sparse infill lines in the pattern asked: rectilinear (one way, turned each layer), grid (both ways each layer) or
 *  triangles (three ways); the lines spread out so the inside is `density` full. */
function sparseOf(
  edge: Loop[],
  w: number,
  density: number,
  t: Tune,
  layer: number,
): number[] {
  const a = t.infillAngle * RAD;
  if (t.infillPattern === "grid") {
    const s = (2 * w) / density;
    return [...fill(edge, s, a), ...fill(edge, s, a + Math.PI / 2)];
  }
  if (t.infillPattern === "triangles") {
    const s = (3 * w) / density;
    return [
      ...fill(edge, s, a),
      ...fill(edge, s, a + Math.PI / 3),
      ...fill(edge, s, a + (2 * Math.PI) / 3),
    ];
  }
  return fill(edge, w / density, layer % 2 === 0 ? a : -a);
}

/** Rings inside the edge, one line apart, until they meet (a concentric top or bottom). */
function rings(edge: Loop[], w: number): Loop[] {
  const out: Loop[] = [];
  for (let k = 0; k < 400; k++) {
    const d = w / 2 + k * w;
    const ring: Loop[] = [];
    for (const l of edge) {
      const o = offset(l, d);
      if (!o || !clear(o, edge, d)) return out;
      ring.push(o);
    }
    out.push(...ring);
  }
  return out;
}

function slicePart(
  mesh: Mesh,
  zc: number[],
  settings: PrintSettings,
  t: Tune,
): PartLayers {
  const loopsByLayer = section(mesh, zc).map((ls, i) =>
    compensate(ls, t, i === 0),
  );
  const n = loopsByLayer.length;
  const net = loopsByLayer.map((ls) => ls.reduce((a, l) => a + area(l), 0));
  const less = (other: number, i: number) => other < net[i] * 0.9 - 1;
  const layers: PartLayers = [];
  let last: [number, number] = [0, 0];
  for (let i = 0; i < n; i++) {
    const loops = loopsByLayer[i];
    const paths: Path[] = [];
    if (!loops.length) {
      layers.push(paths);
      continue;
    }
    const first = i === 0;
    const wO = first ? t.widthFirst : t.widthOuter;
    const wI = first ? t.widthFirst : t.widthInner;
    // Solid where the part ends within the top or bottom shell's layers; a top surface where nothing covers it.
    let solid = i < t.bottomLayers;
    for (let k = 1; k <= t.topLayers && !solid; k++)
      if (less(i + k < n ? net[i + k] : 0, i)) solid = true;
    for (let k = 1; k <= t.bottomLayers && !solid; k++)
      if (less(i - k >= 0 ? net[i - k] : 0, i)) solid = true;
    const exposedTop = t.topLayers > 0 && (i + 1 >= n || less(net[i + 1], i));
    const exposedBottom = i === 0 || less(net[i - 1], i);
    // Regions: each outline with the holes inside it.
    const outers = loops.filter((l) => area(l) > 0);
    const holes = loops.filter((l) => area(l) < 0);
    outers.forEach((outer, oi) => {
      const b = boxOf(outer);
      const region = [
        outer,
        ...holes.filter(
          (hl) =>
            hl[0] >= b[0] &&
            hl[0] <= b[2] &&
            hl[1] >= b[1] &&
            hl[1] <= b[3] &&
            inside(outer, hl[0], hl[1]),
        ),
      ];
      const walls: {
        kind: "outer" | "inner";
        pts: Loop;
        w: number;
        ix: number;
      }[] = [];
      let whole = true;
      for (let k = 0; k < settings.walls; k++) {
        const d = k === 0 ? wO / 2 : wO + (k - 1) * wI + wI / 2;
        const ring: Loop[] = [];
        for (const l of region) {
          const o = offset(l, d);
          if (!o || !clear(o, region, d)) {
            whole = false;
            break;
          }
          ring.push(o);
        }
        if (!whole) break;
        ring.forEach((o, j) =>
          walls.push({
            kind: k === 0 ? "outer" : "inner",
            pts: o,
            w: k === 0 ? wO : wI,
            ix: oi * 31 + j,
          }),
        );
      }
      // Inner walls first, the outer wall last (a cleaner outside); each loop starting at its seam.
      walls.sort((p, q) =>
        p.kind === q.kind ? 0 : p.kind === "outer" ? 1 : -1,
      );
      for (const wall of walls) {
        const pts = seamed(wall.pts, t.seam, i, wall.ix, last);
        last = [pts[0], pts[1]];
        paths.push({ kind: wall.kind, pts, closed: true, w: wall.w });
      }
      if (!whole) return;
      const d = wO + (settings.walls - 1) * wI - wI * 0.15;
      const edge: Loop[] = [];
      for (const l of region) {
        const o = offset(l, d);
        if (!o || !clear(o, region, d)) return;
        edge.push(o);
      }
      if (solid || exposedTop) {
        const kind: PathKind = exposedTop ? "top" : "solid";
        const w = first ? t.widthFirst : exposedTop ? t.widthTop : t.widthSolid;
        const pattern = exposedTop
          ? t.topPattern
          : exposedBottom
            ? t.bottomPattern
            : "lines";
        if (pattern === "concentric") {
          for (const r of rings(edge, w))
            paths.push({ kind, pts: r, closed: true, w });
        } else {
          const pts = fill(edge, w, (i % 2 === 0 ? 1 : -1) * (Math.PI / 4));
          if (pts.length)
            paths.push({ kind, pts, closed: false, segs: true, w });
        }
      } else if (settings.infill > 0) {
        const w = t.widthSparse;
        const pts = sparseOf(edge, w, settings.infill / 100, t, i);
        if (pts.length)
          paths.push({ kind: "sparse", pts, closed: false, segs: true, w });
      }
    });
    layers.push(paths);
  }
  // A skirt a little way off, then a brim against the first layer's outlines.
  if (layers.length) {
    const wF = t.widthFirst;
    const ring: Path[] = [];
    const outers = loopsByLayer[0].filter((x) => area(x) > 0);
    if (t.skirtLoops > 0) {
      const from = t.skirtDistance + (settings.brim ? t.brimWidth : 0);
      for (const l of outers) {
        for (let k = t.skirtLoops - 1; k >= 0; k--) {
          const o = offset(l, -(from + wF / 2 + k * wF));
          if (o) ring.push({ kind: "skirt", pts: o, closed: true, w: wF });
        }
      }
    }
    if (settings.brim && t.brimWidth > 0) {
      for (const l of outers) {
        for (
          let k = Math.max(1, Math.floor(t.brimWidth / wF)) - 1;
          k >= 0;
          k--
        ) {
          const o = offset(l, -(wF / 2 + k * wF));
          if (o) ring.push({ kind: "brim", pts: o, closed: true, w: wF });
        }
      }
    }
    layers[0] = [...ring, ...layers[0]];
  }
  if (settings.supports === "auto")
    addSupports(mesh, zc, loopsByLayer, layers, t);
  return layers;
}

/** Whether (x, y) is in the part's material on a layer: inside an odd number of its outlines (inside the case's wall
 *  ring, not in the hollow the ring goes round). */
function inPart(loops: Loop[], x: number, y: number): boolean {
  let n = 0;
  for (const l of loops) {
    const b = boxOf(l);
    if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inside(l, x, y))
      n++;
  }
  return n % 2 === 1;
}

/** Whether (x, y) is within `d` of any outline of the layer (a support column keeps that far off the part). */
function near(loops: Loop[], x: number, y: number, d: number): boolean {
  if (d <= 0) return false;
  for (const l of loops) {
    const b = boxOf(l);
    if (x < b[0] - d || x > b[2] + d || y < b[1] - d || y > b[3] + d) continue;
    const m = l.length / 2;
    for (let a = 0, p = m - 1; a < m; p = a++)
      if (segDist(x, y, l[p * 2], l[p * 2 + 1], l[a * 2], l[a * 2 + 1]) < d)
        return true;
  }
  return false;
}

/** Columns under every face that hangs over at less than the threshold from flat, from the plate (or, unless asked
 *  for the plate only, from the part below), stopping the top gap short of the part, as rows of lines. */
function addSupports(
  mesh: Mesh,
  zc: number[],
  loops: Loop[][],
  layers: PartLayers,
  t: Tune,
) {
  const G = t.supportSpacing;
  const lim = -Math.cos(t.supportAngle * RAD);
  const h = zc.length > 1 ? zc[1] - zc[0] : t.layerHeight;
  const under = new Map<string, number>();
  for (let tr = 0; tr < mesh.length; tr += 9) {
    const ax = mesh[tr],
      ay = mesh[tr + 1],
      az = mesh[tr + 2];
    const bx = mesh[tr + 3],
      by = mesh[tr + 4],
      bz = mesh[tr + 5];
    const cx = mesh[tr + 6],
      cy = mesh[tr + 7],
      cz = mesh[tr + 8];
    const ux = bx - ax,
      uy = by - ay,
      uz = bz - az;
    const vx = cx - ax,
      vy = cy - ay,
      vz = cz - az;
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    if (nz / len > lim || Math.min(az, bz, cz) < zc[0] + h) continue;
    const det = ux * vy - uy * vx;
    if (Math.abs(det) < 1e-9) continue;
    for (
      let gx = Math.ceil(Math.min(ax, bx, cx) / G);
      gx * G <= Math.max(ax, bx, cx);
      gx++
    ) {
      for (
        let gy = Math.ceil(Math.min(ay, by, cy) / G);
        gy * G <= Math.max(ay, by, cy);
        gy++
      ) {
        const px = gx * G - ax,
          py = gy * G - ay;
        const s = (px * vy - py * vx) / det;
        const r = (ux * py - uy * px) / det;
        if (s < 0 || r < 0 || s + r > 1) continue;
        const z = az + s * uz + r * vz;
        const k = `${gx},${gy}`;
        const was = under.get(k);
        if (was === undefined || z < was) under.set(k, z);
      }
    }
  }
  if (!under.size) return;
  const gapLayers = Math.max(1, Math.round(t.supportTopGap / h));
  const rows: Map<number, number[]>[] = zc.map(() => new Map());
  for (const [k, zTop] of under) {
    const [gx, gy] = k.split(",").map(Number);
    const x = gx * G,
      y = gy * G;
    const top = zc.findIndex((z) => z + h / 2 > zTop - t.supportTopGap);
    const end = top < 0 ? zc.length : top;
    if (
      t.supportPlateOnly &&
      loops.slice(0, end).some((ls) => inPart(ls, x, y))
    )
      continue;
    let from = 0;
    for (let i = 0; i < end; i++) {
      if (inPart(loops[i], x, y)) {
        from = i + 1 + gapLayers;
        continue;
      }
      if (i < from || near(loops[i], x, y, t.supportXYGap)) continue;
      const row = rows[i].get(gy);
      if (row) row.push(gx);
      else rows[i].set(gy, [gx]);
    }
  }
  rows.forEach((byRow, i) => {
    const pts: number[] = [];
    for (const [gy, gxs] of byRow) {
      gxs.sort((a, b) => a - b);
      let start = gxs[0];
      for (let j = 1; j <= gxs.length; j++) {
        if (j < gxs.length && gxs[j] === gxs[j - 1] + 1) continue;
        const end = gxs[j - 1];
        const a = start * G,
          b = end === start ? start * G + 0.6 : end * G;
        pts.push(a, gy * G, b, gy * G);
        start = gxs[j];
      }
    }
    if (pts.length)
      layers[i].push({
        kind: "support",
        pts,
        closed: false,
        segs: true,
        w: t.widthSupport,
      });
  });
}

// ───────────────────────── estimate ─────────────────────────

export function lengthOf(p: Path): number {
  let L = 0;
  const pts = p.pts;
  if (p.segs) {
    for (let i = 0; i + 3 < pts.length; i += 4)
      L += Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
    return L;
  }
  for (let i = 2; i < pts.length; i += 2)
    L += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  if (p.closed && pts.length >= 4)
    L += Math.hypot(pts[0] - pts[pts.length - 2], pts[1] - pts[pts.length - 1]);
  return L;
}

/** Nozzle speed for a kind of line, mm/s: the Speed tab's, capped by what the filament takes; the first layer slow. */
export function speedFor(kind: PathKind, t: Tune, firstLayer: boolean): number {
  const want = firstLayer
    ? t.speedFirst
    : kind === "outer"
      ? t.speedOuter
      : kind === "inner"
        ? t.speedInner
        : kind === "top"
          ? t.speedTop
          : kind === "solid"
            ? t.speedSolid
            : kind === "sparse"
              ? t.speedSparse
              : kind === "support" || kind === "raft"
                ? t.speedSupport
                : t.speedFirst;
  return Math.max(1, Math.min(want, t.maxSpeed));
}

// ───────────────────────── a raft ─────────────────────────

/** Layers of lines under every part (3 mm past its footprint): the lower ones wide apart and crossing, the top one
 *  close, at the first layer's height each. */
function raftOf(boxes: [number, number, number, number][], t: Tune): Layer[] {
  const out: Layer[] = [];
  const w = t.widthFirst;
  const rh = t.firstLayerHeight;
  for (let j = 0; j < t.raftLayers; j++) {
    const top = j === t.raftLayers - 1;
    const pts: number[] = [];
    for (const [x0, y0, x1, y1] of boxes) {
      const loop: Loop = [x0, y0, x1, y0, x1, y1, x0, y1];
      pts.push(
        ...fill(
          [loop],
          top ? w : w * 3,
          top ? Math.PI / 4 : j % 2 === 0 ? 0 : Math.PI / 2,
        ),
      );
    }
    out.push({
      z: +(rh * (j + 1)).toFixed(4),
      h: rh,
      paths: pts.length
        ? [{ kind: "raft", pts, closed: false, segs: true, w }]
        : [],
    });
  }
  return out;
}

// ───────────────────────── all together ─────────────────────────

export function slice({ parts, printer, settings }: SliceInput): SliceResult {
  const t = tuneOf(settings, printer);
  const h = t.layerHeight;
  const first = t.firstLayerHeight;
  const k = Math.max(0.1, Math.min(1, (settings.scale ?? 100) / 100));
  const items: Item[] = [];
  for (const { part, mesh } of parts) {
    const count = settings.copies[part.id] ?? 1;
    if (count <= 0) continue;
    const m = objectMesh(mesh, k, settings.objects?.[part.id]);
    const size = meshSize(m);
    for (let c = 0; c < count; c++)
      items.push({ part, mesh: m, size, copy: c + 1 });
  }
  // Room round each part for what is laid round it on the plate.
  const apron = Math.max(
    settings.brim ? t.brimWidth : 0,
    t.skirtLoops > 0
      ? t.skirtDistance +
          (settings.brim ? t.brimWidth : 0) +
          t.skirtLoops * t.widthFirst
      : 0,
    t.raftLayers > 0 ? 3 : 0,
  );
  const laid = arrange(items, printer, apron);
  const tooBig = laid.tooBig;
  // A part moved by hand stays on its plate, where it was put and turned (a move kept for a part no longer on the
  // plate is ignored).
  const moves = settings.moves ?? {};
  const plates = laid.plates.map((plate) =>
    plate.map((p) => {
      const m = moves[`${p.item.part.id}#${p.item.copy}`];
      return m
        ? { ...p, x: m.x, y: m.y, rot: m.rot, moved: true }
        : { ...p, moved: false };
    }),
  );
  // The scale at which the largest part fits.
  let fitScale: number | null = null;
  if (tooBig.length) {
    const [X, Y, Z] = printer.plate;
    const W = X - 16,
      D = Y - 16;
    let f = 1;
    for (const tb of tooBig) {
      const [l, wd, hh] = tb.size.map((v) => v / k) as [number, number, number];
      const flat = Math.max(Math.min(W / l, D / wd), Math.min(W / wd, D / l));
      f = Math.min(f, flat, Z / hh);
    }
    fitScale = Math.max(10, Math.floor(f * 100));
  }
  const results: PlateResult[] = plates.map((placed) => {
    // Each part turned once; its copies are the same triangles and lines moved.
    const turned = new Map<string, { mesh: Mesh; fp: [number, number] }>();
    const turnedOf = (p: (typeof placed)[number]) => {
      const key = `${p.item.part.id}:${p.rot}`;
      let hit = turned.get(key);
      if (!hit) {
        const mesh = turnZ(p.item.mesh, p.rot);
        const s = meshSize(mesh);
        hit = { mesh, fp: [s[0], s[1]] };
        turned.set(key, hit);
      }
      return { key, ...hit };
    };
    const clashes = clashesOf(
      placed.map((p) => ({ x: p.x, y: p.y, fp: turnedOf(p).fp })),
      printer,
    );
    const maxZ = Math.max(...placed.map((p) => p.item.size[2]));
    const zTop: number[] = [first];
    // A layer is added while its middle (where it is cut) is still inside the tallest part: one more would slice
    // empty air over the top.
    while (zTop[zTop.length - 1] + h / 2 < maxZ - 1e-6)
      zTop.push(+(zTop[zTop.length - 1] + h).toFixed(4));
    const zc = zTop.map((z, i) => z - (i === 0 ? first : h) / 2);
    const cache = new Map<string, PartLayers>();
    let layers: Layer[] = zTop.map((z, i) => ({
      z,
      h: i === 0 ? first : h,
      paths: [],
    }));
    const meshes: PlateResult["meshes"] = [];
    for (const p of placed) {
      const tz = turnedOf(p);
      let sliced = cache.get(tz.key);
      if (!sliced) {
        const zs = zc.filter((z) => z < p.item.size[2]);
        sliced = slicePart(tz.mesh, zs, settings, t);
        cache.set(tz.key, sliced);
      }
      meshes.push({
        partId: p.item.part.id,
        copy: p.item.copy,
        mesh: moved(tz.mesh, p.x, p.y),
      });
      sliced.forEach((paths, i) => {
        for (const path of paths) {
          const pts = path.pts.slice();
          for (let j = 0; j < pts.length; j += 2) {
            pts[j] += p.x;
            pts[j + 1] += p.y;
          }
          layers[i].paths.push({ ...path, pts });
        }
      });
    }
    // Nothing printed at the top (a part's last layer can fall just short of its height): no empty layers there.
    while (layers.length > 1 && !layers[layers.length - 1].paths.length)
      layers.pop();
    // A raft under it all lifts every layer.
    if (t.raftLayers > 0) {
      const [X, Y] = printer.plate;
      const boxes = placed.map((p) => {
        const fp = turnedOf(p).fp;
        return [
          Math.max(0.5, p.x - fp[0] / 2 - 3),
          Math.max(0.5, p.y - fp[1] / 2 - 3),
          Math.min(X - 0.5, p.x + fp[0] / 2 + 3),
          Math.min(Y - 0.5, p.y + fp[1] / 2 + 3),
        ] as [number, number, number, number];
      });
      const raft = raftOf(boxes, t);
      const lift = raft.length ? raft[raft.length - 1].z : 0;
      layers = [
        ...raft,
        ...layers.map((l) => ({ ...l, z: +(l.z + lift).toFixed(4) })),
      ];
    }
    // Time, filament and cost, from the same lines.
    let seconds = 150;
    let volume = 0;
    const byKind: TimeByKind = {};
    let lx = 0,
      ly = 0;
    layers.forEach((layer, i) => {
      let tl = 0.4;
      for (const path of layer.paths) {
        const L = lengthOf(path);
        volume += L * path.w * layer.h * t.flow;
        const run =
          L / speedFor(path.kind, t, i === 0) +
          (path.segs ? (path.pts.length / 4) * 0.08 : 0);
        const dist = Math.hypot(path.pts[0] - lx, path.pts[1] - ly);
        const hop =
          dist > 2
            ? (2 * t.retractLength) / t.retractSpeed +
              (t.zHop > 0 ? (2 * t.zHop) / 10 : 0)
            : 0;
        const go = dist / t.speedTravel + hop;
        byKind[path.kind] = (byKind[path.kind] ?? 0) + run;
        byKind.travel = (byKind.travel ?? 0) + go;
        tl += run + go;
        lx = path.pts[path.pts.length - 2];
        ly = path.pts[path.pts.length - 1];
      }
      seconds += Math.max(tl, layer.paths.length ? 5 : 0);
    });
    seconds *= 1.1;
    const grams = (volume / 1000) * t.density;
    return {
      placed: placed.map((p, i) => ({
        key: `${p.item.part.id}#${p.item.copy}`,
        partId: p.item.part.id,
        name: p.item.part.name,
        copy: p.item.copy,
        x: p.x,
        y: p.y,
        rot: p.rot,
        size: p.item.size,
        footprint: turnedOf(p).fp,
        moved: p.moved,
        clash: clashes[i],
      })),
      meshes,
      layers,
      seconds: Math.round(seconds),
      byKind,
      filamentMm: volume / FILAMENT_AREA,
      grams,
      cost: (grams / 1000) * t.costPerKg,
    };
  });
  const all = results.flatMap((r) => r.placed);
  return {
    plates: results,
    clash: all.some((p) => p.clash === "off")
      ? "off"
      : all.some((p) => p.clash === "overlap")
        ? "overlap"
        : null,
    tooBig: tooBig
      .filter(
        (tb, i, list) => list.findIndex((o) => o.part.id === tb.part.id) === i,
      )
      .map((tb) => ({ partId: tb.part.id, name: tb.part.name, size: tb.size })),
    fitScale,
    lineWidth: t.widthDefault,
    layerHeight: h,
    firstLayer: first,
    tune: t,
  };
}

/** "2 h 15 min", "48 min". */
export function durationWords(seconds: number): string {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} min`;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
}

/** Every plate's time, grams, filament and cost added up. */
export function totalsOf(r: SliceResult): {
  seconds: number;
  grams: number;
  meters: number;
  layers: number;
  cost: number;
} {
  return {
    seconds: r.plates.reduce((a, p) => a + p.seconds, 0),
    grams: r.plates.reduce((a, p) => a + p.grams, 0),
    meters: r.plates.reduce((a, p) => a + p.filamentMm, 0) / 1000,
    layers: Math.max(0, ...r.plates.map((p) => p.layers.length)),
    cost: r.plates.reduce((a, p) => a + p.cost, 0),
  };
}
