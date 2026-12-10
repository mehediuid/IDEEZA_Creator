// What a product's print holds (owner, 2026-12-10: the whole product, on your own printer): the 3D
// Module's body — the enclosure's base and lid, or the one case shaped from the concept image — is
// printed; the board and every part on it can't come out of a filament printer, so they are named as
// "Not printed" and Send to manufacturing makes them.
//
// Each printed part is a closed triangle mesh in millimetres, z up, standing on z = 0 and centred on
// x = y = 0 — the shape the slicer cuts into layers. The base is a cup (floor and four walls, open at
// the top, as it sits on the plate); the lid a flat plate; the concept case is read from its GLB by
// the page (meshFromScene) and scaled the way the 3D viewer scales it.
//
// Pure, relative imports only (node:test).

import type { Assembly } from "../three/assembly";

export type PrintPartKind = "cup" | "plate" | "mesh";

export type PrintPart = {
  /** The assembly part's id ("enclosure:base"). */
  id: string;
  ref: string;
  name: string;
  kind: PrintPartKind;
  /** Footprint and height as it sits on the plate, millimetres: x × y × z. */
  size: [number, number, number];
  wall: number;
  /** The concept case's GLB (kind "mesh"). */
  meshUrl?: string;
};

export type NotPrinted = { ref: string; name: string };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The printed parts and the ones that aren't, from the product's 3D Module. */
export function printableOf(a: Assembly): {
  printed: PrintPart[];
  notPrinted: NotPrinted[];
} {
  const printed: PrintPart[] = [];
  const notPrinted: NotPrinted[] = [];
  for (const p of a.parts) {
    if (p.system !== "enclosure") {
      notPrinted.push({ ref: p.ref, name: p.name });
      continue;
    }
    const kind: PrintPartKind =
      p.shape === "shell-base" ? "cup" : p.shape === "mesh" ? "mesh" : "plate";
    printed.push({
      id: p.id,
      ref: p.ref,
      name: p.name,
      kind,
      // The viewer's l runs along x, w along its depth, h up: on the plate that is x, y, z.
      size: [round1(p.body.l), round1(p.body.w), round1(p.body.h)],
      wall: a.wallMm,
      meshUrl: p.meshUrl,
    });
  }
  return { printed, notPrinted };
}

