"use client";

// One assembly part as geometry, centred on its own origin, in scene units.
// Plain primitives on purpose: every body is sized by the spec's table, so a
// box with the right proportions says more than a detailed model of a part
// nobody chose. The concept mesh is the one exception — it is the product's
// own shape — and is scaled to the size the spec gave the enclosure.
//
// How a part is drawn follows the AI workspace's Materials (owner 2026-12-08: "Solid, Glass, Wireframe, Outline"):
// solid as made; glass, the case clear with what is inside it solid; wireframe, only the edges of every part; outline,
// the parts as made with their edges drawn over them. A wireframe part keeps its faces for the pointer, unseen.

import * as React from "react";
import * as THREE from "three";
import { Edges, useGLTF } from "@react-three/drei";
import type { AssemblyPart, Vec3 } from "@/lib/three/assembly";
import type { ModelLook } from "./viewer-types";

export type PartColors = {
  shell: string;
  metal: string;
  can: string;
  box: string;
  chip: string;
  ic: string;
  board: string;
  mark: string;
};

/** How this part is drawn, and the inks of its edges. `clear`: the part is the case, which glass makes see-through. */
type Look = { look: ModelLook; clear: boolean; inks: LookInks | null };
/** `edge` over a part's faces (outline), `line` on the viewer's ground (wireframe, the glass case's edges). */
export type LookInks = { edge: string; line: string };
const LookContext = React.createContext<Look>({ look: "solid", clear: false, inks: null });

/** The glass case: faint enough to see the board through, its edges drawn so its shape still reads. */
const GLASS_OPACITY = 0.16;

const Mat = ({ color, metal = false }: { color: string; metal?: boolean }) => {
  const { look, clear } = React.useContext(LookContext);
  if (look === "wireframe") return <meshBasicMaterial visible={false} />;
  // Its own key: a material made clear after it was drawn solid keeps its solid shader (three.js compiles "opaque" in),
  // so glass is always a new material.
  if (look === "glass" && clear)
    return (
      <meshStandardMaterial key="glass" color={color} transparent opacity={GLASS_OPACITY} depthWrite={false} roughness={0.1} metalness={0.1} />
    );
  return <meshStandardMaterial key="solid" color={color} roughness={metal ? 0.35 : 0.6} metalness={metal ? 0.45 : 0.05} />;
};

/** A face's edges, as the look draws them: none when solid (and on a glass part's solid insides). */
function Lines() {
  const { look, clear, inks } = React.useContext(LookContext);
  if (!inks || look === "solid" || (look === "glass" && !clear)) return null;
  return <Edges threshold={15} color={look === "outline" ? inks.edge : inks.line} lineWidth={1} />;
}

function Box({ size, at = [0, 0, 0], color, metal }: { size: Vec3; at?: Vec3; color: string; metal?: boolean }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <Mat color={color} metal={metal} />
      <Lines />
    </mesh>
  );
}

function ConceptShell({ url, size }: { url: string; size: Vec3 }) {
  const { scene } = useGLTF(url);
  const { look, inks } = React.useContext(LookContext);
  const object = React.useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const dims = box.getSize(new THREE.Vector3());
    const k = Math.min(size[0] / (dims.x || 1), size[1] / (dims.y || 1), size[2] / (dims.z || 1));
    const centre = box.getCenter(new THREE.Vector3());
    clone.position.set(-centre.x * k, -centre.y * k, -centre.z * k);
    clone.scale.setScalar(k);
    // The concept's own mesh, drawn as the look asks: its materials copied before they change (the loaded scene is
    // shared), its edges added as lines.
    const made: Array<THREE.BufferGeometry | THREE.Material> = [];
    if (look !== "solid" && inks) {
      const meshes: THREE.Mesh[] = [];
      clone.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
      });
      for (const m of meshes) {
        if (look === "glass") {
          const glass = (mat: THREE.Material) => {
            const c = mat.clone();
            c.transparent = true;
            c.opacity = GLASS_OPACITY;
            c.depthWrite = false;
            made.push(c);
            return c;
          };
          m.material = Array.isArray(m.material) ? m.material.map(glass) : glass(m.material);
        } else if (look === "wireframe") {
          const unseen = new THREE.MeshBasicMaterial({ visible: false });
          made.push(unseen);
          m.material = unseen;
        }
        const edges = new THREE.EdgesGeometry(m.geometry, 15);
        const ink = new THREE.LineBasicMaterial({ color: look === "outline" ? inks.edge : inks.line });
        made.push(edges, ink);
        const lines = new THREE.LineSegments(edges, ink);
        lines.raycast = () => undefined;
        m.add(lines);
      }
    }
    const holder = new THREE.Group();
    holder.add(clone);
    return { holder, made };
  }, [scene, size, look, inks]);
  React.useEffect(() => () => object.made.forEach((x) => x.dispose()), [object]);
  return <primitive object={object.holder} />;
}

