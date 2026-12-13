"use client";

// The Print page's view (owner, 2026-12-10: our own slicer): the printer's plate at true size with the parts on it
// (Plate), or the nozzle's lines layer by layer up to the one picked (Layers) — the lines the print is sent from.
//
// On the plate a part is picked with a click and moved with a drag, as a slicer's plate works; a part past the
// plate's edge or on another part shows in the error colour (the page holds Print until it is moved back), and with
// Overhangs on, the faces that hang out show where support goes. In Layers the lines are coloured by their type, their
// speed or their width; each type (and the travel moves) can be shown or hidden, and the moves of the layer in view
// can be stepped through to see the nozzle's way round it. The camera starts 3/4 from the front and goes Front, Side
// or Top on the view switch; drag turns it, the wheel or the view bar zooms. Colours are the design system's, read
// from the page so the theme reaches them.

import * as React from "react";
import * as THREE from "three";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Printer, Tune } from "@/lib/print/profiles";
import {
  speedFor,
  type Layer,
  type PathKind,
  type Placed,
  type PlateResult,
} from "@/lib/print/slice";

export type PlateMode = "plate" | "layers";
export type ViewPreset = "iso" | "front" | "side" | "top";

/** A camera step from the view bar or the view switch: closer, farther, the whole plate again, or a side. */
export type CameraCommand = "zoom-in" | "zoom-out" | "fit" | ViewPreset;

/** What the lines are coloured by in Layers. */
export type ColourBy = "feature" | "speed" | "width";

/** What can be hidden in Layers: a type of line, or the travel moves between lines. */
export type Shown = PathKind | "travel";

const KIND_VAR: Record<PathKind, string> = {
  outer: "--color-icon-brand",
  inner: "--color-icon-blue",
  top: "--color-icon-error",
  solid: "--color-icon-warning",
  sparse: "--color-icon-success",
  support: "--color-icon-secondary",
  brim: "--color-icon-default",
  skirt: "--color-text-tertiary",
  raft: "--color-icon-disabled",
};

export const KIND_LABEL: Record<PathKind, string> = {
  outer: "Outer wall",
  inner: "Inner wall",
  top: "Top surface",
  solid: "Solid infill",
  sparse: "Sparse infill",
  support: "Support",
  brim: "Brim",
  skirt: "Skirt",
  raft: "Raft",
};

/** The key's swatch for each kind of line, in the same DS colours the view draws them in. */
export const KIND_SWATCH: Record<PathKind, string> = {
  outer: "bg-[var(--color-icon-brand)]",
  inner: "bg-[var(--color-icon-blue)]",
  top: "bg-[var(--color-icon-error)]",
  solid: "bg-[var(--color-icon-warning)]",
  sparse: "bg-[var(--color-icon-success)]",
  support: "bg-[var(--color-icon-secondary)]",
  brim: "bg-[var(--color-icon-default)]",
  skirt: "bg-[var(--color-text-tertiary)]",
  raft: "bg-[var(--color-icon-disabled)]",
};

/** Slow to fast (or thin to wide): the ramp the Speed and Width colours run along. */
const RAMP_VARS = [
  "--color-icon-blue",
  "--color-icon-success",
  "--color-icon-warning",
  "--color-icon-error",
] as const;
export const RAMP_SWATCH = [
  "bg-[var(--color-icon-blue)]",
  "bg-[var(--color-icon-success)]",
  "bg-[var(--color-icon-warning)]",
  "bg-[var(--color-icon-error)]",
] as const;

/** The value a line is coloured by, and the plate's range of it. */
export function rampOf(
  plate: PlateResult,
  colour: ColourBy,
  tune: Tune,
): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  plate.layers.forEach((l, i) =>
    l.paths.forEach((p) => {
      const v = colour === "speed" ? speedFor(p.kind, tune, i === 0) : p.w;
      if (v < min) min = v;
      if (v > max) max = v;
    }),
  );
  return Number.isFinite(min) ? { min, max } : { min: 0, max: 0 };
}

