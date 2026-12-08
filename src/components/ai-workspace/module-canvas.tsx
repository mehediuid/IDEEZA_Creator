"use client";

// The 3D Module in the agent view (owner 2026-12-08, on the dev team's 3D Module: its left tool column out, the rest
// "as recommended"; Materials can be picked — Solid · Glass · Wireframe · Outline; Section not for now; the views as we
// have them). The canvas round the model, in the places the PCB's canvas uses:
//   - the top left: the views (3/4 · Front · Side · Top), each framing the whole model from there, and Materials;
//   - the top right: Edit manually, alone;
//   - the view bar at the bottom centre: Explode, zoom (− % +, the percentage fits the whole model again) and full
//     screen; over it a picked part's bar (its reference, name and material, Add to chat);
//   - the bottom left: the model's facts — its parts, its size and the run's assembly check (fit and power), whose
//     problems each open their card in the conversation, as the tab's warning does; the bottom right: how to pick a part.
// The viewer's own camera column (Home, Fit, +, −) is gone: the views and the zoom do its work. Nothing here is saved:
// a view is how you are looking.

import * as React from "react";
import { Alert02Icon, ArrowDown01Icon, MinusSignIcon, PlusSignIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Divider, IconButton, Menu, Segmented, Slider, buttonVariants } from "@/components/ideeza";
import type { ModelControl } from "@/components/create/model-panel/model-panel";
import type { CameraCommand, ModelLook, ViewPreset } from "@/components/create/model-panel/viewer-types";
import type { Assembly, AssemblyPart } from "@/lib/three/assembly";
import type { IssueRow } from "@/lib/ai-run/status";
import { mm3 } from "@/lib/spec/units";
import { cn } from "@/lib/utils";
import { useBoardCheckLink } from "./part-bar";
import { ZoomFrame } from "./zoom-frame";

const VIEWS: Array<{ value: ViewPreset; label: string }> = [
  { value: "iso", label: "3/4" },
  { value: "front", label: "Front" },
  { value: "side", label: "Side" },
  { value: "top", label: "Top" },
];

/** The Materials menu, in the dev screen's words. */
const LOOKS: Array<{ value: ModelLook; label: string }> = [
  { value: "solid", label: "Solid" },
  { value: "glass", label: "Glass" },
  { value: "wireframe", label: "Wireframe" },
  { value: "outline", label: "Outline" },
];

export function ModuleCanvas({
  assembly,
  productId,
  picked,
  bar,
  start,
  end,
  model,
}: {
  /** The model in view (only the case while the assembly is still being built). */
  assembly: Assembly;
  productId: string;
  /** The part picked on the model, if any. */
  picked: AssemblyPart | null;
  /** What the picked part offers. */
  bar: React.ReactNode;
  /** A quiet mark beside the views (Edited by hand). */
  start?: React.ReactNode;
  /** At the top right: Edit manually. */
  end?: React.ReactNode;
  /** The viewer, driven by this canvas's bars. */
  model: (control: ModelControl) => React.ReactNode;
}) {
  const [explode, setExplode] = React.useState(0);
  const [preset, setPreset] = React.useState<ViewPreset>("iso");
  const [look, setLook] = React.useState<ModelLook>("solid");
  const [camera, setCamera] = React.useState<{ n: number; c: CameraCommand | null }>({ n: 0, c: null });
  const [zoom, setZoom] = React.useState(100);
  const command = (c: CameraCommand) => setCamera((x) => ({ n: x.n + 1, c }));
  const control = React.useMemo<ModelControl>(
    () => ({ explode, preset, look, cameraNonce: camera.n, cameraCommand: camera.c, onZoom: setZoom }),
    [explode, preset, look, camera],
  );
  const explodeId = React.useId();
  const lookName = LOOKS.find((l) => l.value === look)?.label ?? "Solid";

  return (
    <ZoomFrame
      label="the 3D Module"
      zoom={false}
      fill
      wideBar
      start={
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            tone="tint"
            label="View"
            value={preset}
            options={VIEWS}
            onChange={(p) => {
              // Picked again after turning the model: it frames the whole model from there again.
              setPreset(p);
              command("view");
            }}
          />
          <Menu
            label="Materials of the 3D Module"
            items={LOOKS.map((l) => ({ id: l.value, label: l.label, selected: l.value === look, onSelect: () => setLook(l.value) }))}
            trigger={(t) => (
              <button
                type="button"
                {...t}
                aria-label={`Materials: ${lookName}`}
                className={cn(buttonVariants({ hierarchy: "secondary", size: "sm" }), "bg-bg-surface")}
              >
                {look === "solid" ? "Materials" : `Materials · ${lookName}`}
                <Icon icon={ArrowDown01Icon} size={14} />
              </button>
            )}
          />
          {start}
        </div>
      }
      end={end}
      tools={
        <>
          <span id={explodeId} className="pl-3 text-sm leading-sm text-text-secondary">
            Explode
          </span>
          <Slider
            value={explode}
            onValueChange={setExplode}
            min={0}
            max={100}
            valueLabel={(v) => `${v}%`}
            aria-labelledby={explodeId}
            className="mx-3 w-[112px] [@container(max-width:480px)]:w-[72px]"
          />
          <Divider orientation="vertical" className="mx-1" />
          <IconButton size="sm" hierarchy="ghost" aria-label="Zoom out" icon={<Icon icon={MinusSignIcon} />} onClick={() => command("zoom-out")} />
          <Button
            type="button"
            size="sm"
            hierarchy="ghost"
            aria-label={`Zoom ${zoom}%. Fit the model`}
            className="min-w-[48px] tabular-nums"
            onClick={() => command("fit-all")}
          >
            {zoom}%
          </Button>
          <IconButton size="sm" hierarchy="ghost" aria-label="Zoom in" icon={<Icon icon={PlusSignIcon} />} onClick={() => command("zoom-in")} />
        </>
      }
      above={picked ? bar : undefined}
      foot={<ModelFacts assembly={assembly} productId={productId} />}
      side={
        picked ? undefined : (
          <p className="truncate text-sm leading-sm text-text-tertiary">
            {explode > 0 ? "Drag to pan · Click a part to pick it" : "Click a part to pick it"}
          </p>
        )
      }
    >
      {model(control)}
    </ZoomFrame>
  );
}