export function PartMesh({
  part,
  scale,
  colors,
  wallMm,
  bosses,
  look = "solid",
  inks,
}: {
  part: AssemblyPart;
  /** Scene units per millimetre. */
  scale: number;
  colors: PartColors;
  /** The spec's wall — the cup's floor and sides are that thick. */
  wallMm: number;
  /** Where the board's bosses stand, relative to the base's centre (mm). */
  bosses?: Vec3[];
  look?: ModelLook;
  inks?: LookInks;
}) {
  const clear = part.shape === "shell-base" || part.shape === "shell-lid" || part.shape === "mesh";
  const value = React.useMemo<Look>(
    () => ({ look, clear, inks: inks ?? { edge: colors.ic, line: colors.can } }),
    [look, clear, inks, colors.ic, colors.can],
  );
  return (
    <LookContext.Provider value={value}>
      <PartBody part={part} scale={scale} colors={colors} wallMm={wallMm} bosses={bosses} />
    </LookContext.Provider>
  );
}

function PartBody({
  part,
  scale,
  colors,
  wallMm,
  bosses,
}: {
  part: AssemblyPart;
  scale: number;
  colors: PartColors;
  wallMm: number;
  bosses?: Vec3[];
}) {
  const l = part.body.l * scale;
  const h = part.body.h * scale;
  const w = part.body.w * scale;

  switch (part.shape) {
    case "mesh":
      return part.meshUrl ? <ConceptShell url={part.meshUrl} size={[l, h, w]} /> : null;
    case "shell-base": {
      // An open cup: the floor and four walls, each the spec's wall thick.
      const t = wallMm * scale;
      return (
        <group>
          <Box size={[l, t, w]} at={[0, -h / 2 + t / 2, 0]} color={colors.shell} />
          <Box size={[l, h, t]} at={[0, 0, w / 2 - t / 2]} color={colors.shell} />
          <Box size={[l, h, t]} at={[0, 0, -w / 2 + t / 2]} color={colors.shell} />
          <Box size={[t, h, w - 2 * t]} at={[l / 2 - t / 2, 0, 0]} color={colors.shell} />
          <Box size={[t, h, w - 2 * t]} at={[-l / 2 + t / 2, 0, 0]} color={colors.shell} />
          {bosses?.map((b, i) => (
            <mesh key={i} position={[b[0] * scale, b[1] * scale, b[2] * scale]}>
              <cylinderGeometry args={[1.6 * scale, 1.6 * scale, Math.max(0.1, 2 * scale), 16]} />
              <Mat color={colors.shell} />
              <Lines />
            </mesh>
          ))}
        </group>
      );
    }
    case "shell-lid":
      return <Box size={[l, h, w]} color={colors.shell} />;
    case "board":
      return <Box size={[l, h, w]} color={colors.board} />;
    case "ic":
      return (
        <group>
          <Box size={[l, h, w]} color={colors.ic} />
          <mesh position={[-l / 2 + Math.min(l, w) * 0.15, h / 2 + 0.001, -w / 2 + Math.min(l, w) * 0.15]}>
            <cylinderGeometry args={[Math.min(l, w) * 0.06, Math.min(l, w) * 0.06, 0.002, 16]} />
            <Mat color={colors.mark} />
          </mesh>
        </group>
      );
    case "chip": {
      const cap = l * 0.18;
      return (
        <group>
          <Box size={[l - 2 * cap, h, w]} color={colors.chip} />
          <Box size={[cap, h, w]} at={[l / 2 - cap / 2, 0, 0]} color={colors.metal} metal />
          <Box size={[cap, h, w]} at={[-l / 2 + cap / 2, 0, 0]} color={colors.metal} metal />
        </group>
      );
    }
    case "can":
      return (
        <mesh>
          <cylinderGeometry args={[Math.min(l, w) / 2, Math.min(l, w) / 2, h, 24]} />
          <Mat color={colors.can} metal />
          <Lines />
        </mesh>
      );
    case "connector":
      return (
        <group>
          <Box size={[l, h, w]} color={colors.metal} metal />
          <Box size={[l * 0.7, h * 0.5, 0.002]} at={[0, 0, w / 2 + 0.001]} color={colors.ic} />
        </group>
      );
    case "diode":
    case "box":
    default:
      return <Box size={[l, h, w]} color={colors.box} />;
  }
}
