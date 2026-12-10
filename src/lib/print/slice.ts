// The slicer (owner, 2026-12-10: our own slicer, in the browser, no credits): lays the printed parts out on
// the printer's plate, cuts each into layers and fills every layer the way a filament printer lays it down —
// walls round each outline (outer wall last), solid floors and tops, sparse infill between, a brim when
// asked, supports under overhangs steeper than 45°. The paths it returns are what the Layers view draws and
// what gcode.ts writes, so the time, grams and file all come from the same lines.
//
// Coordinates are the plate's, millimetres, origin at the plate's front-left corner, z up.
//
// Pure, relative imports only (node:test).

import { meshSize, type Mesh, type PrintPart } from "./parts";
import { layerOf, materialOf, type Printer, type PrintSettings } from "./profiles";

export type PathKind = "outer" | "inner" | "solid" | "sparse" | "support" | "brim";

/** One run of the nozzle: a closed loop or polyline, or (`segs`) separate two-point lines. */
export type Path = { kind: PathKind; pts: number[]; closed: boolean; segs?: boolean };

export type Layer = { z: number; h: number; paths: Path[] };

export type Placed = {
  partId: string;
  name: string;
  copy: number;
  /** Centre of the footprint on the plate. */
  x: number;
  y: number;
  rot: 0 | 90;
  size: [number, number, number];
};

export type PlateResult = {
  placed: Placed[];
  /** The parts' triangles where they sit on this plate (for the Plate view and the 3MF). */
  meshes: { partId: string; copy: number; mesh: Mesh }[];
  layers: Layer[];
  seconds: number;
  filamentMm: number;
  grams: number;
};

export type TooBig = { partId: string; name: string; size: [number, number, number] };

export type SliceResult = {
  plates: PlateResult[];
  tooBig: TooBig[];
  /** The largest scale (%) at which every part fits, when some don't at 100 %. */
  fitScale: number | null;
  lineWidth: number;
  layerHeight: number;
  firstLayer: number;
};

export type SliceInput = {
  parts: { part: PrintPart; mesh: Mesh }[];
  printer: Printer;
  settings: PrintSettings;
};

const MARGIN = 8;
const GAP = 8;
const BRIM_MM = 5;
const FILAMENT_AREA = Math.PI * 0.875 * 0.875;

// ───────────────────────── layout ─────────────────────────

function scaled(mesh: Mesh, k: number): Mesh {
  if (k === 1) return mesh;
  const out = new Float32Array(mesh.length);
  for (let i = 0; i < mesh.length; i++) out[i] = mesh[i] * k;
  return out;
}

function placeMesh(mesh: Mesh, x: number, y: number, rot: 0 | 90): Mesh {
  const out = new Float32Array(mesh.length);
  for (let i = 0; i < mesh.length; i += 3) {
    const mx = mesh[i];
    const my = mesh[i + 1];
    out[i] = (rot === 90 ? -my : mx) + x;
    out[i + 1] = (rot === 90 ? mx : my) + y;
    out[i + 2] = mesh[i + 2];
  }
  return out;
}

type Item = { part: PrintPart; mesh: Mesh; size: [number, number, number]; copy: number };