/** The layer's moves in the order the nozzle makes them: each line drawn, and (when asked) each travel between. */
export function movesOf(layer: Layer, hidden: ReadonlySet<Shown>): number {
  let n = 0;
  for (const p of layer.paths) {
    if (hidden.has(p.kind)) continue;
    n += p.segs
      ? Math.floor(p.pts.length / 4)
      : p.pts.length / 2 - 1 + (p.closed ? 1 : 0);
  }
  return n;
}

type Inks = Record<
  | PathKind
  | "plate"
  | "grid"
  | "edge"
  | "part"
  | "picked"
  | "clash"
  | "travel"
  | "nozzle"
  | "borderline"
  | "overhang",
  string
> & {
  ramp: string[];
};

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
      // The parts in a mid grey on either page: on a light page the secondary icon grey shades too dark under the
      // lights, so the lighter one stands in.
      const page = new THREE.Color(k("--color-bg-page"));
      const light = page.r + page.g + page.b > 1.5;
      setInks({
        outer: k(KIND_VAR.outer),
        inner: k(KIND_VAR.inner),
        top: k(KIND_VAR.top),
        solid: k(KIND_VAR.solid),
        sparse: k(KIND_VAR.sparse),
        support: k(KIND_VAR.support),
        brim: k(KIND_VAR.brim),
        skirt: k(KIND_VAR.skirt),
        raft: k(KIND_VAR.raft),
        ramp: RAMP_VARS.map(k),
        travel: k("--color-text-tertiary"),
        nozzle: k("--color-text-primary"),
        borderline: k("--color-icon-warning"),
        overhang: k("--color-icon-error"),
        plate: k("--color-bg-subtle"),
        grid: k("--color-border-default"),
        edge: k("--color-border-strong"),
        part: k(light ? "--color-icon-disabled" : "--color-icon-secondary"),
        picked: k("--color-icon-brand"),
        clash: k("--color-icon-error"),
      });
      probe.remove();
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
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
  React.useEffect(
    () => () => {
      grid.dispose();
      volume.dispose();
    },
    [grid, volume],
  );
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

const FLOOR = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

type Capture = {
  setPointerCapture: (id: number) => void;
  releasePointerCapture: (id: number) => void;
};

/** Each triangle's colour when Overhangs is on: fine in the part's own colour, borderline within 10° of the support
 *  threshold, overhang past it (not the faces resting on the plate). */
function overhangColours(
  mesh: Float32Array,
  angle: number,
  inks: Inks,
  base: string,
): Float32Array {
  // 180 = Overhangs off: every face in the part's own colour.
  const lim = angle >= 180 ? -2 : -Math.cos((angle * Math.PI) / 180);
  const near =
    angle >= 180 ? -2 : -Math.cos((Math.min(90, angle + 10) * Math.PI) / 180);
  const c = {
    base: new THREE.Color(base),
    border: new THREE.Color(inks.borderline),
    over: new THREE.Color(inks.overhang),
  };
  const out = new Float32Array(mesh.length);
  for (let t = 0; t < mesh.length; t += 9) {
    const ux = mesh[t + 3] - mesh[t],
      uy = mesh[t + 4] - mesh[t + 1],
      uz = mesh[t + 5] - mesh[t + 2];
    const vx = mesh[t + 6] - mesh[t],
      vy = mesh[t + 7] - mesh[t + 1],
      vz = mesh[t + 8] - mesh[t + 2];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const z = nz / len;
    const onPlate = Math.min(mesh[t + 2], mesh[t + 5], mesh[t + 8]) < 0.3;
    const col = onPlate
      ? c.base
      : z < lim
        ? c.over
        : z < near
          ? c.border
          : c.base;
    for (let v = 0; v < 3; v++) {
      out[t + v * 3] = col.r;
      out[t + v * 3 + 1] = col.g;
      out[t + v * 3 + 2] = col.b;
    }
  }
  return out;
}

