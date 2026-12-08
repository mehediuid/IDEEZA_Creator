"use client";

// Shared three.js meshes for the PCB board + its components. Rendered by BOTH
// the PCB module's 3D tab (read-only orbit viewer) and the Product Preview
// (selectable instances), so the board looks identical in the two places.

import * as React from "react";
import { Line, Outlines } from "@react-three/drei";
import * as THREE from "three";
import type { Pcb3DBoard, Pcb3DComponent } from "@/lib/pcb/pcb-3d";
import type {
  Pcb3DScene,
  Pcb3DTrack,
  Pcb3DVia,
  Pcb3DPad,
  Pcb3DBody,
  Pcb3DRegion,
  Pcb3DSilk,
} from "@/lib/pcb/pcb-scene";
import { PAD_GOLD, VIA_HOLE } from "@/lib/pcb/pcb-scene";
import { boardSlabGeometry } from "@/lib/pcb/board-slab";

const PCB_TRACE = "#22d3a6";
const COMPONENT_COLOR = "#1f2937";
const HIGHLIGHT = "#a78bfa";

export function PcbBoardMesh({
  board,
  selected = false,
  onSelect,
  onContextMenu,
}: {
  board: Pcb3DBoard;
  selected?: boolean;
  onSelect?: () => void;
  onContextMenu?: (x: number, y: number) => void;
}) {
  // Board is a flat box: width × thickness × depth, centered at origin with
  // top surface at y = thickness/2. Slight bevel via Outlines if selected.
  return (
    <mesh
      castShadow
      receiveShadow
      position={[0, board.thickness / 2, 0]}
      userData={{ previewId: "pcb-board" }}
      onClick={
        onSelect
          ? (e) => {
              e.stopPropagation();
              onSelect();
            }
          : undefined
      }
      onContextMenu={
        onContextMenu
          ? (e) => {
              e.stopPropagation();
              e.nativeEvent.preventDefault();
              onContextMenu(e.nativeEvent.clientX, e.nativeEvent.clientY);
            }
          : undefined
      }
    >
      <boxGeometry args={[board.width, board.thickness, board.depth]} />
      <meshStandardMaterial
        color={board.color}
        roughness={0.55}
        metalness={0.15}
      />
      {selected && <Outlines thickness={3} color={HIGHLIGHT} />}
      {/* Faux silkscreen accent strip */}
      <mesh position={[0, board.thickness / 2 + 0.001, 0]}>
        <ringGeometry
          args={[
            Math.min(board.width, board.depth) * 0.35,
            Math.min(board.width, board.depth) * 0.36,
            64,
          ]}
        />
        <meshBasicMaterial color={PCB_TRACE} side={THREE.DoubleSide} />
      </mesh>
    </mesh>
  );
}

