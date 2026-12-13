"use client";

// The Media tab's own pictures (dev team's gap list, item 24): "Upload pictures" (PNG, JPG or WebP, up to ten
// at a time, each kept at 1600 px on its longest side, where the app keeps uploaded images) and Delete on every
// picture — an uploaded one is removed, a build picture only leaves Media (it stays in its build). Deleting the
// cover falls back to the next picture. Every write goes through the project's edit gate, as the cover does: a
// live listing pauses first, a lock (sold in full, a presell campaign) refuses with its line.

import * as React from "react";
import { Delete02Icon, Upload04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ConfirmDialog } from "@/components/ideeza";
import type { ProjectEditGate } from "@/components/projects/use-edit-gate";
import { uploadInspiration } from "@/lib/create/inspiration-client";
import { useManualProjects, type ManualProject } from "@/lib/manual/projects";
import {
  PICTURE_MAX_SIDE,
  PICTURE_TYPES,
  checkPicks,
  pickLineOf,
  pictureNameOf,
  withHidden,
  withPictures,
  withoutPicture,
  type ProjectPicture,
} from "@/lib/manual/project-media";
import type { MediaTile } from "./media-tab";

/** The upload store takes up to 1 MB a picture (lib/create/inspiration.ts MAX_STORED_BYTES). */
const STORED_MAX = 1024 * 1024;

/** A picture as a JPEG data URL, longest side ≤ 1600 px, made smaller until the store takes it. */
async function resized(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    for (const [side, quality] of [
      [PICTURE_MAX_SIDE, 0.85],
      [PICTURE_MAX_SIDE, 0.7],
      [1280, 0.7],
      [1024, 0.6],
    ] as const) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", quality);
      // base64 is 4 characters for every 3 bytes.
      if ((url.length - url.indexOf(",") - 1) * 0.75 <= STORED_MAX) {
        bitmap.close();
        return url;
      }
    }
    bitmap.close();
    return null;
  } catch {
    return null;
  }
}

const newId = () => `pic_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export type PictureEdits = ReturnType<typeof usePictureEdits>;

export function usePictureEdits({
  project,
  tiles,
  coverUrl,
  gate,
  announce,
}: {
  project: ManualProject;
  tiles: MediaTile[];
  coverUrl: string | null;
  gate: ProjectEditGate;
  announce: (message: string) => void;
}) {
  const { updateProject } = useManualProjects();
  const [busy, setBusy] = React.useState(0);
  const [line, setLine] = React.useState<{ text: string; error: boolean } | null>(null);
  const [asking, setAsking] = React.useState<MediaTile | null>(null);
  // Uploads finish after the render that started them: the newest record's pictures are added to.
  const latest = React.useRef(project);
  React.useEffect(() => {
    latest.current = project;
  }, [project]);

  /** `open`: the picker's own opener (UploadPictures holds the file input). */
  const pick = (open: () => void) => {
    setLine(null);
    const out = gate.guard("cover", open);
    if (out.kind === "refused") setLine({ text: out.reason, error: true });
  };

  const upload = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const check = checkPicks(files);
    const taken = files.filter((f) => (PICTURE_TYPES as readonly string[]).includes(f.type) && f.size <= 20 * 1024 * 1024).slice(0, check.take);
    setBusy(taken.length);
    const added: ProjectPicture[] = [];
    let failed = 0;
    for (const f of taken) {
      const data = await resized(f);
      const kept = data ? await uploadInspiration(data) : { error: "" };
      if ("url" in kept) added.push({ id: newId(), url: kept.url, name: pictureNameOf(f.name), at: Date.now() });
      else failed++;
      setBusy((n) => Math.max(0, n - 1));
    }
    if (added.length) {
      updateProject(project.id, { media: withPictures(latest.current.media, added) });
      announce(added.length === 1 ? `${added[0].name} was added to Media.` : `${added.length} pictures were added to Media.`);
    }
    const said = pickLineOf(check, failed);
    setLine(said ? { text: said, error: true } : null);
  };

  const askDelete = (tile: MediaTile) => {
    setLine(null);
    const out = gate.guard("cover", () => setAsking(tile));
    if (out.kind === "refused") setLine({ text: out.reason, error: true });
  };

  const confirmDelete = () => {
    const tile = asking;
    setAsking(null);
    if (!tile) return;
    const media = tile.upload ? withoutPicture(project.media, tile.upload) : withHidden(project.media, tile.url);
    // The cover the owner picked goes with its picture: the next picture takes its place.
    const pinnedGone = project.cover != null && tile.url === coverUrl;
    const next = tiles.find((t) => t.key !== tile.key) ?? null;
    updateProject(project.id, {
      media,
      ...(pinnedGone ? { cover: next ? { buildId: next.buildId, productId: next.productId } : null } : null),
    });
    announce(tile.upload ? `${tile.name} was deleted.` : `${tile.name} was taken off Media. It stays in its build.`);
  };

  const dialog = (
    <ConfirmDialog
      open={asking !== null}
      title="Delete this picture?"
      confirmLabel="Delete picture"
      icon={Delete02Icon}
      onConfirm={confirmDelete}
      onCancel={() => setAsking(null)}
    >
      {asking?.upload
        ? `${asking.name} will be removed from this project.`
        : `${asking?.name ?? "This picture"} leaves Media. It stays in its build.`}
      {asking && asking.url === coverUrl
        ? tiles.some((t) => t.key !== asking.key)
          ? " It is the cover now, so the next picture becomes the cover."
          : " It is the cover now, so the project will have no cover picture."
        : ""}
    </ConfirmDialog>
  );

  return { busy, line, pick, upload, askDelete, dialog };
}

export function UploadPictures({ edits }: { edits: PictureEdits }) {
  const input = React.useRef<HTMLInputElement>(null);
  const { busy, pick, upload } = edits;
  return (
    <>
      <Button
        type="button"
        hierarchy="secondary"
        size="sm"
        loading={busy > 0}
        iconLeading={<Icon icon={Upload04Icon} size={16} />}
        onClick={() => pick(() => input.current?.click())}
        data-upload-pictures
        className="[@media(pointer:coarse)]:min-h-[var(--touch-min)]"
      >
        {busy > 0 ? `Uploading ${busy === 1 ? "1 picture" : `${busy} pictures`}` : "Upload pictures"}
      </Button>
      <input
        ref={input}
        type="file"
        accept={PICTURE_TYPES.join(",")}
        multiple
        hidden
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          void upload(e.currentTarget.files);
          e.currentTarget.value = "";
        }}
      />
    </>
  );
}

/** What the last pick or delete couldn't do, and the rule, under the button. */
export function PicturesLine({ edits }: { edits: PictureEdits }) {
  return (
    <p aria-live="polite" className={edits.line?.error ? "mt-2 text-sm text-text-error" : "mt-2 text-sm text-text-secondary"}>
      {edits.line?.text ?? "PNG, JPG or WebP, up to 10 at a time."}
    </p>
  );
}
