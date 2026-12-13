"use client";

// One product's print, shared by the Print panel on the 3D Module tab and the Print page: the parts the 3D
// Module's body is made of (the concept case read from its own model file), your printer and the
// product's settings, and the slicer's answer for them — worked out a moment after anything changes, so
// typing a number never waits on it.

import * as React from "react";
import { isSampleModel } from "@/lib/create/build-artifacts";
import type { BuildJob, BuildProduct } from "@/lib/create/history";
import {
  fitMesh,
  meshOfPart,
  printableOf,
  type Mesh,
  type NotPrinted,
  type PrintPart,
} from "@/lib/print/parts";
import {
  printerOf,
  type Printer,
  type PrintSettings,
} from "@/lib/print/profiles";
import { slice, type SliceResult } from "@/lib/print/slice";
import {
  usePrinterChoice,
  usePrintSettings,
  type PrinterChoice,
} from "@/lib/print/store";
import { deriveAssembly } from "@/lib/three/assembly";

/** A model file's triangles, y up as three.js reads it. */
async function trianglesOf(url: string): Promise<Float32Array> {
  const [{ GLTFLoader }, THREE] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three"),
  ]);
  const gltf = await new GLTFLoader().loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  const out: number[] = [];
  const v = new THREE.Vector3();
  gltf.scene.traverse((o) => {
    const mesh = o as import("three").Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute("position");
    if (!pos) return;
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : pos.count;
    for (let i = 0; i < count; i++) {
      const at = index ? index.getX(i) : i;
      v.fromBufferAttribute(pos, at).applyMatrix4(mesh.matrixWorld);
      out.push(v.x, v.y, v.z);
    }
  });
  return new Float32Array(out);
}

const meshCache = new Map<string, Promise<Float32Array>>();

export type PrintParts = {
  printed: PrintPart[];
  notPrinted: NotPrinted[];
  /** The printed parts with their triangles; null while a model file loads. */
  meshes: { part: PrintPart; mesh: Mesh }[] | null;
  /** The material the spec prints the enclosure in. */
  material: string | null;
  /** The whole product, millimetres: l × w × h. */
  size: [number, number, number];
  failed: boolean;
};

export function usePrintParts(
  job: BuildJob,
  product: BuildProduct,
): PrintParts {
  const primary = product.id === "primary";
  const meshUrl =
    primary && job.modelGlbUrl && !isSampleModel(job.modelGlbUrl)
      ? job.modelGlbUrl
      : undefined;
  const { printed, notPrinted, material, size } = React.useMemo(() => {
    const a = deriveAssembly({
      title: product.title,
      parts: product.parts,
      spec: product.spec,
      meshUrl,
    });
    const r = (n: number) => Math.round(n);
    return {
      ...printableOf(a),
      material: a.material ?? null,
      size: [r(a.size.l), r(a.size.w), r(a.size.h)] as [number, number, number],
    };
  }, [product.title, product.parts, product.spec, meshUrl]);
  const [loaded, setLoaded] = React.useState<{
    key: string;
    meshes: { part: PrintPart; mesh: Mesh }[];
  } | null>(null);
  const [failed, setFailed] = React.useState(false);
  const key = printed
    .map((p) => `${p.id}:${p.size.join("x")}:${p.meshUrl ?? ""}`)
    .join("|");

  React.useEffect(() => {
    let live = true;
    const all = printed.map(async (part) => {
      const made = meshOfPart(part);
      if (made) return { part, mesh: made };
      const url = part.meshUrl!;
      let tris = meshCache.get(url);
      if (!tris) {
        tris = trianglesOf(url);
        meshCache.set(url, tris);
      }
      return { part, mesh: fitMesh(await tris, part.size) };
    });
    Promise.all(all)
      .then((meshes) => {
        if (live) {
          setFailed(false);
          setLoaded({ key, meshes });
        }
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
    // `key` names everything the meshes are made from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return {
    printed,
    notPrinted,
    meshes: loaded?.key === key ? loaded.meshes : null,
    material,
    size,
    failed,
  };
}

export type PrintState = {
  parts: PrintParts;
  choice: PrinterChoice;
  setChoice: (next: PrinterChoice) => void;
  printer: Printer | null;
  settings: PrintSettings;
  setSettings: (next: PrintSettings) => void;
  resetSettings: () => void;
  /** The slicer's answer for the settings on screen; null while it works or with no printer picked. */
  result: SliceResult | null;
  slicing: boolean;
};

export function usePrint(
  projectId: string,
  job: BuildJob,
  product: BuildProduct,
): PrintState {
  const parts = usePrintParts(job, product);
  const [choice, setChoice] = usePrinterChoice();
  const printer = printerOf(choice.id, choice.other);
  const [settings, setSettings, resetSettings] = usePrintSettings(
    projectId,
    product.id,
    parts.material,
  );
  const [answer, setAnswer] = React.useState<{
    input: unknown;
    result: SliceResult;
  } | null>(null);
  const input = React.useMemo(
    () =>
      printer && parts.meshes
        ? { parts: parts.meshes, printer, settings }
        : null,
    // `printer` is rebuilt each render from `choice`; its fields are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parts.meshes, choice, settings],
  );
  React.useEffect(() => {
    if (!input) return;
    const t = window.setTimeout(() => {
      setAnswer({ input, result: slice(input) });
    }, 120);
    return () => window.clearTimeout(t);
  }, [input]);
  const result = answer && answer.input === input ? answer.result : null;
  return {
    parts,
    choice,
    setChoice,
    printer,
    settings,
    setSettings,
    resetSettings,
    result,
    slicing: !!input && !result,
  };
}
