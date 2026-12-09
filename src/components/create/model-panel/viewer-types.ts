// The 3D viewer's contract, kept apart from the WebGL module so the panel can
// import the types without pulling three.js into its own chunk.

import type { Assembly, SystemId } from "@/lib/three/assembly";

export type ViewPreset = "iso" | "front" | "side" | "top";
/** `view` frames the whole model from the preset in view again (the AI workspace's views, picked even when already
 *  picked); `fit-all` frames the whole model from where the camera is, whatever is picked (its zoom percentage). */
export type CameraCommand = "home" | "fit" | "fit-all" | "view" | "zoom-in" | "zoom-out";
/** How the model is drawn (the AI workspace's Materials, owner 2026-12-08): its parts as made, the case as clear glass
 *  with what is inside solid, only the edges of every part, or the parts with their edges drawn over them. */
export type ModelLook = "solid" | "glass" | "wireframe" | "outline";

/** A part's bounds on screen, in CSS px from the viewer's top-left. */
export type ScreenBox = { x: number; y: number; w: number; h: number };

export type AssemblyViewerProps = {
  assembly: Assembly;
  /** 0–100 (partPosition). */
  explode: number;
  hidden: ReadonlySet<SystemId>;
  isolatedId: string | null;
  hoverId: string | null;
  selectedId: string | null;
  preset: ViewPreset;
  /** Bumped with each camera command so repeating one still runs it. */
  cameraNonce: number;
  cameraCommand: CameraCommand | null;
  /** While exploded the hint says "Drag to pan", so the left button pans. */
  panWithLeft: boolean;
  /** How the parts are drawn; solid when left out. */
  look?: ModelLook;
  /** How near the camera is, as a percentage of the distance that fits the whole model (100), each time it moves. */
  onZoom?: (pct: number) => void;
  onHover: (id: string | null) => void;
  /** A part, or null for a click on empty space. */
  onPick: (id: string | null) => void;
  onBoxes: (boxes: { hover?: ScreenBox; selected?: ScreenBox }) => void;
  /** The WebGL module has loaded and its canvas is up. */
  onMounted: () => void;
  /** The first frame has drawn with every part in place. */
  onReady: () => void;
  /** Once the model is drawn and framed, a still of it as a data URL (the phone's 3D Module tile keeps one per
   *  version). Only given by the phone's off-screen capture; the viewer otherwise takes no picture. */
  onSnapshot?: (dataUrl: string) => void;
  onError: () => void;
};
