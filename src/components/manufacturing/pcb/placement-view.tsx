"use client";

// Assembly Details › Component Placement (B30): the toolbar over the board and the placement table
// beside it, both from the draft part's placement and the form's assembly side.
// Toolbar, left to right as drawn: Download (the side's placement as a CSV), Undo, Redo (the view's
// own steps), Zoom In, Zoom Out, View details (greyed, says why), Fit all in window, Alignment
// Indicator (the centre cross), Rotate Right, Flip Up and Down, Rotate Left, Flip Left and Right,
// the angle the rotate buttons turn by, 2D · 3D (3D greyed, says why), then Top · Bottom. Nothing
// here changes the project: it is a way to look at the placement before it goes out.
// Hovering a table row rings its footprint on the board.

import * as React from "react";
import {
  CrosshairIcon,
  Download04Icon,
  FitToScreenIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  Redo02Icon,
  RotateLeft01Icon,
  RotateRight01Icon,
  SearchAreaIcon,
  Undo02Icon,
  ZoomInAreaIcon,
  ZoomOutAreaIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton, Segmented, SelectMenu, StateCard } from "@/components/ideeza";
import { placementCsv, placementFileName, placementOn, type BoardSide } from "@/lib/manufacturing/pcb-form";
import type { DraftPart, PcbSpec } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { BoardView, PLAIN_VIEW, type BoardViewState } from "./board-view";
import { Hint } from "./fields";

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 4;
const ANGLES = [90, 45, 15];

function Tool({ label, icon, onClick, off, why, pressed }: { label: string; icon: typeof Undo02Icon; onClick?: () => void; off?: boolean; why?: string; pressed?: boolean }) {
  const button = (
    <IconButton
      size="sm"
      aria-label={label}
      aria-pressed={pressed}
      aria-disabled={off || undefined}
      onClick={off ? undefined : onClick}
      icon={<Icon icon={icon} size={16} />}
      className={cn(
        "[@media(pointer:coarse)]:size-[var(--touch-min)]",
        off && "cursor-not-allowed text-text-disabled hover:bg-transparent",
        pressed && "bg-bg-brand-subtle text-text-brand",
      )}
    />
  );
  return <Hint text={why ?? label}>{button}</Hint>;
}

const Divider = () => <span aria-hidden className="mx-[2px] h-[20px] w-px bg-border" />;