/** A check's headline: its sentence up to " — ". */
const headOf = (row: IssueRow) => row.problem.split(" — ")[0];

/** The model's facts in quiet words, at the bottom left: its parts, its size, and the run's assembly check (whether its
 *  parts fit the size set and its power covers what it draws). The parts count folds away while the facts share a
 *  narrow line with the view bar (a 1024–1139 px canvas, at 12 px since 2026-12-09) and on a phone; the size and the
 *  check stay. Under 1024 the facts have a line of their own over the bar (ZoomFrame wideBar). */
function ModelFacts({ assembly, productId }: { assembly: Assembly; productId: string }) {
  const link = useBoardCheckLink();
  const rows = link?.issuesOf?.(productId, "assembly") ?? null;
  const parts = assembly.parts.length;
  const s = assembly.size;
  const size = mm3({ l: Math.round(s.l), w: Math.round(s.w), h: Math.round(s.h) });
  const notRun = rows?.find((r) => /not run/.test(r.technical)) ?? null;
  const problems = (rows ?? []).filter((r) => !/not run/.test(r.technical) && (r.state === "open" || r.state === "fixing"));
  const show = (row: IssueRow) => link?.showIssue?.(row);
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm leading-sm text-text-tertiary">
      <p className="truncate [@container(max-width:479px)]:hidden [@container(min-width:1024px)_and_(max-width:1139px)]:hidden">
        {parts} {parts === 1 ? "part" : "parts"}
      </p>
      <span aria-hidden className="[@container(max-width:479px)]:hidden [@container(min-width:1024px)_and_(max-width:1139px)]:hidden">
        ·
      </span>
      <p className="shrink-0 whitespace-nowrap">{size}</p>
      {rows && (
        <>
          <span aria-hidden>·</span>
          {notRun ? (
            <button
              type="button"
              onClick={() => show(notRun)}
              className={cn(buttonVariants({ hierarchy: "ghost", size: "sm" }), "-my-2 whitespace-nowrap text-sm")}
            >
              <Icon icon={Alert02Icon} size={14} className="shrink-0 text-[var(--color-icon-secondary)]" />
              Assembly check: not run yet
            </button>
          ) : problems.length === 0 ? (
            <p className="flex items-center gap-1 whitespace-nowrap">
              <Icon icon={Tick02Icon} size={14} className="text-[var(--color-icon-success)]" />
              Assembly check: no problems
            </p>
          ) : (
            <Menu
              label="What the assembly check found"
              items={problems.map((row) => ({ id: row.key, label: headOf(row), onSelect: () => show(row) }))}
              trigger={(t) => (
                <button
                  type="button"
                  {...t}
                  className={cn(buttonVariants({ hierarchy: "ghost", size: "sm" }), "-my-2 min-w-0 text-sm")}
                >
                  <Icon icon={Alert02Icon} size={14} className="shrink-0 text-[var(--color-icon-warning)]" />
                  <span className="truncate">
                    Assembly check: {problems.length === 1 ? "1 problem" : `${problems.length} problems`}
                  </span>
                </button>
              )}
            />
          )}
        </>
      )}
    </div>
  );
}