export function PcbComponentMesh({
  component,
  board,
  selected = false,
  onSelect,
  onContextMenu,
}: {
  component: Pcb3DComponent;
  board: Pcb3DBoard;
  selected?: boolean;
  onSelect?: () => void;
  onContextMenu?: (x: number, y: number) => void;
}) {
  const h = component.height ?? 0.18;
  // Component's local origin (PCB coords) → world: center the board on origin
  // and offset by component position, place ON TOP of board.
  const x = component.x - board.width / 2;
  const z = component.y - board.depth / 2;
  const y = board.thickness + h / 2;
  const w = component.w ?? 0.4;
  const d = component.d ?? 0.4;

  // Pick a geometry that suits the component kind. Most "components" are
  // boxes; capacitors / cylinders use cylinderGeometry.
  const geom = component.kind === "capacitor" ? "cylinder" : "box";

  return (
    <mesh
      castShadow
      receiveShadow
      position={[x, y, z]}
      userData={{ previewId: component.id }}
      onClick={
        onSelect
          ? (e) => {
              e.stopPropagation();
              onSelect();
            }
          : undefined
      }
      onContextMenu={
        onContextMenu
          ? (e) => {
              e.stopPropagation();
              e.nativeEvent.preventDefault();
              onContextMenu(e.nativeEvent.clientX, e.nativeEvent.clientY);
            }
          : undefined
      }
    >
      {geom === "cylinder" ? (
        <cylinderGeometry args={[Math.min(w, d) / 2, Math.min(w, d) / 2, h, 24]} />
      ) : (
        <boxGeometry args={[w, h, d]} />
      )}
      <meshStandardMaterial
        color={selected ? HIGHLIGHT : component.color ?? COMPONENT_COLOR}
        roughness={0.45}
        metalness={0.35}
      />
      {selected && <Outlines thickness={3} color={HIGHLIGHT} />}
    </mesh>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// REAL PCB-2D SCENE MESHES — used by the PCB module's 3D tab (PcbSceneView) to
// render the actual placed objects (board slab + copper tracks + vias + pads +
// component bodies + copper regions) mapped 1:1 from the 2D layout.
// ─────────────────────────────────────────────────────────────────────────────

// The routed substrate showing at the board's edge — glass-epoxy, not mask.
const BOARD_EDGE = "#c8b183";
const EPS = 0.012; // copper offset above/below the board surface

// Board substrate — a plain slab (no faux silkscreen ring), top surface at
// y = thickness, centred on the origin. Finish (roughness/metalness) comes from
// the Board Material selection.
export function PcbSlabMesh({ board }: { board: Pcb3DScene["board"] }) {
  // With an outline, cutouts or mounting holes the slab stops being a box: the
  // outline becomes a shape with real holes, extruded through the thickness —
  // so a hole is one you can see through, not a decal on the surface. Nothing
  // to cut → keep the cheap box. The GLB and STL/OBJ exports cut the same slab.
  const { width, depth, thickness, outline, cutouts, holes } = board;
  const holed = React.useMemo(
    () => boardSlabGeometry({ width, depth, thickness, outline, cutouts, holes }),
    [width, depth, thickness, outline, cutouts, holes],
  );

  React.useEffect(() => () => holed?.dispose(), [holed]);

  // Rx(90°) lays the shape plane onto XZ (shape-y → world +z) and the
  // extrusion then runs down from y = thickness to the board's underside.
  if (holed) {
    return (
      <mesh receiveShadow geometry={holed} rotation={[Math.PI / 2, 0, 0]} position={[0, board.thickness, 0]}>
        <meshStandardMaterial color={board.color} roughness={board.roughness} metalness={board.metalness} side={THREE.DoubleSide} />
      </mesh>
    );
  }
  // UIUX-2 — the slab isn't one flat colour: the faces carry the solder mask,
  // the four edges show the routed substrate underneath. A box's faces are
  // ordered +X, -X, +Y, -Y, +Z, -Z, so the two Y faces take the mask and the
  // rest take the edge — which is what a routed board edge actually looks like.
  return (
    <mesh receiveShadow position={[0, board.thickness / 2, 0]}>
      <boxGeometry args={[board.width, board.thickness, board.depth]} />
      <meshStandardMaterial attach="material-0" color={BOARD_EDGE} roughness={0.85} metalness={0} />
      <meshStandardMaterial attach="material-1" color={BOARD_EDGE} roughness={0.85} metalness={0} />
      <meshStandardMaterial attach="material-2" color={board.color} roughness={board.roughness} metalness={board.metalness} />
      <meshStandardMaterial attach="material-3" color={board.color} roughness={board.roughness} metalness={board.metalness} />
      <meshStandardMaterial attach="material-4" color={BOARD_EDGE} roughness={0.85} metalness={0} />
      <meshStandardMaterial attach="material-5" color={BOARD_EDGE} roughness={0.85} metalness={0} />
    </mesh>
  );
}

// Silkscreen outline — a thin white plate a touch larger than the part, so a
// printed border shows around it. Standard silkscreen = matte; UV = glossier.
export function PcbSilkMesh({
  s,
  thickness,
  color,
  glossy,
  lift = 0,
}: {
  s: Pcb3DSilk;
  thickness: number;
  color: string;
  glossy: boolean;
  lift?: number;
}) {
  // UIUX-2 — silkscreen is printed *marking*, not just an outline: the part's
  // designator is drawn to a canvas and laid on the board beside its outline,
  // so the board reads the way a printed one does. Rendered at the silk's own
  // finish colour, so Standard vs UV still changes it.
  const tex = React.useMemo(() => {
    if (!s.label) return null;
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 128;
    const ctx = cv.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = color;
    ctx.font = "bold 84px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(s.label, cv.width / 2, cv.height / 2);
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 4;
    return t;
  }, [s.label, color]);
  React.useEffect(() => () => tex?.dispose(), [tex]);

  // A printed designator is about as wide as the part it names — small enough
  // not to crowd the board, big enough to read when you zoom to it.
  const labelW = Math.max(s.w * 1.6, 0.4);
  return (
    <group position={[s.x, thickness + 0.004 + lift, s.z]} rotation={[0, -s.rot, 0]}>
      <mesh receiveShadow>
        <boxGeometry args={[s.w, 0.008, s.d]} />
        <meshStandardMaterial color={color} roughness={glossy ? 0.35 : 0.92} metalness={0} />
      </mesh>
      {tex && (
        <mesh position={[0, 0.006, -(s.d / 2 + labelW * 0.17)]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[labelW, labelW / 2]} />
          <meshBasicMaterial map={tex} transparent depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

// Copper track — a thin ribbon laid along its segment on the top/bottom surface.
export function PcbTrackMesh({ t, thickness, lift = 0 }: { t: Pcb3DTrack; thickness: number; lift?: number }) {
  const dx = t.x2 - t.x1;
  const dz = t.z2 - t.z1;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return null;
  const angle = Math.atan2(dz, dx);
  const y = (t.top ? thickness + EPS : -EPS) + lift;
  return (
    <mesh
      position={[(t.x1 + t.x2) / 2, y, (t.z1 + t.z2) / 2]}
      rotation={[0, -angle, 0]}
      castShadow
    >
      <boxGeometry args={[len, 0.022, t.width]} />
      <meshStandardMaterial color={t.color} roughness={0.34} metalness={0.85} />
    </mesh>
  );
}

// Via — a plated barrel through the board with a dark plated hole. Barrel
// plating colour follows the Pad Plating Color selection.
export function PcbViaMesh({ v, thickness, color = PAD_GOLD }: { v: Pcb3DVia; thickness: number; color?: string }) {
  return (
    <group position={[v.x, thickness / 2, v.z]}>
      <mesh castShadow>
        <cylinderGeometry args={[v.outer / 2, v.outer / 2, thickness + 0.06, 20]} />
        <meshStandardMaterial color={color} roughness={0.3} metalness={0.9} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[v.hole / 2, v.hole / 2, thickness + 0.12, 20]} />
        <meshStandardMaterial color={VIA_HOLE} roughness={0.7} metalness={0.2} />
      </mesh>
    </group>
  );
}

// Copper pad — a flat plated rectangle flush on the top surface. Plating
// colour follows the Pad Plating Color selection.
export function PcbPadMesh({ p, thickness, color = PAD_GOLD, lift = 0 }: { p: Pcb3DPad; thickness: number; color?: string; lift?: number }) {
  // A through-hole pin's pad: a plated ring around its drill, the hole dark.
  if (p.round || p.hole) {
    const r = Math.min(p.w, p.d) / 2;
    const y = thickness + EPS - 0.003 + lift;
    return (
      <group position={[p.x, y, p.z]} rotation={[0, -p.rot, 0]}>
        {p.round ? (
          <mesh castShadow>
            <cylinderGeometry args={[r, r, 0.02, 20]} />
            <meshStandardMaterial color={color} roughness={0.3} metalness={0.9} />
          </mesh>
        ) : (
          <mesh castShadow>
            <boxGeometry args={[p.w, 0.02, p.d]} />
            <meshStandardMaterial color={color} roughness={0.3} metalness={0.9} />
          </mesh>
        )}
        {p.hole ? (
          <mesh position={[0, 0.002, 0]}>
            <cylinderGeometry args={[p.hole / 2, p.hole / 2, 0.022, 16]} />
            <meshStandardMaterial color={VIA_HOLE} roughness={0.7} metalness={0.2} />
          </mesh>
        ) : null}
      </group>
    );
  }
  return (
    <mesh position={[p.x, thickness + EPS - 0.003 + lift, p.z]} rotation={[0, -p.rot, 0]} castShadow>
      <boxGeometry args={[p.w, 0.02, p.d]} />
      <meshStandardMaterial color={color} roughness={0.3} metalness={0.9} />
    </mesh>
  );
}

// Component body — the physical part sitting on top of the board.
// UIUX-2 — a part is drawn as the thing it is, not one black box for every
// footprint on the board: a chip has metallised end caps, a diode is a barrel
// with its cathode band, an IC carries its pin-1 dot, a can stands up with its
// crimp, a connector shows its housing wall. All built from the land pattern's
// own dimensions, so nothing needs a 3D asset library to look right.
const TERMINAL = "#c9ccd1"; // tinned end cap / lead
const BAND = "#e8eaed";     // cathode band, pin-1 mark

export function PcbBodyMesh({ b, thickness, lift = 0 }: { b: Pcb3DBody; thickness: number; lift?: number }) {
  const y = thickness + EPS + lift;
  const shape = b.shape ?? "box";

  if (shape === "chip") {
    // Chip resistor / MLCC: dark body with a tinned cap at each end.
    const cap = b.w * 0.18;
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w - cap * 2, b.h, b.d]} />
          <meshStandardMaterial color={b.color} roughness={0.55} metalness={0.15} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (b.w - cap) / 2, b.h / 2, 0]} castShadow>
            <boxGeometry args={[cap, b.h * 1.02, b.d * 1.02]} />
            <meshStandardMaterial color={TERMINAL} roughness={0.3} metalness={0.75} />
          </mesh>
        ))}
      </group>
    );
  }

  if (shape === "diode") {
    // A barrel lying along the part, its cathode band at one end, leads out.
    const r = Math.min(b.d, b.h * 2.2) / 2;
    const len = b.w * 0.66;
    return (
      <group position={[b.x, y + r, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r, len, 16]} />
          <meshStandardMaterial color={b.color} roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh position={[-len * 0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[r * 1.04, r * 1.04, len * 0.16, 16]} />
          <meshStandardMaterial color={BAND} roughness={0.5} metalness={0.1} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (len / 2 + b.w * 0.09), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[r * 0.22, r * 0.22, b.w * 0.18, 8]} />
            <meshStandardMaterial color={TERMINAL} roughness={0.3} metalness={0.8} />
          </mesh>
        ))}
      </group>
    );
  }

  if (shape === "ic") {
    // A taller moulded body with a chamfered top and a pin-1 dot.
    const r = Math.min(b.w, b.d) * 0.09;
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={b.color} roughness={0.62} metalness={0.08} />
        </mesh>
        <mesh position={[-b.w / 2 + r * 2, b.h + 0.002, -b.d / 2 + r * 2]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[r, 14]} />
          <meshStandardMaterial color={BAND} roughness={0.6} metalness={0} />
        </mesh>
      </group>
    );
  }

  if (shape === "can") {
    // An upright can — electrolytic / choke — with a crimped top rim.
    const r = Math.min(b.w, b.d) / 2;
    const h = Math.max(b.h, r * 1.6);
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r, h, 20]} />
          <meshStandardMaterial color={b.color} roughness={0.45} metalness={0.35} />
        </mesh>
        <mesh position={[0, h * 0.94, 0]} castShadow>
          <cylinderGeometry args={[r * 1.05, r * 1.05, h * 0.09, 20]} />
          <meshStandardMaterial color={TERMINAL} roughness={0.35} metalness={0.6} />
        </mesh>
      </group>
    );
  }

  // ── real packages (build-land.ts), each as the part looks ──
  if (shape === "usb") {
    // A USB-C receptacle: a rounded steel shell, its mouth (the left end, on the board's edge) dark inside.
    const r = Math.min(b.h, b.d) * 0.48;
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d - r * 0.4]} />
          <meshStandardMaterial color={b.color} roughness={0.28} metalness={0.92} />
        </mesh>
        <mesh position={[-b.w / 2 - 0.001, b.h / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[b.d * 0.78, b.h * 0.5]} />
          <meshStandardMaterial color={VIA_HOLE} roughness={0.8} metalness={0.1} />
        </mesh>
      </group>
    );
  }

  if (shape === "module") {
    // A radio module: its own small board, a steel shield over the chip, the antenna end bare with its trace.
    const base = Math.min(b.h * 0.25, 0.04);
    const ant = Math.min(b.antenna ?? 0, b.d * 0.4);
    const shieldD = b.d - ant - b.d * 0.06;
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, base / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w, base, b.d]} />
          <meshStandardMaterial color="#1d2a3a" roughness={0.6} metalness={0.1} />
        </mesh>
        <mesh position={[0, base + (b.h - base) / 2, (b.d - shieldD) / 2 - b.d * 0.03]} castShadow receiveShadow>
          <boxGeometry args={[b.w * 0.9, b.h - base, shieldD]} />
          <meshStandardMaterial color={b.color} roughness={0.32} metalness={0.88} />
        </mesh>
        {ant > 0 && (
          <mesh position={[0, base + 0.001, -b.d / 2 + ant / 2]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[b.w * 0.7, ant * 0.45]} />
            <meshStandardMaterial color={TERMINAL} roughness={0.35} metalness={0.7} />
          </mesh>
        )}
      </group>
    );
  }

  if (shape === "led") {
    // A 5050 / 0805 LED: white lead frame, a clear round lens on top.
    const lens = Math.min(b.w, b.d) * 0.36;
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={b.color} roughness={0.5} metalness={0.05} />
        </mesh>
        <mesh position={[0, b.h + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[lens, 24]} />
          <meshStandardMaterial color="#fff6d6" roughness={0.15} metalness={0} transparent opacity={0.85} />
        </mesh>
      </group>
    );
  }

  if (shape === "header" || shape === "jst") {
    // A wire-to-board connector: its housing, open on top, a pin standing in it for every pad.
    const jst = shape === "jst";
    const pinH = b.h * (jst ? 0.8 : 1.35);
    const pin = Math.max(0.01, Math.min(b.w, b.d) * 0.08);
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, (jst ? b.h : b.h * 0.3) / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w, jst ? b.h : b.h * 0.3, b.d]} />
          <meshStandardMaterial color={b.color} roughness={0.75} metalness={0.02} />
        </mesh>
        {jst && (
          <mesh position={[b.w * 0.08, b.h + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[b.w * 0.6, b.d * 0.86]} />
            <meshStandardMaterial color="#5a5448" roughness={0.9} metalness={0} />
          </mesh>
        )}
        {(b.pins ?? []).map(([px, pz], i) => (
          <mesh key={i} position={[px, pinH / 2, pz]} castShadow>
            <boxGeometry args={[pin, pinH, pin]} />
            <meshStandardMaterial color="#d8b25a" roughness={0.3} metalness={0.9} />
          </mesh>
        ))}
      </group>
    );
  }

  if (shape === "crystal" || shape === "buzzer" || shape === "button" || shape === "coin") {
    // A crystal's steel can, a buzzer's round black body with its sound hole, a switch with its round button, a coin
    // cell in its steel holder.
    const round = shape === "buzzer" || shape === "coin";
    const metal = shape === "crystal" || shape === "coin";
    const r = Math.min(b.w, b.d) / 2;
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, (shape === "button" ? b.h * 0.45 : b.h) / 2, 0]} castShadow receiveShadow>
          {round ? <cylinderGeometry args={[r, r, b.h, 28]} /> : <boxGeometry args={[b.w, shape === "button" ? b.h * 0.45 : b.h, b.d]} />}
          <meshStandardMaterial color={b.color} roughness={metal ? 0.3 : 0.6} metalness={metal ? 0.85 : 0.05} />
        </mesh>
        {shape === "buzzer" && (
          <mesh position={[0, b.h + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[r * 0.14, 16]} />
            <meshStandardMaterial color={VIA_HOLE} roughness={0.9} metalness={0} />
          </mesh>
        )}
        {shape === "button" && (
          <mesh position={[0, b.h * 0.45 + (b.h * 0.55) / 2, 0]} castShadow>
            <cylinderGeometry args={[r * 0.55, r * 0.55, b.h * 0.55, 20]} />
            <meshStandardMaterial color="#111317" roughness={0.6} metalness={0.05} />
          </mesh>
        )}
      </group>
    );
  }

  if (shape === "connector") {
    // A housing: base plus a raised wall along one side, so it reads as
    // something you plug into rather than a block.
    const wall = b.d * 0.22;
    const h = Math.max(b.h, 0.5);
    return (
      <group position={[b.x, y, b.z]} rotation={[0, -b.rot, 0]}>
        <mesh position={[0, h * 0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[b.w, h * 0.6, b.d]} />
          <meshStandardMaterial color={b.color} roughness={0.7} metalness={0.05} />
        </mesh>
        <mesh position={[0, h * 0.8, -b.d / 2 + wall / 2]} castShadow>
          <boxGeometry args={[b.w, h * 0.8, wall]} />
          <meshStandardMaterial color={b.color} roughness={0.7} metalness={0.05} />
        </mesh>
      </group>
    );
  }

  return (
    <mesh
      position={[b.x, thickness + b.h / 2 + EPS + lift, b.z]}
      rotation={[0, -b.rot, 0]}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[b.w, b.h, b.d]} />
      <meshStandardMaterial color={b.color} roughness={0.5} metalness={0.25} />
    </mesh>
  );
}

