"use client";

// Heavy three.js implementation of the PCB 3D tab — dynamic-imported by
// PcbThreeView so it never runs under SSR. Read-only inspection viewer driven
// by the 3D top-toolbar cluster: camera presets (top/bottom/iso), fit, a
// perspective↔orthographic toggle, and an explode view. No 2D editing here.

import * as React from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Grid, PerspectiveCamera, OrthographicCamera } from "@react-three/drei";
import { Vector3 } from "three";
import { useEditorPlace } from "@/components/manual/editor-place";
import { usePcbActions, usePcbState } from "@/lib/pcb/store";
import { derivePcbScene } from "@/lib/pcb/pcb-scene";
import { PcbSceneMeshes, type PcbScenePick } from "./pcb-meshes";
import { getImportedGroup } from "@/lib/pcb/gltf-import";

type Preset = "iso" | "top" | "bottom" | "front" | "back" | "left" | "right";

// Ref to the drei OrbitControls instance (we drive its .target / .update()).
type OrbitRef = React.ComponentRef<typeof OrbitControls>;

// Camera position for a view preset, scaled to the board size. The tiny Z on
// top/bottom avoids OrbitControls gimbal lock when looking straight down/up.
function presetPos(preset: Preset, m: number): [number, number, number] {
  if (preset === "top") return [0, m * 1.5, 0.0001];
  if (preset === "bottom") return [0, -m * 1.5, 0.0001];
  // #136 — the four elevations: straight-on views along X and Z, a hair above
  // the board so the slab reads as a plate rather than a line.
  if (preset === "front") return [0, m * 0.12, m * 1.6];
  if (preset === "back") return [0, m * 0.12, -m * 1.6];
  if (preset === "left") return [-m * 1.6, m * 0.12, 0];
  if (preset === "right") return [m * 1.6, m * 0.12, 0];
  return [m * 0.8, m * 0.75, m * 0.95];
}

