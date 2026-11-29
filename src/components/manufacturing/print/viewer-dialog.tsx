"use client";

// The 3D viewer (C02, V3D11; F15): the part's name and ✕ (DS ModalFrame), its own model in a
// bordered stage, and the Figma's three tools at the stage's top right — zoom in, zoom out, reset —
// with "Drag to turn the model." under it. A part whose build made no 3D model says so in place
// of the stage (the Figma drew a circuit board here); a model that fails to load says that.

import * as React from "react";
import dynamic from "next/dynamic";
import { CubeIcon, RefreshIcon, ZoomInAreaIcon, ZoomOutAreaIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton, ModalFrame, StateCard } from "@/components/ideeza";
import type { DraftPart } from "@/lib/manufacturing/types";
import type { PartViewerApi } from "./part-viewer-impl";

const PartViewerImpl = dynamic(() => import("./part-viewer-impl").then((m) => m.PartViewerImpl), {
  ssr: false,
  loading: () => <span className="absolute inset-0 flex items-center justify-center text-sm leading-sm text-text-secondary">Loading viewer…</span>,
});

const sizeLine = (part: DraftPart): string =>
  part.sizeMm ? ` The manufacturer still gets its size, ${part.sizeMm.l} × ${part.sizeMm.w} × ${part.sizeMm.h} mm, and the spec on this page.` : "";

export function ViewerDialog({ part, open, onClose }: { part: DraftPart; open: boolean; onClose: () => void }) {
  const api = React.useRef<PartViewerApi>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "failed">("loading");
  const onLoaded = React.useCallback(() => setState("ready"), []);
  const onError = React.useCallback(() => setState("failed"), []);
  const url = part.modelUrl ?? null;

  return (
    <ModalFrame open={open} onClose={onClose} title={part.name} size="md" sheet>
      {!url ? (
        <StateCard tone="empty" icon={<Icon icon={CubeIcon} size={24} />} title="No 3D model yet" body={`This part's build made no 3D model, so there is nothing to turn here.${sizeLine(part)}`} />
      ) : state === "failed" ? (
        <StateCard tone="error" icon={<Icon icon={CubeIcon} size={24} />} title="This model couldn't be loaded" body={`Close the viewer and open it again.${sizeLine(part)}`} />
      ) : (
        <div className="flex flex-col gap-[8px]">
          <div className="relative h-[min(540px,60vh)] overflow-hidden rounded-xl border border-solid border-border bg-bg-subtle">
            <PartViewerImpl url={url} apiRef={api} onLoaded={onLoaded} onError={onError} />
            <div role="toolbar" aria-label="3D view" className="absolute right-[12px] top-[12px] flex items-center gap-[2px] rounded-lg border border-solid border-border bg-bg-surface p-[2px]">
              <IconButton size="sm" aria-label="Zoom in" disabled={state !== "ready"} icon={<Icon icon={ZoomInAreaIcon} />} onClick={() => api.current?.zoom(0.8)} />
              <IconButton size="sm" aria-label="Zoom out" disabled={state !== "ready"} icon={<Icon icon={ZoomOutAreaIcon} />} onClick={() => api.current?.zoom(1.25)} />
              <IconButton size="sm" aria-label="Reset the view" disabled={state !== "ready"} icon={<Icon icon={RefreshIcon} />} onClick={() => api.current?.reset()} />
            </div>
          </div>
          <p className="m-0 text-sm leading-sm text-text-secondary">Drag to turn the model.</p>
        </div>
      )}
    </ModalFrame>
  );
}