// Copper region / pour — a filled polygon on the top/bottom surface.
export function PcbRegionMesh({ r, thickness, lift = 0 }: { r: Pcb3DRegion; thickness: number; lift?: number }) {
  const geom = React.useMemo(() => {
    const shape = new THREE.Shape();
    r.pts.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, z) : shape.lineTo(x, z)));
    shape.closePath();
    const g = new THREE.ShapeGeometry(shape);
    // ShapeGeometry lives in XY; rotate into the XZ ground plane.
    g.rotateX(Math.PI / 2);
    return g;
  }, [r.pts]);
  const y = (r.top ? thickness + EPS - 0.004 : -EPS + 0.004) + lift;
  return (
    <mesh geometry={geom} position={[0, y, 0]} receiveShadow>
      <meshStandardMaterial
        color={r.color}
        roughness={0.4}
        metalness={0.8}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// Whole scene group — convenience wrapper the 3D tab renders. `explode` lifts
// the layer stack apart vertically (top copper up, bottom copper down, bodies
// highest). The group is offset by the board's PCB-Height-from-Bottom, and
// `expose` (Layer Expose) raises the exposed copper proud of the mask.
/** Picking a part's body in the 3D view (the AI workspace's PCB, owner 2026-12-08: "PCB 2D and 3D get the same
 *  controls"): what is picked — the same ids the 2D drawing picks — drawn in a box in the selection colour, and a click on
 *  a body (not a drag) picks it. */
export type PcbScenePick = {
  selected: readonly string[];
  color: string;
  /** A design-check finding picked on the board: the place it is about (canvas px), framed as the flat drawing frames
   *  it. Its copper is among `selected`. */
  frame?: { minX: number; minY: number; maxX: number; maxY: number } | null;
  onPick: (id: string) => void;
  onHover?: (id: string | null) => void;
};

/** How far a press may move and still be a click, not an orbit (px). */
const CLICK_SLOP_PX = 4;

/** A picked body's box: a faint fill and its edges in the selection colour, seen through the parts in front of it. */
function PickBox({ b, y, color }: { b: Pcb3DBody; y: number; color: string }) {
  const pad = Math.max(0.03, 0.06 * Math.max(b.w, b.d));
  const edges = React.useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(b.w + pad, b.h + pad, b.d + pad)),
    [b.w, b.h, b.d, pad],
  );
  React.useEffect(() => () => edges.dispose(), [edges]);
  return (
    <group position={[b.x, y + b.h / 2, b.z]} rotation={[0, -b.rot, 0]} renderOrder={10}>
      <mesh renderOrder={10}>
        <boxGeometry args={[b.w + pad, b.h + pad, b.d + pad]} />
        <meshBasicMaterial color={color} transparent opacity={0.16} depthWrite={false} depthTest={false} />
      </mesh>
      <lineSegments geometry={edges} renderOrder={11}>
        <lineBasicMaterial color={color} transparent depthTest={false} />
      </lineSegments>
    </group>
  );
}

