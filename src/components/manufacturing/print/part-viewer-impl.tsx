"use client";

// The WebGL half of the 3D viewer dialog (C02, F15): the part's own .glb, framed to fit (Bounds +
// Center), turned by dragging (OrbitControls), zoomed in and out and put back by the dialog's
// buttons through `apiRef`. Dynamic-imported by viewer-dialog.tsx, so it never runs under SSR. No
// HDRI, so it never needs a network fetch beyond the model; it never turns by itself.

import * as React from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { Bounds, Center, Html, OrbitControls, useBounds, useGLTF } from "@react-three/drei";
import { recordCaught } from "@/lib/support/recent-errors";

export type PartViewerApi = { zoom: (factor: number) => void; reset: () => void };

type OrbitLike = { target: THREE.Vector3; update: () => void };

function Model({ url, onLoaded }: { url: string; onLoaded: () => void }) {
  const { scene } = useGLTF(url);
  const object = React.useMemo(() => scene.clone(true), [scene]);
  React.useEffect(() => {
    onLoaded();
  }, [onLoaded, object]);
  return <primitive object={object} />;
}

/** The buttons' handle: zoom moves the camera along its line to the target; reset refits. */
function Handle({ apiRef }: { apiRef: React.Ref<PartViewerApi> }) {
  const bounds = useBounds();
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as OrbitLike | null;
  React.useImperativeHandle(
    apiRef,
    () => ({
      zoom(factor) {
        const target = controls?.target ?? new THREE.Vector3();
        camera.position.sub(target).multiplyScalar(factor).add(target);
        controls?.update();
      },
      reset() {
        bounds.refresh().clip().fit();
      },
    }),
    [bounds, camera, controls],
  );
  return null;
}

class ModelErrorBoundary extends React.Component<{ onError: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    recordCaught(error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function PartViewerImpl({
  url,
  apiRef,
  onLoaded,
  onError,
}: {
  url: string;
  apiRef: React.Ref<PartViewerApi>;
  onLoaded: () => void;
  onError: () => void;
}) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [3, 2.4, 4], fov: 40 }}>
      <ambientLight intensity={0.75} />
      <directionalLight position={[5, 6, 5]} intensity={1.1} />
      <directionalLight position={[-5, -2, -4]} intensity={0.35} />
      <ModelErrorBoundary onError={onError}>
        <React.Suspense
          fallback={
            <Html center>
              <span className="whitespace-nowrap text-sm leading-sm text-text-secondary">Loading model…</span>
            </Html>
          }
        >
          <Bounds key={url} fit clip observe margin={1.25}>
            <Center>
              <Model url={url} onLoaded={onLoaded} />
            </Center>
            <Handle apiRef={apiRef} />
          </Bounds>
        </React.Suspense>
      </ModelErrorBoundary>
      <OrbitControls makeDefault enablePan={false} />
    </Canvas>
  );
}
