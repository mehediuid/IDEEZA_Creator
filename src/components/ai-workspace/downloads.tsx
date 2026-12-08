"use client";

// Downloads (the dev flow's right column and its header Download, #23): every
// file of the product in view — name, format, a "Needs review" tag when the
// piece it is made from has issues (#11: "Draft" only means not published),
// and a download button where it can be taken now. A file that can't be taken
// says why in words (#23): the piece is still building or didn't finish, the
// board files are made in the PCB editor, or they wait for the maker's answer
// about the power. The header's Download opens the list of files: each one on
// its own, or Download all in one .zip (owner 2026-12-09).
//
// The files are the ones the product page offers (product-deliverables.tsx
// `fileFor`), made from this product's own parts in this browser, plus the
// build's generated 3D model for the main product. The firmware is the project
// the Firmware tab shows (lib/code/firmware-project.ts): its files in their
// folders, in one .zip (owner 2026-12-08: the firmware as it really is, not one
// file).

import * as React from "react";
import { AlertCircleIcon, Download04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, IconButton } from "@/components/ideeza";
import { fileFor, modelFileOf, saveBlob, type DownloadFile } from "@/components/projects/product/product-deliverables";
import { isSampleModel } from "@/lib/create/build-artifacts";
import { firmwareProjectOf } from "@/lib/code/firmware-project";
import type { BuildItem, BuildItemKind, BuildJob, BuildProduct } from "@/lib/create/history";
import { makeZip, type ZipEntry } from "@/lib/data/zip";
import { cn } from "@/lib/utils";
import { issuesWords } from "./needs";

export type FileRow = {
  /** The piece it is made from: its issues mark the file "Needs review". */
  piece?: BuildItemKind;
  key: string;
  name: string;
  format: string;
  what: string;
  /** Set when it can be downloaded now. */
  text?: DownloadFile;
  glb?: { url: string; filename: string };
  /** Set when it is several files taken as one .zip (the firmware project): each named with its folders. */
  bundle?: { filename: string; entries: () => ZipEntry[] };
  /** Why it can't be downloaded now, in words. */
  reason?: string;
  size?: string;
};

function sizeOf(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("en-GB")} KB`;
}

/** A piece named inside a sentence ("the board", "the parts list"): PIECE_NAME is a tab's word. */
const PIECE_PHRASE: Record<BuildItem["kind"], string> = {
  "3d": "the 3D model",
  pcb: "the board",
  code: "the code",
  wiring: "the schematic",
  assembly: "the assembly",
  parts: "the parts list",
};

/** Why a file made from a piece isn't there yet, or null once the piece is ready. */
function waitingOn(item: BuildItem | undefined): string | null {
  if (!item) return null;
  const name = PIECE_PHRASE[item.kind];
  if (item.status === "ready") return null;
  if (item.status === "failed") return `${name.charAt(0).toUpperCase()}${name.slice(1)} didn't finish. Try it again on its tab.`;
  if (item.status === "building") return `Ready once ${name} is built.`;
  return `Ready once ${name} is built. It hasn't started yet.`;
}

export function fileRowsOf(job: BuildJob, product: BuildProduct, powerWaits: boolean): FileRow[] {
  const booked = (kind: BuildItemKind) => product.items.find((i) => i.kind === kind && i.status !== "skipped");
  const rows: FileRow[] = [];
  const textRow = (key: string, kind: BuildItemKind, name: string, format: string, what: string) => {
    const item = booked(kind);
    if (!item) return;
    const wait = waitingOn(item);
    const file = wait ? null : fileFor(kind, product);
    rows.push({
      key,
      piece: kind,
      name,
      format,
      what,
      text: file ?? undefined,
      reason: wait ?? (file ? undefined : "This file isn't made for this product."),
      size: file ? sizeOf(new Blob([file.text()]).size) : undefined,
    });
  };

  textRow("parts", "parts", "Parts list", "CSV", "Every part, how many and what it does, to order from.");
  const code = booked("code");
  const project = code && !waitingOn(code) ? firmwareProjectOf(product) : null;
  if (project) {
    const folder = `${slugOf(product)}-firmware`;
    const bytes = project.reduce((n, f) => n + new Blob([f.content]).size, 0);
    rows.push({
      key: "code",
      piece: "code",
      name: "Firmware",
      format: "ZIP",
      what: "The firmware project, its files in their folders, ready to open in PlatformIO and upload.",
      bundle: { filename: `${folder}.zip`, entries: () => project.map((f) => ({ name: `${folder}/${f.name}`, data: f.content })) },
      size: `PlatformIO project · ${project.length} files · ${sizeOf(bytes)}`,
    });
  } else textRow("code", "code", "Firmware", "Arduino sketch (.ino)", "The starter code for the board, ready to open and upload.");
  textRow("netlist", "pcb", "Netlist", "CSV", "Which pin connects to which, the board's wiring in a table.");

  const model = booked("3d");
  if (model) {
    const wait = waitingOn(model);
    const glb = wait ? null : modelFileOf(job, product);
    let reason: string | undefined = wait ?? undefined;
    if (!wait && !glb) {
      if (product.id !== "primary") reason = "No model file for this product yet. Its 3D view is drawn from its parts.";
      else if (job.modelFailed) reason = "The model file didn't come out. Try it again on the 3D model tab.";
      else if (isSampleModel(job.modelGlbUrl)) reason = "The 3D view shows a sample shape, not a file made for this product.";
      else reason = "The model file is still being made.";
    }
    rows.push({
      key: "model",
      piece: "3d",
      name: "3D model",
      format: "GLB",
      what: "The enclosure as a 3D file, to view or print.",
      glb: glb ?? undefined,
      reason,
    });
  }

  if (booked("pcb")) {
    rows.push({
      key: "gerbers",
      piece: "pcb",
      name: "Board files",
      format: "Gerber",
      what: "What a factory needs to make the board.",
      reason: powerWaits
        ? "Wait for your answer about the power. The board files follow it."
        : "Made when the board is routed in the PCB editor.",
    });
  }
  return rows;
}