/** "the enclosure base and lid" / "the enclosure" — the parts a print makes, in a line. */
export function printedWords(parts: readonly PrintPart[]): string {
  const names = parts.map((p) =>
    p.name.replace(/^Enclosure /, "").toLowerCase(),
  );
  if (parts.length === 1)
    return parts[0].kind === "mesh"
      ? "the enclosure"
      : `the enclosure ${names[0]}`;
  return `the enclosure ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// ───────────────────────── meshes ─────────────────────────

/** A triangle soup: 9 numbers a triangle (x, y, z × 3). */
export type Mesh = Float32Array;

/** Two triangles of a four-sided face, wound so the face points out of the solid. */
function quad(
  out: number[],
  a: number[],
  b: number[],
  c: number[],
  d: number[],
) {
  out.push(...a, ...c, ...b, ...a, ...d, ...c);
}

/** A closed box from (x0, y0, z0) to (x1, y1, z1). */
export function boxMesh(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): Mesh {
  const o: number[] = [];
  const p = (x: number, y: number, z: number) => [x, y, z];
  quad(o, p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0)); // bottom
  quad(o, p(x0, y0, z1), p(x0, y1, z1), p(x1, y1, z1), p(x1, y0, z1)); // top
  quad(o, p(x0, y0, z0), p(x0, y0, z1), p(x1, y0, z1), p(x1, y0, z0));
  quad(o, p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z1), p(x1, y1, z0));
  quad(o, p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), p(x0, y1, z0));
  quad(o, p(x0, y1, z0), p(x0, y1, z1), p(x0, y0, z1), p(x0, y0, z0));
  return new Float32Array(o);
}

/** An open-topped cup: outer l × w × h, walls and floor `t` thick — one closed surface. */
export function cupMesh(l: number, w: number, h: number, t: number): Mesh {
  const X = l / 2;
  const Y = w / 2;
  const x = Math.max(0.1, X - t);
  const y = Math.max(0.1, Y - t);
  const f = Math.min(t, h - 0.1);
  const o: number[] = [];
  const p = (a: number, b: number, c: number) => [a, b, c];
  quad(o, p(-X, -Y, 0), p(X, -Y, 0), p(X, Y, 0), p(-X, Y, 0)); // underside
  // outer walls
  quad(o, p(-X, -Y, 0), p(-X, -Y, h), p(X, -Y, h), p(X, -Y, 0));
  quad(o, p(X, -Y, 0), p(X, -Y, h), p(X, Y, h), p(X, Y, 0));
  quad(o, p(X, Y, 0), p(X, Y, h), p(-X, Y, h), p(-X, Y, 0));
  quad(o, p(-X, Y, 0), p(-X, Y, h), p(-X, -Y, h), p(-X, -Y, 0));
  // the rim, four strips between the outer and inner edges
  quad(o, p(-X, -Y, h), p(-X, Y, h), p(-x, y, h), p(-x, -y, h));
  quad(o, p(-X, Y, h), p(X, Y, h), p(x, y, h), p(-x, y, h));
  quad(o, p(X, Y, h), p(X, -Y, h), p(x, -y, h), p(x, y, h));
  quad(o, p(X, -Y, h), p(-X, -Y, h), p(-x, -y, h), p(x, -y, h));
  // inner walls and the inside floor
  quad(o, p(-x, -y, f), p(x, -y, f), p(x, -y, h), p(-x, -y, h));
  quad(o, p(x, -y, f), p(x, y, f), p(x, y, h), p(x, -y, h));
  quad(o, p(x, y, f), p(-x, y, f), p(-x, y, h), p(x, y, h));
  quad(o, p(-x, y, f), p(-x, -y, f), p(-x, -y, h), p(-x, y, h));
  quad(o, p(-x, -y, f), p(-x, y, f), p(x, y, f), p(x, -y, f));
  return new Float32Array(o);
}

/** The analytic parts' meshes; a concept case's comes from its GLB (null until the page has read it). */
export function meshOfPart(part: PrintPart): Mesh | null {
  const [l, w, h] = part.size;
  if (part.kind === "cup") return cupMesh(l, w, h, part.wall);
  if (part.kind === "plate") return boxMesh(-l / 2, -w / 2, 0, l / 2, w / 2, h);
  return null;
}

/** A loaded model's triangles (three.js y up), turned to z up, scaled to fit `size` the way the 3D
 *  viewer fits the concept case (one scale, the smallest that fits), centred, standing on z = 0. */
export function fitMesh(
  yUp: Float32Array,
  size: [number, number, number],
): Mesh {
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  const n = yUp.length / 3;
  const out = new Float32Array(yUp.length);
  for (let i = 0; i < n; i++) {
    // (x, y, z) y up → (x, -z, y) z up
    const x = yUp[i * 3];
    const y = -yUp[i * 3 + 2];
    const z = yUp[i * 3 + 1];
    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const k = Math.min(
    size[0] / (maxX - minX || 1),
    size[1] / (maxY - minY || 1),
    size[2] / (maxZ - minZ || 1),
  );
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  for (let i = 0; i < n; i++) {
    out[i * 3] = (out[i * 3] - cx) * k;
    out[i * 3 + 1] = (out[i * 3 + 1] - cy) * k;
    out[i * 3 + 2] = (out[i * 3 + 2] - minZ) * k;
  }
  return out;
}

/** The mesh's real footprint and height once fitted. */
export function meshSize(m: Mesh): [number, number, number] {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    maxZ = 0;
  for (let i = 0; i < m.length; i += 3) {
    minX = Math.min(minX, m[i]);
    maxX = Math.max(maxX, m[i]);
    minY = Math.min(minY, m[i + 1]);
    maxY = Math.max(maxY, m[i + 1]);
    maxZ = Math.max(maxZ, m[i + 2]);
  }
  return [round1(maxX - minX), round1(maxY - minY), round1(maxZ)];
}