/** Rows across the plate, a new plate when the rows run out; each part turned 90° only if that is how it fits. */
function arrange(items: Item[], printer: Printer): { plates: { item: Item; x: number; y: number; rot: 0 | 90 }[][]; tooBig: Item[] } {
  const [X, Y, Z] = printer.plate;
  const W = X - 2 * MARGIN;
  const D = Y - 2 * MARGIN;
  const tooBig: Item[] = [];
  const fits: { item: Item; l: number; w: number; rot: 0 | 90 }[] = [];
  for (const item of items) {
    const [l, w, h] = item.size;
    if (h > Z) tooBig.push(item);
    else if (l <= W && w <= D) fits.push({ item, l, w, rot: 0 });
    else if (w <= W && l <= D) fits.push({ item, l: w, w: l, rot: 90 });
    else tooBig.push(item);
  }
  fits.sort((a, b) => b.w - a.w || b.l - a.l);
  const plates: { item: Item; x: number; y: number; rot: 0 | 90 }[][] = [];
  let plate: { item: Item; x: number; y: number; rot: 0 | 90; l: number; w: number }[] = [];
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
    plates.push(plate.map((p) => ({ item: p.item, x: p.x + dx, y: p.y + dy, rot: p.rot })));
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
    plate.push({ item: f.item, x: MARGIN + cx + f.l / 2, y: MARGIN + cy + f.w / 2, rot: f.rot, l: f.l, w: f.w });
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
  for (let i = 0, j = n - 1; i < n; j = i++) a += l[j * 2] * l[i * 2 + 1] - l[i * 2] * l[j * 2 + 1];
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
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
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
      const ax = out[m - 4], ay = out[m - 3], bx = out[m - 2], by = out[m - 1];
      const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (Math.abs(cross) < 1e-4) {
        out[m - 2] = x;
        out[m - 1] = y;
        continue;
      }
    }
    out.push(x, y);
  }
  if (out.length >= 4 && Math.hypot(out[0] - out[out.length - 2], out[1] - out[out.length - 1]) < 0.05) out.length -= 2;
  return out.length >= 6 ? out : [];
}

/** The triangle soup cut at each height: the outlines of every layer. */
function section(mesh: Mesh, zc: number[]): Loop[][] {
  const n = zc.length;
  const buckets: number[][] = Array.from({ length: n }, () => []);
  const first = zc[0];
  const step = n > 1 ? zc[1] - zc[0] : 1;
  for (let t = 0; t < mesh.length; t += 9) {
    const a = mesh[t + 2], b = mesh[t + 5], c = mesh[t + 8];
    const lo = Math.min(a, b, c);
    const hi = Math.max(a, b, c);
    let i = Math.max(0, Math.floor((lo - first) / step) - 1);
    while (i < n && zc[i] < lo) i++;
    for (; i < n && zc[i] <= hi; i++) buckets[i].push(t);
  }
  const key = (x: number, y: number) => `${Math.round(x * 1e3)},${Math.round(y * 1e3)}`;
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
          pts.push(mesh[p] + (mesh[q] - mesh[p]) * k, mesh[p + 1] + (mesh[q + 1] - mesh[p + 1]) * k);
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
    const x = l[i * 2], y = l[i * 2 + 1];
    let e1x = x - l[p * 2], e1y = y - l[p * 2 + 1];
    let e2x = l[q * 2] - x, e2y = l[q * 2 + 1] - y;
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    e1x /= l1; e1y /= l1; e2x /= l2; e2y /= l2;
    const n1x = -e1y, n1y = e1x, n2x = -e2y, n2y = e2x;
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

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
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
    const x = off[i * 2], y = off[i * 2 + 1];
    for (const l of region) {
      const m = l.length / 2;
      for (let a = 0, b = m - 1; a < m; b = a++) {
        if (segDist(x, y, l[b * 2], l[b * 2 + 1], l[a * 2], l[a * 2 + 1]) < d * 0.97 - 0.01) return false;
      }
    }
  }
  return true;
}

/** Parallel lines `s` apart at `angle` inside the loops (even-odd), as separate segments, every other one turned. */
function fill(loops: Loop[], s: number, angle: number): number[] {
  const c = Math.cos(angle), sn = Math.sin(angle);
  const rot = loops.map((l) => {
    const r: number[] = [];
    for (let i = 0; i < l.length; i += 2) r.push(l[i] * c + l[i + 1] * sn, -l[i] * sn + l[i + 1] * c);
    return r;
  });
  let y0 = Infinity, y1 = -Infinity;
  for (const r of rot) for (let i = 1; i < r.length; i += 2) {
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
        const ya = r[a * 2 + 1], yb = r[b * 2 + 1];
        if (ya > y !== yb > y) xs.push(r[a * 2] + ((r[b * 2] - r[a * 2]) * (y - ya)) / (yb - ya));
      }
    }
    xs.sort((p, q) => p - q);
    const row: number[] = [];
    for (let k = 0; k + 1 < xs.length; k += 2) if (xs[k + 1] - xs[k] > 0.3) row.push(xs[k], xs[k + 1]);
    if (flip) row.reverse();
    flip = !flip;
    for (let k = 0; k + 1 < row.length; k += 2) {
      const xa = row[k], xb = row[k + 1];
      out.push(xa * c - y * sn, xa * sn + y * c, xb * c - y * sn, xb * sn + y * c);
    }
  }
  return out;
}