/** One placed part: picked with a click, moved with a drag across the plate (the view doesn't turn meanwhile). */
function PlacedPart({
  placed,
  mesh,
  inks,
  picked,
  overhangs,
  onPick,
  onMove,
}: {
  placed: Placed;
  mesh: Float32Array;
  inks: Inks;
  picked: boolean;
  /** The support threshold (degrees) when Overhangs is on. */
  overhangs: number | null;
  onPick: (key: string) => void;
  onMove: (key: string, x: number, y: number) => void;
}) {
  const color = placed.clash ? inks.clash : picked ? inks.picked : inks.part;
  const geo = React.useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(mesh, 3));
    // Every face carries its colour (one material whatever the view, so turning Overhangs on never swaps it).
    g.setAttribute(
      "color",
      new THREE.BufferAttribute(
        overhangColours(mesh, overhangs ?? 180, inks, color),
        3,
      ),
    );
    g.computeVertexNormals();
    return g;
  }, [mesh, overhangs, inks, color]);
  const edges = React.useMemo(() => new THREE.EdgesGeometry(geo, 30), [geo]);
  React.useEffect(
    () => () => {
      geo.dispose();
      edges.dispose();
    },
    [geo, edges],
  );
  // Read at the moment of the drag (the store's own getter), so nothing the render saw is changed.
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const orbit = (on: boolean) => {
    const c = get().controls as unknown as { enabled: boolean } | null;
    if (c) c.enabled = on;
  };
  const cursor = (c: string) => {
    get().gl.domElement.style.cursor = c;
  };
  const drag = React.useRef<{ from: THREE.Vector3; id: number } | null>(null);
  const [shift, setShift] = React.useState<[number, number]>([0, 0]);

  const down = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    onPick(placed.key);
    const hit = new THREE.Vector3();
    if (!e.ray.intersectPlane(FLOOR, hit)) return;
    drag.current = { from: hit, id: e.pointerId };
    (e.target as unknown as Capture).setPointerCapture(e.pointerId);
    orbit(false);
  };
  const move = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    const hit = new THREE.Vector3();
    if (!d || e.pointerId !== d.id || !e.ray.intersectPlane(FLOOR, hit)) return;
    setShift([hit.x - d.from.x, hit.y - d.from.y]);
    invalidate();
  };
  const up = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    (e.target as unknown as Capture).releasePointerCapture(e.pointerId);
    orbit(true);
    const [dx, dy] = shift;
    setShift([0, 0]);
    // A press that barely moved is a pick, not a move.
    if (Math.hypot(dx, dy) >= 0.5)
      onMove(placed.key, placed.x + dx, placed.y + dy);
  };

  return (
    <mesh
      geometry={geo}
      position={[shift[0], shift[1], 0]}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerOver={(e) => {
        e.stopPropagation();
        cursor("grab");
      }}
      onPointerOut={() => cursor("")}
    >
      <meshStandardMaterial
        vertexColors
        roughness={0.7}
        metalness={0.02}
        side={THREE.DoubleSide}
      />
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={picked || placed.clash ? color : inks.edge} />
      </lineSegments>
    </mesh>
  );
}

export type LineLook = {
  colour: ColourBy;
  hidden: ReadonlySet<Shown>;
  tune: Tune;
};

/** The layers' lines as one geometry; `ends[i]` = vertices up to the end of layer i. In the colour asked, the hidden
 *  types left out. */