export function PlacementView({ part, spec }: { part: Pick<DraftPart, "name" | "placement" | "detected">; spec: PcbSpec }) {
  const [side, setSide] = React.useState<BoardSide>(spec.assembly?.side === "Bottom Side" ? "bottom" : "top");
  const [past, setPast] = React.useState<BoardViewState[]>([]);
  const [future, setFuture] = React.useState<BoardViewState[]>([]);
  const [view, setView] = React.useState<BoardViewState>(PLAIN_VIEW);
  const [angle, setAngle] = React.useState(ANGLES[0]);
  const [guides, setGuides] = React.useState(false);
  const [hover, setHover] = React.useState<number | null>(null);

  const lines = placementOn(part, spec, side);
  const all = part.placement ?? [];

  const change = (next: BoardViewState) => {
    setPast((p) => [...p, view]);
    setFuture([]);
    setView(next);
  };
  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setFuture([view, ...future]);
    setView(prev);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast([...past, view]);
    setView(next);
  };
  const zoom = (f: number) => change({ ...view, zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(view.zoom * f * 100) / 100)) });
  const turn = (deg: number) => change({ ...view, rotate: (((view.rotate + deg) % 360) + 360) % 360 });

  const download = () => {
    const blob = new Blob([placementCsv(lines, side)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = placementFileName(part.name, side);
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const designatorHead = side === "top" ? "Top Designator" : "Bottom Designator";
  const empty = all.length === 0;

  return (
    <div className="flex flex-col gap-[16px] [@container(min-width:720px)]:flex-row [@container(min-width:720px)]:items-start">
      <div className="flex min-w-0 flex-col gap-[12px] [@container(min-width:720px)]:basis-[60%]">
        <div className="flex flex-wrap items-center justify-between gap-[8px]">
          <div role="toolbar" aria-label="Placement view" className="flex flex-wrap items-center gap-[2px]">
            <Tool label="Download" icon={Download04Icon} onClick={download} off={!lines.length} why={lines.length ? "Download the placement (CSV)" : "No parts on this side to download"} />
            <Tool label="Undo" icon={Undo02Icon} onClick={undo} off={!past.length} why={past.length ? "Undo" : "Nothing to undo"} />
            <Tool label="Redo" icon={Redo02Icon} onClick={redo} off={!future.length} why={future.length ? "Redo" : "Nothing to redo"} />
            <Divider />
            <Tool label="Zoom In" icon={ZoomInAreaIcon} onClick={() => zoom(1.25)} off={view.zoom >= ZOOM_MAX} />
            <Tool label="Zoom Out" icon={ZoomOutAreaIcon} onClick={() => zoom(0.8)} off={view.zoom <= ZOOM_MIN} />
            <Tool label="View details" icon={SearchAreaIcon} off why="Part details aren't available in this view yet" />
            <Tool label="Fit all in window" icon={FitToScreenIcon} onClick={() => change({ ...view, zoom: 1 })} off={view.zoom === 1} why="Fit all in window" />
            <Divider />
            <Tool label="Alignment Indicator" icon={CrosshairIcon} pressed={guides} onClick={() => setGuides(!guides)} />
            <Tool label="Rotate Right" icon={RotateRight01Icon} onClick={() => turn(angle)} />
            <Tool label="Flip Up and Down" icon={FlipVerticalIcon} onClick={() => change({ ...view, flipY: !view.flipY })} />
            <Tool label="Rotate Left" icon={RotateLeft01Icon} onClick={() => turn(-angle)} />
            <Tool label="Flip Left and Right" icon={FlipHorizontalIcon} onClick={() => change({ ...view, flipX: !view.flipX })} />
            <SelectMenu
              ariaLabel="Rotate by"
              placeholder="Angle"
              value={String(angle)}
              onChange={(v) => setAngle(Number(v))}
              options={ANGLES.map((a) => ({ value: String(a), label: `${a} °` }))}
              className="w-[92px]"
            />
            <Hint text="3D view isn't available yet">
              <Segmented
                size="sm"
                label="View"
                value="2d"
                onChange={() => undefined}
                options={[
                  { value: "2d", label: "2D" },
                  { value: "3d", label: "3D", disabled: true },
                ]}
                className="ml-[4px]"
              />
            </Hint>
          </div>
          <Segmented
            size="sm"
            label="Board side"
            value={side}
            onChange={(v) => {
              setSide(v);
              setHover(null);
            }}
            options={[
              { value: "top", label: "Top" },
              { value: "bottom", label: "Bottom" },
            ]}
          />
        </div>
        <div className="flex aspect-[4/3] max-h-[420px] items-center justify-center overflow-hidden rounded-xl border border-solid border-border bg-bg-subtle p-[16px]">
          <BoardView
            part={part}
            spec={spec}
            side={side}
            view={view}
            guides={guides}
            highlight={hover}
            label={`${side === "top" ? "Top" : "Bottom"} side of the board, turned ${view.rotate}°${view.zoom !== 1 ? `, zoom ${Math.round(view.zoom * 100)}%` : ""}`}
            className="block size-full"
          />
        </div>
      </div>

      <div className="min-w-0 [@container(min-width:720px)]:basis-[40%]">
        {empty ? (
          <StateCard tone="empty" icon={<Icon icon={SearchAreaIcon} size={24} />} title="No placement yet" body="This board's build has no parts list, so there is nothing to place." />
        ) : lines.length === 0 ? (
          <StateCard
            tone="empty"
            icon={<Icon icon={SearchAreaIcon} size={24} />}
            title={`No parts on the ${side} side`}
            body={`The parts are assembled on the ${side === "top" ? "bottom" : "top"} side (Assembly Side).`}
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-solid border-border">
            <table className="hidden w-full border-collapse text-left [@container(min-width:480px)]:table">
              <thead className="bg-bg-subtle">
                <tr>
                  {[designatorHead, "Part Name", "Comment", "Footprint"].map((h) => (
                    <th key={h} scope="col" className="px-[12px] py-[10px] text-sm font-medium leading-sm text-text-secondary">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr
                    key={`${l.designators}-${i}`}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    className={cn("border-t border-solid border-border-subtle", hover === i && "bg-bg-subtle")}
                  >
                    <td className="max-w-[160px] px-[12px] py-[10px] text-md leading-md text-text-primary [overflow-wrap:anywhere]">{l.designators}</td>
                    <td className="px-[12px] py-[10px] text-md leading-md text-text-primary">{l.partName}</td>
                    <td className="px-[12px] py-[10px] text-md leading-md text-text-secondary">{l.comment ?? ""}</td>
                    <td className="px-[12px] py-[10px] text-md leading-md text-text-secondary">{l.footprint ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="m-0 flex list-none flex-col divide-y divide-border-subtle p-0 [@container(min-width:480px)]:hidden">
              {lines.map((l, i) => (
                <li key={`${l.designators}-${i}`} className="flex flex-col gap-[2px] px-[12px] py-[10px]">
                  <span className="text-md font-medium leading-md text-text-primary">{l.partName}</span>
                  <span className="text-sm leading-sm text-text-secondary [overflow-wrap:anywhere]">
                    {designatorHead}: {l.designators}
                  </span>
                  {(l.comment || l.footprint) && <span className="text-sm leading-sm text-text-secondary">{[l.comment, l.footprint].filter(Boolean).join(" · ")}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