// ───────────────────────── one part ─────────────────────────

type PartLayers = Path[][];

function slicePart(mesh: Mesh, zc: number[], settings: PrintSettings, w: number, h: number): PartLayers {
  const loopsByLayer = section(mesh, zc);
  const n = loopsByLayer.length;
  const net = loopsByLayer.map((ls) => ls.reduce((a, l) => a + area(l), 0));
  const solidN = Math.max(3, Math.ceil(0.8 / h));
  const layers: PartLayers = [];
  for (let i = 0; i < n; i++) {
    const loops = loopsByLayer[i];
    const paths: Path[] = [];
    if (!loops.length) {
      layers.push(paths);
      continue;
    }
    let solid = i < solidN;
    for (let k = 1; k <= solidN && !solid; k++) {
      const up = i + k < n ? net[i + k] : 0;
      const down = i - k >= 0 ? net[i - k] : 0;
      if (up < net[i] * 0.9 - 1 || down < net[i] * 0.9 - 1) solid = true;
    }
    // Regions: each outline with the holes inside it.
    const outers = loops.filter((l) => area(l) > 0);
    const holes = loops.filter((l) => area(l) < 0);
    for (const outer of outers) {
      const b = boxOf(outer);
      const region = [outer, ...holes.filter((hl) => hl[0] >= b[0] && hl[0] <= b[2] && hl[1] >= b[1] && hl[1] <= b[3] && inside(outer, hl[0], hl[1]))];
      const walls: Path[] = [];
      let innermost: Loop[] | null = region;
      for (let k = 0; k < settings.walls; k++) {
        const d = w / 2 + k * w;
        const ring: Loop[] = [];
        let ok = true;
        for (const l of region) {
          const o = offset(l, d);
          if (!o || !clear(o, region, d)) {
            ok = false;
            break;
          }
          ring.push(o);
        }
        if (!ok) {
          innermost = null;
          break;
        }
        for (const o of ring) walls.push({ kind: k === 0 ? "outer" : "inner", pts: o, closed: true });
      }
      // Inner walls first, the outer wall last (a cleaner outside).
      walls.sort((p, q) => (p.kind === q.kind ? 0 : p.kind === "outer" ? 1 : -1));
      paths.push(...walls);
      if (!innermost) continue;
      const d = settings.walls * w - w * 0.15;
      const edge: Loop[] = [];
      let ok = true;
      for (const l of region) {
        const o = offset(l, d);
        if (!o || !clear(o, region, d)) {
          ok = false;
          break;
        }
        edge.push(o);
      }
      if (!ok) continue;
      const angle = (i % 2 === 0 ? 1 : -1) * (Math.PI / 4);
      if (solid) {
        const pts = fill(edge, w, angle);
        if (pts.length) paths.push({ kind: "solid", pts, closed: false, segs: true });
      } else if (settings.infill > 0) {
        const pts = fill(edge, w / (settings.infill / 100), angle);
        if (pts.length) paths.push({ kind: "sparse", pts, closed: false, segs: true });
      }
    }
    layers.push(paths);
  }
  // A brim round the first layer's outlines.
  if (settings.brim && layers.length) {
    const brim: Path[] = [];
    for (const l of loopsByLayer[0].filter((x) => area(x) > 0)) {
      for (let k = Math.floor(BRIM_MM / w) - 1; k >= 0; k--) {
        const o = offset(l, -(w / 2 + k * w));
        if (o) brim.push({ kind: "brim", pts: o, closed: true });
      }
    }
    layers[0] = [...brim, ...layers[0]];
  }
  if (settings.supports === "auto") addSupports(mesh, zc, loopsByLayer, layers, h);
  return layers;
}

