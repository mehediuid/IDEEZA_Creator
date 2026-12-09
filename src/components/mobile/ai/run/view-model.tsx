"use client";

// The 3D Module, the Assembly and the PCB in 3D in the full-screen viewer (Screen 8): the web's own WebGL viewer (the
// one the phone's ModelView mounts), filling the drawing's place. The viewer here only draws; what it shows — Explode,
// the view (3/4 · Front · Side · Top), the material, the camera — is the piece viewer's, set from its foot and its ⋯.
// A tap on a part names it to the viewer and rings it in the web's selection look; a tap on empty space lets it go. The viewer's code loads only while this
// is on screen (one live 3D viewer at a time) and it moves without coasting under Reduce Motion (the viewer reads it).

import * as React from "react";
import { AssemblyViewer } from "@/components/create/model-panel/assembly-viewer";
import { Rings } from "@/components/create/model-panel/model-overlays";
import { HIT } from "./buttons";
import type { CameraCommand, ModelLook, ScreenBox, ViewPreset } from "@/components/create/model-panel/viewer-types";
import { Button } from "@/components/ideeza/button";
import type { Assembly } from "@/lib/three/assembly";
import { cn } from "@/lib/utils";
import { T } from "../../type";

const NO_HIDDEN: ReadonlySet<never> = new Set();

export type ModelCamera = { n: number; c: CameraCommand | null };

export function ModelStage({
  assembly,
  explode,
  preset,
  look,
  camera,
  selectedId,
  onPick,
  label,
}: {
  assembly: Assembly;
  explode: number;
  preset: ViewPreset;
  look: ModelLook;
  camera: ModelCamera;
  selectedId: string | null;
  /** A part, or null for a tap on empty space. */
  onPick: (id: string | null) => void;
  label: string;
}) {
  const [ready, setReady] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const [hoverId, setHoverId] = React.useState<string | null>(null);
  // Where the picked part sits on screen: the web's selection halo and rings follow it (model-overlays.tsx).
  const [boxes, setBoxes] = React.useState<{ hover?: ScreenBox; selected?: ScreenBox }>({});

  if (failed) {
    return (
      <div className="flex size-full flex-col items-center justify-center gap-6 px-8 text-center">
        <p className={cn(T.body, "text-text-primary")}>We couldn&apos;t open the 3D model</p>
        <Button
          hierarchy="secondary"
          size="sm"
          className={HIT}
          onClick={() => {
            setFailed(false);
            setReady(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  return (
    <div role="img" aria-label={label} className="relative size-full touch-none">
      {/* The picked part in the DS selection colour, with the web's rings in front (S22). Not the web's filled halo
          behind it: on a phone the model fills the view, so the halo became a large violet glow. A finger never hovers,
          so only the selection. */}
      <AssemblyViewer
        key={attempt}
        assembly={assembly}
        explode={explode}
        hidden={NO_HIDDEN}
        isolatedId={null}
        hoverId={hoverId}
        selectedId={selectedId}
        preset={preset}
        look={look}
        cameraNonce={camera.n}
        cameraCommand={camera.c}
        panWithLeft={false}
        onHover={setHoverId}
        onPick={onPick}
        onBoxes={setBoxes}
        onMounted={() => undefined}
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      {ready && selectedId && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <Rings selected={boxes.selected} />
        </div>
      )}
      {!ready && (
        <p role="status" className={cn(T.meta, "pointer-events-none absolute inset-x-0 top-1/2 text-center")}>
          Opening the 3D model…
        </p>
      )}
    </div>
  );
}