/** Picked copper (a design-check finding's net): drawn over the board in the selection colour, as the flat drawing draws
 *  it, seen through the parts in front of it. */
function PickCopper({ scene, selected, y, color }: { scene: Pcb3DScene; selected: readonly string[]; y: number; color: string }) {
  const on = (id: string) => selected.includes(id);
  const mat = <meshBasicMaterial color={color} transparent opacity={0.9} depthTest={false} depthWrite={false} />;
  return (
    <group renderOrder={10}>
      {scene.tracks.filter((t) => on(t.id)).map((t) => {
        const dx = t.x2 - t.x1;
        const dz = t.z2 - t.z1;
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) return null;
        return (
          <mesh key={t.id} position={[(t.x1 + t.x2) / 2, y, (t.z1 + t.z2) / 2]} rotation={[0, -Math.atan2(dz, dx), 0]} renderOrder={10}>
            {/* As long as the track and half its width past each end, so the joins close as the flat drawing's do. */}
            <boxGeometry args={[len + t.width, 0.024, t.width]} />
            {mat}
          </mesh>
        );
      })}
      {scene.vias.filter((v) => on(v.id)).map((v) => (
        <mesh key={v.id} position={[v.x, y, v.z]} renderOrder={10}>
          <cylinderGeometry args={[v.outer / 2, v.outer / 2, 0.024, 20]} />
          {mat}
        </mesh>
      ))}
      {scene.pads.filter((p) => on(p.id)).map((p) => (
        <mesh key={p.id} position={[p.x, y, p.z]} rotation={[0, -p.rot, 0]} renderOrder={10}>
          <boxGeometry args={[p.w, 0.024, p.d]} />
          {mat}
        </mesh>
      ))}
    </group>
  );
}