/** Columns under every face that hangs over at more than 45°, from the plate or the part below, as rows of lines. */
function addSupports(mesh: Mesh, zc: number[], loops: Loop[][], layers: PartLayers, h: number) {
  const G = 2;
  const under = new Map<string, number>();
  for (let t = 0; t < mesh.length; t += 9) {
    const ax = mesh[t], ay = mesh[t + 1], az = mesh[t + 2];
    const bx = mesh[t + 3], by = mesh[t + 4], bz = mesh[t + 5];
    const cx = mesh[t + 6], cy = mesh[t + 7], cz = mesh[t + 8];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    if (nz / len > -0.71 || Math.min(az, bz, cz) < zc[0] + h) continue;
    const det = ux * vy - uy * vx;
    if (Math.abs(det) < 1e-9) continue;
    for (let gx = Math.ceil(Math.min(ax, bx, cx) / G); gx * G <= Math.max(ax, bx, cx); gx++) {
      for (let gy = Math.ceil(Math.min(ay, by, cy) / G); gy * G <= Math.max(ay, by, cy); gy++) {
        const px = gx * G - ax, py = gy * G - ay;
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
  const rows: Map<number, number[]>[] = zc.map(() => new Map());
  for (const [k, zTop] of under) {
    const [gx, gy] = k.split(",").map(Number);
    const x = gx * G, y = gy * G;
    let from = 0;
    for (let i = 0; i < zc.length && zc[i] + h < zTop - h; i++) {
      if (loops[i].some((l) => inside(l, x, y))) {
        from = i + 2;
        continue;
      }
      if (i < from) continue;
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
        const a = start * G, b = end === start ? start * G + 0.6 : end * G;
        pts.push(a, gy * G, b, gy * G);
        start = gxs[j];
      }
    }
    if (pts.length) layers[i].push({ kind: "support", pts, closed: false, segs: true });
  });
}

// ───────────────────────── estimate ─────────────────────────

function lengthOf(p: Path): number {
  let L = 0;
  const pts = p.pts;
  if (p.segs) {
    for (let i = 0; i + 3 < pts.length; i += 4) L += Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]);
    return L;
  }
  for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  if (p.closed && pts.length >= 4) L += Math.hypot(pts[0] - pts[pts.length - 2], pts[1] - pts[pts.length - 1]);
  return L;
}

/** Nozzle speed for a path, mm/s: the printer's pace, capped by what the material takes; the first layer slow. */
export function speedOf(kind: PathKind, printer: Printer, maxSpeed: number, firstLayer: boolean): number {
  if (firstLayer) return Math.min(35, maxSpeed);
  const s = printer.speed;
  const pace = kind === "outer" ? s * 0.6 : kind === "sparse" ? s * 1.4 : kind === "support" ? s * 1.2 : s;
  return Math.min(pace, maxSpeed);
}

const TRAVEL = 180;

// ───────────────────────── all together ─────────────────────────