// CameraRig lives INSIDE the Canvas so it can reach the active camera +
// OrbitControls and imperatively apply preset snaps / fit on nonce bumps.
function CameraRig({
  preset,
  presetNonce,
  fitNonce,
  boardMax,
  controls,
  projection,
  zoomStep,
  zoomNonce,
  onZoom,
}: {
  preset: Preset;
  presetNonce: number;
  fitNonce: number;
  boardMax: number;
  controls: React.RefObject<OrbitRef | null>;
  /** The camera in use: OrbitControls is made again when it changes, so the zoom report listens again. */
  projection: string;
  /** A zoom step from the view bar (− / +): the factor, run on each nonce. */
  zoomStep: number;
  zoomNonce: number;
  /** The view's zoom against the fitted view (1 = fitted), each time the camera moves. */
  onZoom?: (zoom: number) => void;
}) {
  const { camera, size } = useThree();
  const isOrtho = () => !!(camera as { isOrthographicCamera?: boolean }).isOrthographicCamera;
  const fitDistance = React.useMemo(() => Math.hypot(...presetPos(preset, boardMax)), [preset, boardMax]);
  const fitZoom = Math.max(20, size.height / (boardMax * 1.7));

  // The view bar's percentage: how near the camera stands against the fitted view.
  const report = React.useCallback(() => {
    if (!onZoom) return;
    if (isOrtho()) return onZoom((camera as unknown as { zoom: number }).zoom / fitZoom);
    const target = controls.current?.target ?? new Vector3();
    onZoom(fitDistance / Math.max(0.001, camera.position.distanceTo(target)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onZoom, camera, fitZoom, fitDistance, controls]);
  React.useEffect(() => {
    const c = controls.current;
    if (!c || !onZoom) return;
    // Only once the camera has moved: on mount it still stands at three's default until the preset places it, and two
    // reports in one tick would race (the second reads the store before the first lands).
    c.addEventListener("change", report);
    return () => c.removeEventListener("change", report);
  }, [controls, projection, report, onZoom]);

  // − / + in the view bar: the camera steps toward (or away from) what it looks at, within the orbit's own limits.
  // Every press counts: two presses before a render come here once, so the steps are the presses since the last one
  // applied (none on mount — the view opens fitted).
  const applied = React.useRef(zoomNonce);
  // The camera is three's, moved here on purpose (as every control in this rig moves it).
  // eslint-disable-next-line react-hooks/immutability
  React.useEffect(() => {
    const steps = zoomNonce - applied.current;
    applied.current = zoomNonce;
    if (steps <= 0) return;
    const factor = zoomStep ** steps;
    if (isOrtho()) {
      const cam = camera as unknown as { zoom: number; updateProjectionMatrix: () => void };
      // eslint-disable-next-line react-hooks/immutability
      cam.zoom = Math.min(fitZoom * 8, Math.max(fitZoom / 8, cam.zoom * factor));
      cam.updateProjectionMatrix();
    } else {
      const target = controls.current?.target ?? new Vector3();
      const dir = camera.position.clone().sub(target);
      const d = Math.min(80, Math.max(1.2, dir.length() / factor));
      camera.position.copy(target).add(dir.setLength(d));
    }
    controls.current?.update();
    report();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomNonce]);

  const applyPreset = React.useCallback(() => {
    const [x, y, z] = presetPos(preset, boardMax);
    camera.position.set(x, y, z);
    if (controls.current) {
      controls.current.target.set(0, 0, 0);
      controls.current.update();
    }
  }, [preset, boardMax, camera, controls]);

  const fit = React.useCallback(() => {
    const ortho = (camera as { isOrthographicCamera?: boolean }).isOrthographicCamera;
    if (ortho) {
      // Mutating the three.js camera is the R3F idiom (OrbitControls does the
      // same on scroll); the immutability rule doesn't apply to scene objects.
      // eslint-disable-next-line react-hooks/immutability
      (camera as unknown as { zoom: number }).zoom = Math.max(20, size.height / (boardMax * 1.7));
      camera.updateProjectionMatrix();
    } else {
      const [x, y, z] = presetPos(preset, boardMax);
      camera.position.set(x, y, z);
    }
    if (controls.current) {
      controls.current.target.set(0, 0, 0);
      controls.current.update();
    }
  }, [camera, size.height, boardMax, preset, controls]);

  // Apply preset on mount + each preset click.
  React.useEffect(() => {
    applyPreset();
    report();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetNonce]);
  // Fit on each fit click.
  React.useEffect(() => {
    if (fitNonce > 0) fit();
    report();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitNonce]);

  return null;
}

const readSelectColor = () =>
  (typeof window !== "undefined" &&
    getComputedStyle(document.documentElement).getPropertyValue("--color-canvas-select").trim()) ||
  "#7c2db9";

export function PcbThreeViewImpl() {
  const state = usePcbState();
  const actions = usePcbActions();
  const scene = React.useMemo(
    () => derivePcbScene(state),
    // Only these slices feed the derivation — keep the memo tight so canvas
    // pans/zooms in state don't rebuild the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.pcbBoard, state.threeD, state.objects, state.pcbLayers, state.viewHiddenLayers],
  );
  const bg = state.threeD.bgColor || "#1E1E1E";
  const p3d = state.pcb3d;
  // Inside the AI workspace's canvas (narrower than the editor's own page) the camera stands farther back, so the
  // whole board is in view.
  const inWorkspace = !!useEditorPlace();
  const room = inWorkspace ? 1.6 : 1;
  const boardMax = (Math.max(scene.board.width, scene.board.depth) || 8) * room;
  const controls = React.useRef<OrbitRef | null>(null);
  const initial = presetPos(p3d.preset, boardMax);
  // Inside the AI workspace the board's parts are picked here as on the flat drawing (owner 2026-12-08: "PCB 2D and 3D
  // get the same controls"): a click on a part picks it — the same pick the 2D drawing and the part bar read — and a
  // click on nothing lets it go. A press that moves is an orbit, not a pick.
  const [hover, setHover] = React.useState<string | null>(null);
  const down = React.useRef<{ x: number; y: number } | null>(null);
  // The drawing's own selection colour (--color-canvas-select), read again when the theme changes.
  const [selectColor, setSelectColor] = React.useState(readSelectColor);
  React.useEffect(() => {
    const mo = new MutationObserver(() => setSelectColor(readSelectColor()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "style"] });
    return () => mo.disconnect();
  }, []);
  const { selectPlaced, pcb3dSetZoom } = actions;
  // A design-check finding picked on the flat board stays picked here (owner 2026-12-08: "going to 3D from the DRC
  // check, it isn't selected"): its copper in the selection colour and its place in the same dashed frame.
  const mark = state.findingMark;
  const frame = mark?.frame && mark.ids === state.selectedIds ? mark.box : null;
  const pick = React.useMemo<PcbScenePick | undefined>(
    () =>
      inWorkspace
        ? { selected: state.selectedIds, color: selectColor, frame, onPick: (id) => selectPlaced(id), onHover: setHover }
        : undefined,
    [inWorkspace, state.selectedIds, selectColor, frame, selectPlaced],
  );

  return (
    <Canvas
      shadows
      dpr={1}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      style={{ position: "absolute", inset: 0, background: bg, cursor: pick && hover ? "pointer" : undefined }}
      onPointerDown={(e) => {
        down.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMissed={(e) => {
        if (!pick || !state.selectedIds.length) return;
        const d = down.current;
        if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 4) selectPlaced(null);
      }}
    >
      {/* Active camera — swaps between perspective and orthographic. Keyed so a
          projection toggle cleanly remounts the camera + rebinds OrbitControls. */}
      {p3d.projection === "orthographic" ? (
        <OrthographicCamera makeDefault position={initial} zoom={boardMax > 0 ? 640 / boardMax : 80} near={0.1} far={400} />
      ) : (
        <PerspectiveCamera makeDefault position={initial} fov={42} near={0.1} far={400} />
      )}

      {/* Plain lights only — no HDR environment, so the tab renders even with
          no network access (drei Environment presets fetch from a CDN). */}
      <ambientLight intensity={0.65} />
      <directionalLight
        position={[8, 12, 6]}
        intensity={1.1}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-6, 8, -6]} intensity={0.3} />

      <Grid
        args={[40, 40]}
        cellSize={0.5}
        cellThickness={0.6}
        cellColor="#6b7280"
        sectionSize={2.5}
        sectionThickness={1.2}
        sectionColor="#7c2db9"
        fadeDistance={28}
        fadeStrength={1.5}
        followCamera={false}
        infiniteGrid
        position={[0, -0.001, 0]}
      />

      <OrbitControls
        key={p3d.projection}
        ref={controls}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={1.2}
        maxDistance={80}
      />

      <CameraRig
        preset={p3d.preset}
        presetNonce={p3d.presetNonce}
        fitNonce={p3d.fitNonce}
        boardMax={boardMax}
        controls={controls}
        projection={p3d.projection}
        zoomStep={p3d.zoomStep}
        zoomNonce={p3d.zoomNonce}
        onZoom={pcb3dSetZoom}
      />

      <PcbSceneMeshes scene={scene} explode={p3d.explode} outline={state.renderStyle === "outline"} pick={pick} />

      {/* Imported glTF/GLB models — normalised to a fifth of the board's
          longest side so a model authored in metres isn't a wall, and parked on
          the board origin or on the part it was imported onto. */}
      {state.importedModels.map((m) => {
        const group = getImportedGroup(m.id);
        if (!group) return null;
        const fit = m.size > 0 ? (boardMax / 5) / m.size : 1;
        const part = m.target === "board" ? null : state.objects.find((o) => o.id === m.target);
        // Same mapping `derivePcbScene` uses — the previous arithmetic dropped
        // the board's 60 px canvas origin, so a model imported onto a part
        // landed 60 px / scale away from it on both axes.
        const px = part ? (part.x - scene.center.x) / scene.scale : 0;
        const pz = part ? (part.y - scene.center.y) / scene.scale : 0;
        return (
          <primitive
            key={m.id}
            object={group}
            scale={[fit, fit, fit]}
            position={[px, scene.board.yOffset + scene.board.thickness / 2, pz]}
          />
        );
      })}
    </Canvas>
  );
}
