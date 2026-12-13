// A product's files as its page offers them, in one place for the PCB tab's "Download production files"
// and the project ⋯ menu's "Download all files" (dev team's gap list, item 3): the firmware project, the
// parts list, the netlist, the 3D model and the production files (lib/pcb/production-files.ts), each made
// from the product's own build in this browser — the same builders the piece tabs and the AI workspace's
// Downloads use (product-deliverables.tsx `fileFor`, lib/code/firmware-project.ts).

import { firmwareProjectOf } from "@/lib/code/firmware-project";
import type { BuildJob, BuildProduct } from "@/lib/create/history";
import { makeZip, type ZipEntry } from "@/lib/data/zip";
import { seedPlanOf } from "@/lib/manual/build-load";
import { hasBoard, productionFilesOf, productionZipEntries, type BoardDoc } from "@/lib/pcb/production-files";
import { fileFor, modelFileOf, saveBlob } from "./product-deliverables";

export const slugOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "product";

const ready = (product: BuildProduct, kind: BuildProduct["items"][number]["kind"]) =>
  product.items.some((i) => i.kind === kind && i.status === "ready");

/** Why the board's production files can't be made yet, in words; null when they can. */
export function productionBlockOf(product: BuildProduct): string | null {
  const item = product.items.find((i) => i.kind === "pcb");
  if (!item || item.status === "skipped") return "This product has no PCB.";
  if (item.status === "failed") return "The PCB didn't finish. Try it again in the chat.";
  if (item.status !== "ready") return "Ready once the PCB is built.";
  return null;
}

/** The board the build drew for this product, or null when there is none to make files from. */
export function boardOf(job: BuildJob, product: BuildProduct): BoardDoc | null {
  if (!ready(product, "pcb")) return null;
  const doc = seedPlanOf(job, product, 1).docs.pcb as BoardDoc | undefined;
  return hasBoard(doc) ? doc : null;
}

/** The production files in their folder, or null when the board can't give any. */
export function productionEntriesOf(job: BuildJob, product: BuildProduct, folder: string): ZipEntry[] | null {
  const doc = boardOf(job, product);
  if (!doc) return null;
  const base = slugOf(product.title || product.name);
  const files = productionFilesOf(doc, base, {
    bomCsv: ready(product, "parts") ? (fileFor("parts", product)?.text() ?? null) : null,
    productName: product.name,
  });
  return productionZipEntries(files, folder);
}

/** "Download production files": one .zip, or false when there was nothing to put in it. */
export function downloadProductionFiles(job: BuildJob, product: BuildProduct): boolean {
  const base = slugOf(product.title || product.name);
  const entries = productionEntriesOf(job, product, `${base}-production`);
  if (!entries) return false;
  saveBlob(new Blob([makeZip(entries) as BlobPart], { type: "application/zip" }), `${base}-production-files.zip`);
  return true;
}

/** Every file a product's page offers, in `folder`: the 3D model is fetched, so this waits for it. `lost` is
 *  true when the model couldn't be added. */
export async function productEntriesOf(job: BuildJob, product: BuildProduct, folder: string): Promise<{ entries: ZipEntry[]; lost: boolean }> {
  const entries: ZipEntry[] = [];
  let lost = false;
  if (ready(product, "code")) {
    const project = firmwareProjectOf(product);
    const sub = `${folder}/firmware`;
    if (project?.length) entries.push(...project.map((f) => ({ name: `${sub}/${f.name}`, data: f.content })));
    else {
      const sketch = fileFor("code", product);
      if (sketch) entries.push({ name: `${sub}/${sketch.filename}`, data: sketch.text() });
    }
  }
  for (const kind of ["parts", "pcb"] as const) {
    if (!ready(product, kind)) continue;
    const file = fileFor(kind, product);
    if (file) entries.push({ name: `${folder}/${file.filename}`, data: file.text() });
  }
  const glb = ready(product, "3d") ? modelFileOf(job, product) : null;
  if (glb) {
    try {
      const res = await fetch(glb.url);
      if (!res.ok) throw new Error(String(res.status));
      entries.push({ name: `${folder}/${glb.filename}`, data: new Uint8Array(await res.arrayBuffer()) });
    } catch {
      lost = true;
    }
  }
  const production = productionEntriesOf(job, product, `${folder}/production`);
  if (production) entries.push(...production);
  return { entries, lost };
}

export type ProjectFileProduct = { name: string; job: BuildJob | null; bp: BuildProduct | null };

/** Why "Download all files" can't run yet, in words; null when at least one product has a build. */
export function projectFilesBlockOf(products: readonly ProjectFileProduct[]): string | null {
  return products.some((p) => p.job && p.bp && p.bp.items.some((i) => i.status === "ready"))
    ? null
    : "Nothing is built yet. Files come once a product is built.";
}

/** "Download all files": one .zip with a folder per product, holding what its product page offers.
 *  `lost`: a 3D model couldn't be added; false `saved` when no product had a file to give. */
export async function downloadProjectFiles(projectName: string, products: readonly ProjectFileProduct[]): Promise<{ saved: boolean; lost: boolean }> {
  const root = slugOf(projectName || "project");
  const entries: ZipEntry[] = [];
  const used = new Set<string>();
  let lost = false;
  for (const p of products) {
    if (!p.job || !p.bp) continue;
    let folder = slugOf(p.name || p.bp.name);
    for (let n = 2; used.has(folder); n++) folder = `${slugOf(p.name || p.bp.name)}-${n}`;
    used.add(folder);
    const got = await productEntriesOf(p.job, p.bp, `${root}/${folder}`);
    entries.push(...got.entries);
    lost ||= got.lost;
  }
  if (!entries.length) return { saved: false, lost };
  saveBlob(new Blob([makeZip(entries) as BlobPart], { type: "application/zip" }), `${root}-all-files.zip`);
  return { saved: true, lost };
}