/** Every ready file of one product in one .zip (the header's Download). False when the 3D model couldn't be added. */
export async function downloadAllFiles(rows: FileRow[], product: BuildProduct): Promise<boolean> {
  const entries: ZipEntry[] = [];
  let lost = false;
  for (const row of rows) {
    if (row.text) entries.push({ name: row.text.filename, data: row.text.text() });
    else if (row.bundle) entries.push(...row.bundle.entries());
    else if (row.glb) {
      try {
        const res = await fetch(row.glb.url);
        if (!res.ok) throw new Error(String(res.status));
        entries.push({ name: row.glb.filename, data: new Uint8Array(await res.arrayBuffer()) });
      } catch {
        lost = true;
      }
    }
  }
  saveBlob(new Blob([makeZip(entries) as BlobPart], { type: "application/zip" }), `${slugOf(product)}-files.zip`);
  return !lost;
}

/** One ready file on its own (the header's list): a file as it is, the firmware project as its .zip, the 3D model
 *  fetched first. False when the 3D model couldn't be fetched. */
export async function downloadFile(row: FileRow): Promise<boolean> {
  if (row.text) {
    saveBlob(new Blob([row.text.text()], { type: row.text.type }), row.text.filename);
    return true;
  }
  if (row.bundle) {
    saveBlob(new Blob([makeZip(row.bundle.entries()) as BlobPart], { type: "application/zip" }), row.bundle.filename);
    return true;
  }
  if (!row.glb) return false;
  try {
    const res = await fetch(row.glb.url);
    if (!res.ok) throw new Error(String(res.status));
    saveBlob(await res.blob(), row.glb.filename);
    return true;
  } catch {
    return false;
  }
}

const slugOf = (product: BuildProduct) =>
  (product.title || product.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "product";

export const readyCount = (rows: FileRow[]) => rows.filter((r) => r.text || r.glb || r.bundle).length;

/** The dev flow's "Downloads n" list: in the right rail, or under the product without it. */
export function Downloads({
  rows,
  review,
  variant,
}: {
  rows: FileRow[];
  /** Pieces whose checks noted something, one entry per open issue: their files say "1 issue". */
  review: BuildItemKind[];
  variant: "rail" | "page";
}) {
  const [model, setModel] = React.useState<"idle" | "busy" | "failed">("idle");
  const headingId = React.useId();
  const rail = variant === "rail";
  if (rows.length === 0) return null;

  const downloadModel = async (target: { url: string; filename: string }) => {
    setModel("busy");
    try {
      const res = await fetch(target.url);
      if (!res.ok) throw new Error(String(res.status));
      saveBlob(await res.blob(), target.filename);
      setModel("idle");
    } catch {
      setModel("failed");
    }
  };

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex w-full flex-col",
        rail ? "gap-4 border-b border-solid border-border px-[var(--spacing-6)] py-6" : "items-start gap-6",
      )}
    >
      <h2 id={headingId} className={cn("flex items-center gap-3 font-semibold text-text-primary", rail ? "text-sm" : "text-sm")}>
        Downloads
        <Badge tone="neutral">
          {readyCount(rows)}
          <span className="sr-only"> ready</span>
        </Badge>
      </h2>
      <ul
        role="list"
        className={cn(
          "flex w-full flex-col divide-y divide-border",
          !rail && "rounded-2xl border border-solid border-border bg-bg-surface",
        )}
      >
        {rows.map((row) => {
          const issues = row.piece && !row.reason ? review.filter((k) => k === row.piece).length : 0;
          return (
            <li key={row.key} className={cn("flex flex-col gap-2", rail ? "py-5" : "px-8 py-6")}>
              <div className="flex min-w-0 items-center gap-3">
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-text-primary">{row.name}</p>
                <Badge tone="neutral">{row.format}</Badge>
                {issues > 0 && (
                  <Badge tone="warning" icon={<Icon icon={AlertCircleIcon} size={12} />}>
                    {issuesWords(issues)}
                  </Badge>
                )}
                {row.text && (
                  <IconButton
                    size="sm"
                    hierarchy="ghost"
                    aria-label={`Download ${row.name.toLowerCase()}`}
                    icon={<Icon icon={Download04Icon} />}
                    onClick={() => row.text && saveBlob(new Blob([row.text.text()], { type: row.text.type }), row.text.filename)}
                  />
                )}
                {row.bundle && (
                  <IconButton
                    size="sm"
                    hierarchy="ghost"
                    aria-label={`Download ${row.name.toLowerCase()}`}
                    icon={<Icon icon={Download04Icon} />}
                    onClick={() =>
                      row.bundle &&
                      saveBlob(new Blob([makeZip(row.bundle.entries()) as BlobPart], { type: "application/zip" }), row.bundle.filename)
                    }
                  />
                )}
                {row.glb && (
                  <IconButton
                    size="sm"
                    hierarchy="ghost"
                    aria-label={`Download ${row.name.toLowerCase()}`}
                    disabled={model === "busy"}
                    aria-busy={model === "busy"}
                    icon={<Icon icon={Download04Icon} />}
                    onClick={() => {
                      if (row.glb && model !== "busy") void downloadModel(row.glb);
                    }}
                  />
                )}
              </div>
              {(row.reason || row.size) && <p className="text-sm text-text-tertiary">{row.reason ?? row.size}</p>}
              {row.glb && model === "failed" && (
                <p role="alert" className="text-sm text-text-error">
                  The 3D model couldn&apos;t be downloaded. Try again.
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
