// A Draft from a project, or from a bought Physical copy (A12–A14, B03, D2, D3). "Send to
// manufacturing" takes a snapshot of what the build made — later changes to the project don't
// move it. Per built product:
// - a board part "<Product> PCB" when its spec has a board: the detected layers and size (B10),
//   the parts list from the build's BOM (bomFor) and placement grouped from it;
// - a 3D part "<Product> enclosure" when its 3D piece is built: the enclosure's outer size, and
//   the build's model when it wears one (the same rule as the 3D tab's download: only the primary
//   product, never the bundled sample mesh);
// - the board's defaults for a draft (UX study U1, U7, owner approved): PCB Assembly starts on when
//   the build has a parts list (people sending a build want working units, the Figma draws it off),
//   and a Business use copy's boards start lead-free (LeadFree HASL), since its units may be sold;
// - the files the manufacturer receives (board files, parts list, placement, the model, firmware)
//   with plausible sizes. Data the build doesn't have stays empty, never made up (X23).
// Pure: the builds come in as arguments. Relative imports only.

import { bomFor, firmwareFor, isSampleModel, specOfSource } from "../create/build-artifacts";
import type { BuildJob, BuildProduct } from "../create/history";
import { defaultAssembly, defaultPcbSpec, defaultPrintSpec } from "./catalog";
import { newId } from "./ids";
import type { BomLine, CopySource, Draft, DraftPart, FileRef, PlacementLine } from "./types";

/** A project's product with its build: the row's id and name, the build job, the built product. */
export type ProjectProductLike = {
  id?: string;
  name: string;
  job: (Pick<BuildJob, "id" | "modelGlbUrl"> & Partial<Pick<BuildJob, "createdAt" | "updatedAt" | "endedAt">>) | null;
  bp: Pick<BuildProduct, "id" | "name" | "title" | "parts" | "spec" | "items" | "conceptImageUrl"> | null;
};

export type DraftResult = { ok: true; draft: Draft } | { ok: false; reason: string };

/** PCB Qty 5 as the Figma shows it (D8: one quantity for the draft). */
export const DEFAULT_QUANTITY = 5;

export const NOTHING_BUILT = "Build the project first: there's nothing to manufacture yet.";
export const NO_UNITS_LEFT = "This copy has no units left to make.";

const slugOf = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "product";

/** "M1–M4" → "M1, M2, M3, M4"; anything else as it is. */
function expandRange(ref: string): string {
  const m = /^([A-Z]+)(\d+)[–-]\1?(\d+)$/.exec(ref);
  if (!m) return ref;
  const [, prefix, a, b] = m;
  const out: string[] = [];
  for (let i = Number(a); i <= Number(b) && out.length < 64; i++) out.push(`${prefix}${i}`);
  return out.join(", ");
}

const ready = (bp: NonNullable<ProjectProductLike["bp"]>, kind: string) => bp.items.some((i) => i.kind === kind && i.status === "ready");

type MadeFrom = NonNullable<Draft["madeFrom"]>[number];

/** The parts and files one built product brings, or null when it has nothing built to make. */
/** A copy bought for Business use: its units may be sold, so its boards start lead-free (U7). */
export const isBusinessCopy = (copy: Pick<CopySource, "label"> | null): boolean => !!copy && /\bBusiness use\b/.test(copy.label);

