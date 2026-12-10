"use client";

// The Print page's view (owner, 2026-12-10: our own slicer): the printer's plate at true size with the parts
// laid on it (Plate), or the nozzle's lines layer by layer up to the one picked (Layers) — the lines the
// print file is written from. Turn it with a drag, zoom with the wheel. Colours are the design system's,
// read from the page so the theme reaches them.

import * as React from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Printer } from "@/lib/print/profiles";
import type { PathKind, PlateResult } from "@/lib/print/slice";

export type PlateMode = "plate" | "layers";

const KIND_VAR: Record<PathKind, string> = {
  outer: "--color-icon-brand",
  inner: "--color-icon-blue",
  solid: "--color-icon-warning",
  sparse: "--color-icon-success",
  support: "--color-text-tertiary",
  brim: "--color-text-secondary",
};

export const KIND_LABEL: Record<PathKind, string> = {
  outer: "Outer wall",
  inner: "Inner wall",
  solid: "Solid floor and top",
  sparse: "Infill",
  support: "Support",
  brim: "Brim",
};

type Inks = Record<PathKind | "plate" | "grid" | "edge" | "part", string>;

/** A CSS colour (a DS variable) as the browser resolves it, for three.js. */
function resolve(probe: HTMLElement, cssVar: string): string {
  probe.style.color = `var(${cssVar})`;
  return getComputedStyle(probe).color || "#888";
}

export function useInks(): Inks | null {
  const [inks, setInks] = React.useState<Inks | null>(null);
  React.useEffect(() => {
    const read = () => {
      const probe = document.createElement("span");
      probe.style.display = "none";
      document.body.appendChild(probe);
      const k = (v: string) => resolve(probe, v);
      setInks({
        outer: k(KIND_VAR.outer),
        inner: k(KIND_VAR.inner),
        solid: k(KIND_VAR.solid),
        sparse: k(KIND_VAR.sparse),
        support: k(KIND_VAR.support),
        brim: k(KIND_VAR.brim),
        plate: k("--color-bg-subtle"),
        grid: k("--color-border-default"),
        edge: k("--color-border-strong"),
        part: k("--color-icon-brand"),
      });
      probe.remove();
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    return () => mo.disconnect();
  }, []);
  return inks;
}

function PlateBed({ printer, inks }: { printer: Printer; inks: Inks }) {
  const [X, Y, Z] = printer.plate;
  const grid = React.useMemo(() => {
    const pts: number[] = [];
    for (let x = 0; x <= X; x += 10) pts.push(x, 0, 0.01, x, Y, 0.01);
    for (let y = 0; y <= Y; y += 10) pts.push(0, y, 0.01, X, y, 0.01);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [X, Y]);
  const volume = React.useMemo(() => {
    const box = new THREE.BoxGeometry(X, Y, Z);
    box.translate(X / 2, Y / 2, Z / 2);
    const e = new THREE.EdgesGeometry(box);
    box.dispose();
    return e;
  }, [X, Y, Z]);
  React.useEffect(() => () => {
    grid.dispose();
    volume.dispose();
  }, [grid, volume]);
  return (
    <group>
      <mesh position={[X / 2, Y / 2, -0.6]}>
        <boxGeometry args={[X, Y, 1.2]} />
        <meshStandardMaterial color={inks.plate} />
      </mesh>
      <lineSegments geometry={grid}>
        <lineBasicMaterial color={inks.grid} />
      </lineSegments>
      <lineSegments geometry={volume}>
        <lineBasicMaterial color={inks.edge} transparent opacity={0.5} />
      </lineSegments>
    </group>
  );
}

function Parts({ plate, inks }: { plate: PlateResult; inks: Inks }) {
  const geos = React.useMemo(
    () =>
      plate.meshes.map((m) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(m.mesh, 3));
        g.computeVertexNormals();
        return g;
      }),
    [plate],
  );
  const edges = React.useMemo(() => geos.map((g) => new THREE.EdgesGeometry(g, 30)), [geos]);
  React.useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  React.useEffect(() => () => edges.forEach((g) => g.dispose()), [edges]);
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={inks.part} roughness={0.6} metalness={0.05} side={THREE.DoubleSide} />
          <lineSegments geometry={edges[i]}>
            <lineBasicMaterial color={inks.edge} />
          </lineSegments>
        </mesh>
      ))}
    </group>
  );
}