export function slice({ parts, printer, settings }: SliceInput): SliceResult {
  const w = Math.round(printer.nozzle * 1.05 * 100) / 100;
  const h = layerOf(settings.quality);
  const first = Math.max(0.2, h);
  const k = Math.max(0.1, Math.min(1, (settings.scale ?? 100) / 100));
  const items: Item[] = [];
  for (const { part, mesh } of parts) {
    const count = settings.copies[part.id] ?? 1;
    if (count <= 0) continue;
    const m = scaled(mesh, k);
    const size = meshSize(m);
    for (let c = 0; c < count; c++) items.push({ part, mesh: m, size, copy: c + 1 });
  }
  const { plates, tooBig } = arrange(items, printer);
  // The scale at which the largest part fits.
  let fitScale: number | null = null;
  if (tooBig.length) {
    const [X, Y, Z] = printer.plate;
    const W = X - 2 * MARGIN, D = Y - 2 * MARGIN;
    let f = 1;
    for (const t of tooBig) {
      const [l, wd, hh] = t.size.map((v) => v / k) as [number, number, number];
      const flat = Math.max(Math.min(W / l, D / wd), Math.min(W / wd, D / l));
      f = Math.min(f, flat, Z / hh);
    }
    fitScale = Math.max(10, Math.floor(f * 100));
  }
  const mat = materialOf(settings.material);
  const results: PlateResult[] = plates.map((placed) => {
    const maxZ = Math.max(...placed.map((p) => p.item.size[2]));
    const zTop: number[] = [first];
    while (zTop[zTop.length - 1] + 1e-6 < maxZ) zTop.push(+(zTop[zTop.length - 1] + h).toFixed(4));
    const zc = zTop.map((z, i) => z - (i === 0 ? first : h) / 2);
    // Each part sliced once at its spot; its copies are the same lines moved.
    const cache = new Map<string, PartLayers>();
    const layers: Layer[] = zTop.map((z, i) => ({ z, h: i === 0 ? first : h, paths: [] }));
    const meshes: PlateResult["meshes"] = [];
    for (const p of placed) {
      const key = `${p.item.part.id}:${p.rot}`;
      let sliced = cache.get(key);
      if (!sliced) {
        const turned = placeMesh(p.item.mesh, 0, 0, p.rot);
        const zs = zc.filter((z) => z < p.item.size[2]);
        sliced = slicePart(turned, zs, settings, w, h);
        cache.set(key, sliced);
      }
      meshes.push({ partId: p.item.part.id, copy: p.item.copy, mesh: placeMesh(p.item.mesh, p.x, p.y, p.rot) });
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
    // Time and filament, from the same lines.
    let seconds = 150;
    let volume = 0;
    let lx = 0, ly = 0;
    layers.forEach((layer, i) => {
      let t = 0.4;
      for (const path of layer.paths) {
        const L = lengthOf(path);
        volume += L * w * layer.h;
        t += L / speedOf(path.kind, printer, mat.maxSpeed, i === 0);
        t += Math.hypot(path.pts[0] - lx, path.pts[1] - ly) / TRAVEL;
        if (path.segs) t += (path.pts.length / 4) * 0.08;
        lx = path.pts[path.pts.length - 2];
        ly = path.pts[path.pts.length - 1];
      }
      seconds += Math.max(t, layer.paths.length ? 5 : 0);
    });
    seconds *= 1.1;
    return {
      placed: placed.map((p) => ({ partId: p.item.part.id, name: p.item.part.name, copy: p.item.copy, x: p.x, y: p.y, rot: p.rot, size: p.item.size })),
      meshes,
      layers,
      seconds: Math.round(seconds),
      filamentMm: volume / FILAMENT_AREA,
      grams: (volume / 1000) * mat.density,
    };
  });
  return {
    plates: results,
    tooBig: tooBig
      .filter((t, i, all) => all.findIndex((o) => o.part.id === t.part.id) === i)
      .map((t) => ({ partId: t.part.id, name: t.part.name, size: t.size })),
    fitScale,
    lineWidth: w,
    layerHeight: h,
    firstLayer: first,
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

/** Every plate's time, grams and filament added up. */
export function totalsOf(r: SliceResult): { seconds: number; grams: number; meters: number; layers: number } {
  return {
    seconds: r.plates.reduce((a, p) => a + p.seconds, 0),
    grams: r.plates.reduce((a, p) => a + p.grams, 0),
    meters: r.plates.reduce((a, p) => a + p.filamentMm, 0) / 1000,
    layers: Math.max(0, ...r.plates.map((p) => p.layers.length)),
  };
}