/** The finding's frame on the board: the flat drawing's dashed line in the selection colour, round the place it is
 *  about. */
function PickFrame({ scene, box, y, color }: { scene: Pcb3DScene; box: NonNullable<PcbScenePick["frame"]>; y: number; color: string }) {
  const { scale: s, center: c } = scene;
  const x1 = (box.minX - c.x) / s;
  const x2 = (box.maxX - c.x) / s;
  const z1 = (box.minY - c.y) / s;
  const z2 = (box.maxY - c.y) / s;
  return (
    <Line
      points={[
        [x1, y, z1],
        [x2, y, z1],
        [x2, y, z2],
        [x1, y, z2],
        [x1, y, z1],
      ]}
      color={color}
      lineWidth={1.8}
      dashed
      dashSize={8 / s}
      gapSize={6 / s}
      depthTest={false}
      renderOrder={12}
    />
  );
}

export function PcbSceneMeshes({
  scene,
  explode = false,
  outline = false,
  pick,
}: {
  scene: Pcb3DScene;
  explode?: boolean;
  outline?: boolean;
  pick?: PcbScenePick;
}) {
  const th = scene.board.thickness;
  const gap = explode ? 0.7 : 0; // vertical separation between stack levels
  const exp = scene.expose; // extra copper proudness above/below the mask
  // UIUX-89 — Outline view is a render style, not a 2D-only setting: in 3D it
  // draws the same geometry as edges so the stack can be seen through. Applied
  // by walking the scene rather than threading a flag into every material.
  const groupRef = React.useRef<THREE.Group>(null);
  React.useEffect(() => {
    const g = groupRef.current;
    if (!g) return;
    g.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const mat = mesh.material;
      if (!mat) return;
      for (const m of Array.isArray(mat) ? mat : [mat]) {
        if ("wireframe" in m) (m as THREE.MeshStandardMaterial).wireframe = outline;
      }
    });
  });
  return (
    <group ref={groupRef} name="pcb-scene" position={[0, scene.board.yOffset, 0]}>
      {!scene.board.hidden && <PcbSlabMesh board={scene.board} />}
      {scene.silk.map((s) => (
        <PcbSilkMesh key={s.id} s={s} thickness={th} color={scene.silkColor} glossy={scene.silkGlossy} lift={gap} />
      ))}
      {scene.regions.map((r) => (
        <PcbRegionMesh key={r.id} r={r} thickness={th} lift={(r.top ? gap : -gap) + (r.top ? exp : -exp)} />
      ))}
      {scene.tracks.map((t) => (
        <PcbTrackMesh key={t.id} t={t} thickness={th} lift={(t.top ? gap : -gap) + (t.top ? exp : -exp)} />
      ))}
      {scene.pads.map((p) => (
        <PcbPadMesh key={p.id} p={p} thickness={th} color={scene.padColor} lift={gap + exp} />
      ))}
      {scene.vias.map((v) => (
        <PcbViaMesh key={v.id} v={v} thickness={th} color={scene.padColor} />
      ))}
      {scene.bodies.map((b) =>
        pick ? (
          <group
            key={b.id}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta <= CLICK_SLOP_PX) pick.onPick(b.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              pick.onHover?.(b.id);
            }}
            onPointerOut={() => pick.onHover?.(null)}
          >
            <PcbBodyMesh b={b} thickness={th} lift={gap * 2.2} />
          </group>
        ) : (
          <PcbBodyMesh key={b.id} b={b} thickness={th} lift={gap * 2.2} />
        ),
      )}
      {pick &&
        scene.bodies
          .filter((b) => pick.selected.includes(b.id))
          .map((b) => <PickBox key={`pick-${b.id}`} b={b} y={th + EPS + gap * 2.2} color={pick.color} />)}
      {pick && pick.selected.length > 0 && <PickCopper scene={scene} selected={pick.selected} y={th + EPS * 2 + gap} color={pick.color} />}
      {pick?.frame && <PickFrame scene={scene} box={pick.frame} y={th + EPS * 2 + gap} color={pick.color} />}
    </group>
  );
}