/** Every layer's lines as one geometry; `ends[i]` = vertices up to the end of layer i. */
function linesOf(plate: PlateResult, inks: Inks, from: number, to: number): { geo: THREE.BufferGeometry; ends: number[] } {
  const pos: number[] = [];
  const col: number[] = [];
  const ends: number[] = [];
  const c = new THREE.Color();
  for (let i = from; i < to; i++) {
    const layer = plate.layers[i];
    const z = layer.z;
    for (const path of layer.paths) {
      c.set(inks[path.kind]);
      const p = path.pts;
      const push = (ax: number, ay: number, bx: number, by: number) => {
        pos.push(ax, ay, z, bx, by, z);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      };
      if (path.segs) {
        for (let k = 0; k + 3 < p.length; k += 4) push(p[k], p[k + 1], p[k + 2], p[k + 3]);
      } else {
        for (let k = 2; k < p.length; k += 2) push(p[k - 2], p[k - 1], p[k], p[k + 1]);
        if (path.closed && p.length >= 4) push(p[p.length - 2], p[p.length - 1], p[0], p[1]);
      }
    }
    ends.push(pos.length / 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return { geo, ends };
}

function Toolpaths({ plate, inks, layer }: { plate: PlateResult; inks: Inks; layer: number }) {
  const all = React.useMemo(() => linesOf(plate, inks, 0, plate.layers.length), [plate, inks]);
  const current = React.useMemo(() => linesOf(plate, inks, layer, layer + 1).geo, [plate, inks, layer]);
  React.useEffect(() => () => all.geo.dispose(), [all]);
  React.useEffect(() => () => current.dispose(), [current]);
  const below = layer > 0 ? all.ends[layer - 1] : 0;
  // The view draws only when asked (frameloop "demand"): a new layer asks for a frame.
  const invalidate = useThree((st) => st.invalidate);
  React.useEffect(() => {
    all.geo.setDrawRange(0, below);
    invalidate();
  }, [all, below, invalidate]);
  return (
    <group>
      <lineSegments geometry={all.geo}>
        <lineBasicMaterial vertexColors transparent opacity={0.45} />
      </lineSegments>
      <lineSegments geometry={current}>
        <lineBasicMaterial vertexColors />
      </lineSegments>
    </group>
  );
}

export default function PlateCanvas({
  plate,
  printer,
  mode,
  layer,
}: {
  plate: PlateResult | null;
  printer: Printer;
  mode: PlateMode;
  layer: number;
}) {
  const inks = useInks();
  const [X, Y, Z] = printer.plate;
  const span = Math.max(X, Y);
  // Framed on the parts with the plate round them: the group's centre, far enough to see the whole plate edge.
  const frame = React.useMemo(() => {
    if (!plate?.placed.length) return { c: [X / 2, Y / 2, 0] as [number, number, number], r: span * 0.6 };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = 0;
    for (const p of plate.placed) {
      const [l, w, h] = p.rot === 90 ? [p.size[1], p.size[0], p.size[2]] : p.size;
      x0 = Math.min(x0, p.x - l / 2);
      x1 = Math.max(x1, p.x + l / 2);
      y0 = Math.min(y0, p.y - w / 2);
      y1 = Math.max(y1, p.y + w / 2);
      z1 = Math.max(z1, h);
    }
    const r = Math.max(70, Math.hypot(x1 - x0, y1 - y0, z1) * 0.75);
    return { c: [(x0 + x1) / 2, (y0 + y1) / 2, z1 * 0.3] as [number, number, number], r };
  }, [plate, X, Y, span]);
  if (!inks) return null;
  const [cx, cy, cz] = frame.c;
  const d = frame.r * 2.8;
  return (
    <Canvas
      key={`${X}x${Y}:${frame.c.join(",")}:${Math.round(frame.r)}`}
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true }}
      camera={{ fov: 35, up: [0, 0, 1], position: [cx + d * 0.42, cy - d * 0.78, cz + d * 0.62], near: 1, far: 8000 }}
      style={{ width: "100%", height: "100%" }}
    >
      <ambientLight intensity={0.8} />
      <directionalLight position={[X, -Y, Z * 2]} intensity={1.1} />
      <directionalLight position={[-X, Y * 2, Z]} intensity={0.4} />
      <PlateBed printer={printer} inks={inks} />
      {plate && mode === "plate" && <Parts plate={plate} inks={inks} />}
      {plate && mode === "layers" && plate.layers.length > 0 && (
        <Toolpaths plate={plate} inks={inks} layer={Math.min(layer, plate.layers.length - 1)} />
      )}
      <OrbitControls makeDefault target={frame.c} enableDamping={false} maxDistance={span * 4} minDistance={20} />
    </Canvas>
  );
}