function linesOf(
  plate: PlateResult,
  inks: Inks,
  from: number,
  to: number,
  look: LineLook,
): { geo: THREE.BufferGeometry; ends: number[] } {
  const pos: number[] = [];
  const col: number[] = [];
  const ends: number[] = [];
  const c = new THREE.Color();
  const ramp = inks.ramp.map((r) => new THREE.Color(r));
  const range =
    look.colour === "feature" ? null : rampOf(plate, look.colour, look.tune);
  const along = (v: number) => {
    const span =
      range && range.max > range.min
        ? (v - range.min) / (range.max - range.min)
        : 0;
    const x = Math.max(0, Math.min(1, span)) * (ramp.length - 1);
    const i = Math.min(ramp.length - 2, Math.floor(x));
    c.copy(ramp[i]).lerp(ramp[i + 1], x - i);
  };
  for (let i = from; i < to; i++) {
    const layer = plate.layers[i];
    const z = layer.z;
    for (const path of layer.paths) {
      if (look.hidden.has(path.kind)) continue;
      if (look.colour === "feature") c.set(inks[path.kind]);
      else
        along(
          look.colour === "speed"
            ? speedFor(path.kind, look.tune, i === 0)
            : path.w,
        );
      const p = path.pts;
      const push = (ax: number, ay: number, bx: number, by: number) => {
        pos.push(ax, ay, z, bx, by, z);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      };
      if (path.segs) {
        for (let k = 0; k + 3 < p.length; k += 4)
          push(p[k], p[k + 1], p[k + 2], p[k + 3]);
      } else {
        for (let k = 2; k < p.length; k += 2)
          push(p[k - 2], p[k - 1], p[k], p[k + 1]);
        if (path.closed && p.length >= 4)
          push(p[p.length - 2], p[p.length - 1], p[0], p[1]);
      }
    }
    ends.push(pos.length / 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return { geo, ends };
}

/** The travel moves of one layer, up to its `moves`-th line: from where each line ends to where the next starts. */
function travelOf(
  layer: Layer,
  hidden: ReadonlySet<Shown>,
  moves: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  let at: [number, number] | null = null;
  let n = 0;
  const z = layer.z + 0.05;
  const to = (x: number, y: number) => {
    if (at && Math.hypot(x - at[0], y - at[1]) > 0.5)
      pos.push(at[0], at[1], z, x, y, z);
  };
  outer: for (const p of layer.paths) {
    if (hidden.has(p.kind)) continue;
    const pts = p.pts;
    if (p.segs) {
      for (let k = 0; k + 3 < pts.length; k += 4) {
        if (n >= moves) break outer;
        to(pts[k], pts[k + 1]);
        at = [pts[k + 2], pts[k + 3]];
        n++;
      }
    } else {
      to(pts[0], pts[1]);
      n += pts.length / 2 - 1 + (p.closed ? 1 : 0);
      at = p.closed
        ? [pts[0], pts[1]]
        : [pts[pts.length - 2], pts[pts.length - 1]];
      if (n >= moves) break;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

function Toolpaths({
  plate,
  inks,
  layer,
  look,
  moves,
}: {
  plate: PlateResult;
  inks: Inks;
  layer: number;
  look: LineLook;
  moves: number | null;
}) {
  const all = React.useMemo(
    () => linesOf(plate, inks, 0, plate.layers.length, look),
    [plate, inks, look],
  );
  const current = React.useMemo(
    () => linesOf(plate, inks, layer, layer + 1, look).geo,
    [plate, inks, layer, look],
  );
  const total = current.getAttribute("position").count / 2;
  const shown = moves === null ? total : Math.min(total, moves);
  const travel = React.useMemo(
    () =>
      look.hidden.has("travel")
        ? null
        : travelOf(plate.layers[layer], look.hidden, shown),
    [plate, layer, look, shown],
  );
  React.useEffect(() => () => all.geo.dispose(), [all]);
  React.useEffect(() => () => current.dispose(), [current]);
  React.useEffect(() => () => travel?.dispose(), [travel]);
  const below = layer > 0 ? all.ends[layer - 1] : 0;
  // The view draws only when asked (frameloop "demand"): a new layer or move asks for a frame.
  const invalidate = useThree((st) => st.invalidate);
  React.useEffect(() => {
    all.geo.setDrawRange(0, below);
    current.setDrawRange(0, shown * 2);
    invalidate();
  }, [all, below, current, shown, invalidate]);
  // Where the nozzle is when the moves are stepped through.
  const nozzle = React.useMemo(() => {
    if (moves === null || shown <= 0 || shown >= total) return null;
    const p = current.getAttribute("position");
    const i = shown * 2 - 1;
    // The cone's tip on the line: it stands tip down, 3 mm tall.
    return [p.getX(i), p.getY(i), p.getZ(i) + 1.5] as [number, number, number];
  }, [moves, shown, total, current]);
  return (
    <group>
      <lineSegments geometry={all.geo}>
        <lineBasicMaterial vertexColors transparent opacity={0.45} />
      </lineSegments>
      <lineSegments geometry={current}>
        <lineBasicMaterial vertexColors />
      </lineSegments>
      {travel && (
        <lineSegments geometry={travel}>
          <lineBasicMaterial color={inks.travel} transparent opacity={0.8} />
        </lineSegments>
      )}
      {nozzle && (
        <mesh position={nozzle} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[1.2, 3, 16]} />
          <meshStandardMaterial color={inks.nozzle} />
        </mesh>
      )}
    </group>
  );
}

type Home = { position: THREE.Vector3; target: THREE.Vector3; d: number };
type Orbit = THREE.EventDispatcher<{ change: object; start: object }> & {
  target: THREE.Vector3;
  update: () => void;
};

/** The view bar's camera steps and the view switch's sides, and the zoom it reads back: 100 % is the whole plate. */
function CameraRig({
  home,
  command,
  onZoom,
}: {
  home: Home;
  command: { n: number; c: CameraCommand | null };
  onZoom: (pct: number) => void;
}) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as Orbit | null;
  const invalidate = useThree((s) => s.invalidate);
  // A view narrower than it is wide-enough (the 3D print page's middle column) stands back further, so the whole
  // plate is in it at 100 %.
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const far = Math.max(1, 1.15 / aspect);
  const homeAt = React.useMemo(
    () =>
      home.target
        .clone()
        .add(home.position.clone().sub(home.target).multiplyScalar(far)),
    [home, far],
  );
  const base = homeAt.distanceTo(home.target);
  const report = React.useEffectEvent(() => {
    if (!controls) return;
    onZoom(
      Math.round((base / camera.position.distanceTo(controls.target)) * 100),
    );
  });
  React.useEffect(() => {
    if (!controls) return;
    const on = () => report();
    controls.addEventListener("change", on);
    report();
    return () => controls.removeEventListener("change", on);
  }, [controls]);
  const step = React.useEffectEvent((c: CameraCommand) => {
    if (!controls) return;
    const t = home.target;
    const d = home.d * far;
    if (c === "fit" || c === "iso") {
      camera.position.copy(homeAt);
      controls.target.copy(t);
    } else if (c === "front") {
      controls.target.copy(t);
      camera.position.set(t.x, t.y - d, t.z + d * 0.12);
    } else if (c === "side") {
      controls.target.copy(t);
      camera.position.set(t.x + d, t.y, t.z + d * 0.12);
    } else if (c === "top") {
      controls.target.copy(t);
      // A hair off straight down, so "up" on the screen stays the back of the plate.
      camera.position.set(t.x, t.y - d * 0.001, t.z + d);
    } else {
      const k = c === "zoom-in" ? 1 / 1.25 : 1.25;
      const dir = camera.position
        .clone()
        .sub(controls.target)
        .multiplyScalar(k);
      camera.position.copy(controls.target.clone().add(dir));
    }
    controls.update();
    invalidate();
    report();
  });
  // Only a new command moves the camera.
  React.useEffect(() => {
    if (command.c) step(command.c);
  }, [command.n, command.c]);
  // Until the camera is moved by hand or by a command, the whole plate stays in view as the view's width changes.
  const touched = React.useRef(false);
  React.useEffect(() => {
    if (command.c) touched.current = true;
  }, [command.n, command.c]);
  React.useEffect(() => {
    if (!controls) return;
    const on = () => {
      touched.current = true;
    };
    controls.addEventListener("start", on);
    return () => controls.removeEventListener("start", on);
  }, [controls]);
  const refit = React.useEffectEvent(() => {
    if (touched.current || !controls) return;
    camera.position.copy(homeAt);
    controls.target.copy(home.target);
    controls.update();
    invalidate();
    report();
  });
  React.useEffect(() => {
    refit();
  }, [homeAt, controls]);
  return null;
}

export default function PlateCanvas({
  plate,
  printer,
  mode,
  layer,
  picked,
  onPick,
  onMove,
  command,
  onZoom,
  overhangs,
  look,
  moves,
  focus = false,
}: {
  plate: PlateResult | null;
  printer: Printer;
  mode: PlateMode;
  layer: number;
  /** The picked part's key (`<partId>#<copy>`), on the Plate view. */
  picked: string | null;
  onPick: (key: string | null) => void;
  /** A part dropped at a new centre (mm on the plate). */
  onMove: (key: string, x: number, y: number) => void;
  command: { n: number; c: CameraCommand | null };
  onZoom: (pct: number) => void;
  /** The support threshold, degrees, when the plate shows where parts hang over; null when it doesn't. */
  overhangs: number | null;
  /** Layers: the colours and what is hidden. */
  look: LineLook;
  /** Layers: how many of the layer's moves are drawn (null = all of them). */
  moves: number | null;
  /** Frame the parts on the plate, not the whole plate (the Printing window, where the part is what grows). */
  focus?: boolean;
}) {
  const inks = useInks();
  const [X, Y, Z] = printer.plate;
  // The whole plate in view from the front right, a little above: where a slicer's plate view starts. Framed on the
  // plate, not the parts, so moving a part never moves the camera.
  const box = React.useMemo(() => {
    if (!focus || !plate?.placed.length) return null;
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity,
      h = 0;
    for (const p of plate.placed) {
      x0 = Math.min(x0, p.x - p.footprint[0] / 2);
      x1 = Math.max(x1, p.x + p.footprint[0] / 2);
      y0 = Math.min(y0, p.y - p.footprint[1] / 2);
      y1 = Math.max(y1, p.y + p.footprint[1] / 2);
      h = Math.max(h, p.size[2]);
    }
    return { x0, x1, y0, y1, h };
  }, [focus, plate]);
  const home = React.useMemo<Home>(() => {
    if (box) {
      const w = box.x1 - box.x0;
      const dd = box.y1 - box.y0;
      const r = Math.max(24, Math.hypot(w, dd, box.h * 0.8) * 0.62);
      const d = r * 3;
      const target = new THREE.Vector3(
        (box.x0 + box.x1) / 2,
        (box.y0 + box.y1) / 2,
        box.h * 0.3,
      );
      return {
        target,
        d,
        position: new THREE.Vector3(
          target.x + d * 0.42,
          target.y - d * 0.78,
          target.z + d * 0.62,
        ),
      };
    }
    const r = Math.hypot(X, Y, Z * 0.6) * 0.62;
    const d = r * 2.6;
    const target = new THREE.Vector3(X / 2, Y / 2, Z * 0.12);
    return {
      target,
      d,
      position: new THREE.Vector3(
        target.x + d * 0.42,
        target.y - d * 0.78,
        target.z + d * 0.62,
      ),
    };
  }, [X, Y, Z, box]);
  if (!inks) return null;
  return (
    <Canvas
      key={`${X}x${Y}x${Z}`}
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true }}
      camera={{
        fov: 35,
        up: [0, 0, 1],
        position: home.position.toArray(),
        near: 1,
        far: 8000,
      }}
      onPointerMissed={() => onPick(null)}
      style={{ width: "100%", height: "100%" }}
    >
      <ambientLight intensity={0.85} />
      <directionalLight position={[X, -Y, Z * 2]} intensity={1.1} />
      <directionalLight position={[-X, Y * 2, Z]} intensity={0.4} />
      <PlateBed printer={printer} inks={inks} />
      {plate &&
        mode === "plate" &&
        plate.placed.map((p, i) => (
          <PlacedPart
            key={p.key}
            placed={p}
            mesh={plate.meshes[i].mesh}
            inks={inks}
            picked={picked === p.key}
            overhangs={overhangs}
            onPick={onPick}
            onMove={onMove}
          />
        ))}
      {plate && mode === "layers" && plate.layers.length > 0 && (
        <Toolpaths
          plate={plate}
          inks={inks}
          layer={Math.min(layer, plate.layers.length - 1)}
          look={look}
          moves={moves}
        />
      )}
      <OrbitControls
        makeDefault
        target={home.target}
        enableDamping={false}
        maxDistance={Math.max(X, Y) * 12}
        minDistance={20}
      />
      <CameraRig home={home} command={command} onZoom={onZoom} />
    </Canvas>
  );
}