function partsOfProduct(p: ProjectProductLike, many: boolean, business: boolean): { parts: DraftPart[]; files: FileRef[]; from: MadeFrom } | null {
  const bp = p.bp;
  if (!bp || !p.job) return null;
  const productId = p.id ?? bp.id;
  const productName = (p.name || bp.name || bp.title).trim();
  const source = { title: bp.title, parts: bp.parts, ...(bp.spec ? { spec: bp.spec } : null) };
  const spec = specOfSource(source);
  const slug = slugOf(productName);
  const parts: DraftPart[] = [];
  const files: FileRef[] = [];
  const image = bp.conceptImageUrl || null;

  if (spec.board && ready(bp, "pcb")) {
    const bom: BomLine[] = bomFor(source).rows.map((r) => ({ ref: r.ref, name: r.name, qty: r.qty }));
    const placement: PlacementLine[] = bom.map((l) => ({ designators: expandRange(l.ref), partName: l.name }));
    const detected = { layers: spec.board.layers, widthMm: spec.board.w, heightMm: spec.board.h };
    parts.push({
      id: `${productId}-pcb`,
      kind: "pcb",
      productId,
      productName,
      name: `${productName} PCB`,
      image,
      detected,
      bom,
      placement,
      pcb: {
        ...defaultPcbSpec(detected),
        ...(business ? { surfaceFinish: "LeadFree HASL" } : null),
        assembly: bom.length ? defaultAssembly() : null,
      },
    });
    files.push(
      { name: `${slug}-board-files.zip`, size: 120_000 + bom.length * 4_200, kind: "board" },
      { name: `${slug}-parts-list.csv`, size: 64 + bom.length * 48, kind: "bom" },
      { name: `${slug}-placement.csv`, size: 64 + placement.length * 40, kind: "placement" },
    );
  }

  if (ready(bp, "3d")) {
    const url = bp.id === "primary" && p.job.modelGlbUrl && !isSampleModel(p.job.modelGlbUrl) ? p.job.modelGlbUrl : null;
    parts.push({
      id: `${productId}-3d`,
      kind: "3d",
      productId,
      productName,
      name: `${productName} enclosure`,
      image,
      sizeMm: { l: spec.size.l, w: spec.size.w, h: spec.size.h },
      modelUrl: url,
      print: defaultPrintSpec(),
    });
    if (url) files.push({ name: `${slug}-3d-model.glb`, size: 1_400_000, kind: "model" });
  }

  if (ready(bp, "code")) {
    const fw = firmwareFor(source);
    files.push({ name: many ? `${slug}-${fw.filename}` : fw.filename, size: 600 + fw.lines.length * 28, kind: "firmware" });
  }
  // When the build was made: its end, else its last change (U34: "Made from …'s build of 29 Nov").
  const from: MadeFrom = { productId, productName, buildId: p.job.id, at: p.job.endedAt ?? p.job.updatedAt ?? p.job.createdAt ?? 0 };
  return parts.length ? { parts, files, from } : null;
}

function makeDraft(project: { id: string; name: string; image: string | null }, products: readonly ProjectProductLike[], quantity: number, copy: CopySource | null, now: number): DraftResult {
  const many = products.filter((p) => p.bp).length > 1;
  const made = products.map((p) => partsOfProduct(p, many, isBusinessCopy(copy))).filter((x): x is NonNullable<typeof x> => !!x);
  const parts = made.flatMap((m) => m.parts);
  if (!parts.length) return { ok: false, reason: NOTHING_BUILT };
  return {
    ok: true,
    draft: {
      id: newId("mfd"),
      projectId: project.id,
      projectName: project.name,
      image: project.image ?? parts.find((p) => p.image)?.image ?? null,
      createdAt: now,
      updatedAt: now,
      quantity,
      include: { pcb: parts.some((p) => p.kind === "pcb"), "3d": parts.some((p) => p.kind === "3d") },
      parts,
      files: made.flatMap((m) => m.files),
      copy,
      madeFrom: made.map((m) => m.from),
    },
  };
}

/** What a draft's parts would send to a manufacturer from the build, without the specifications
 *  the maker chose: two drafts with the same key were made from the same design (U34). */
export function sourceKeyOf(draft: Pick<Draft, "parts" | "files">): string {
  const parts = draft.parts.map((p) => [p.id, p.kind, p.name, p.image, p.detected ?? null, p.sizeMm ?? null, p.modelUrl ?? null, (p.bom ?? []).map((l) => [l.ref, l.name, l.qty])]);
  return JSON.stringify([parts, draft.files.map((f) => f.name)]);
}

/** Your own project: every built board and 3D part, any quantity (D2). */
export function draftFromProject(
  project: { id: string; name: string; image: string | null },
  products: readonly ProjectProductLike[],
  now: number,
  /** One product of a project with several (its ⋯ menu): the draft is that product's, named
   *  "Project · Product", kept apart from the whole project's draft (UX study U42). */
  only?: { productId: string; productName: string },
): DraftResult {
  const r = makeDraft(only ? { ...project, name: `${project.name} · ${only.productName}` } : project, products, DEFAULT_QUANTITY, null, now);
  return r.ok && only ? { ok: true, draft: { ...r.draft, productId: only.productId } } : r;
}

/** A bought Physical copy: the products it covers, its quantity capped by the units left (A14). */
export function draftFromCopy(
  copy: CopySource,
  project: { id: string; name: string; image: string | null },
  products: readonly ProjectProductLike[],
  now: number,
): DraftResult {
  if (copy.allowance < 1) return { ok: false, reason: NO_UNITS_LEFT };
  return makeDraft(project, products, Math.min(DEFAULT_QUANTITY, copy.allowance), copy, now);
}
