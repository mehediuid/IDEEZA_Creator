"use client";

// A board drawn from the draft's own data (B11, B28, B30): its width and height, the colour and
// finish picked on the form, its mounting holes, and one footprint per placement row on the side
// the parts sit on (the other side shows only the through-hole pads, mirrored). Nothing is drawn
// that the record doesn't have: a board with no parts list is a bare board. Colours are tokens
// (the PCB Color swatches, the PCB canvas tokens), so it themes with the app and the board turns
// purple the moment Purple is picked.
//
// `view` turns, flips and zooms it for Component Placement's toolbar; `guides` draws the
// alignment cross; `highlight` rings the footprint of a hovered table row.

import * as React from "react";
import { PCB_COLORS } from "@/lib/manufacturing/catalog";
import { partsSideOf, type BoardSide } from "@/lib/manufacturing/pcb-form";
import type { DraftPart, PcbSpec, PlacementLine } from "@/lib/manufacturing/types";

export type BoardViewState = { zoom: number; rotate: number; flipX: boolean; flipY: boolean };
export const PLAIN_VIEW: BoardViewState = { zoom: 1, rotate: 0, flipX: false, flipY: false };

/** Through-hole parts by their reference: their pads go through to the other side. */
const THT = /^(J|SW|BT|K|PS|H|M)\d/i;

type Shape = { w: number; h: number; body: boolean; pins: "two" | "rows" | "quad" | "line" };

function shapeOf(ref: string): Shape {
  const r = ref.toUpperCase();
  if (/^U\d/.test(r)) return { w: 1, h: 1, body: true, pins: "quad" };
  if (/^(J|SW|BT|K|PS)\d/.test(r)) return { w: 1.1, h: 0.5, body: true, pins: "line" };
  if (/^(Q|D|Y)\d/.test(r)) return { w: 0.55, h: 0.4, body: true, pins: "rows" };
  if (/^(R|C|L|FB)\d/.test(r)) return { w: 0.42, h: 0.2, body: false, pins: "two" };
  return { w: 0.7, h: 0.5, body: true, pins: "rows" };
}

const firstRef = (l: PlacementLine) => (l.designators.split(/[,\s]+/).find(Boolean) ?? "").trim();

const swatchOf = (color: string) => PCB_COLORS.find((c) => c.value === color)?.swatch ?? "var(--color-pcb-substrate)";

export function BoardView({
  part,
  spec,
  side,
  view = PLAIN_VIEW,
  guides = false,
  highlight = null,
  label,
  className,
}: {
  part: Pick<DraftPart, "placement" | "detected">;
  spec: Pick<PcbSpec, "widthMm" | "heightMm" | "color" | "surfaceFinish" | "assembly">;
  side: BoardSide;
  view?: BoardViewState;
  guides?: boolean;
  highlight?: number | null;
  /** The picture's name for assistive tech: "Top side of the board"; empty when it only decorates. */
  label: string;
  className?: string;
}) {
  const W = spec.widthMm > 0 ? spec.widthMm : (part.detected?.widthMm ?? 50);
  const H = spec.heightMm > 0 ? spec.heightMm : (part.detected?.heightMm ?? 50);
  const m = Math.max(W, H) * 0.08;
  const vw = W + 2 * m;
  const vh = H + 2 * m;
  const min = Math.min(W, H);

  const mask = swatchOf(spec.color);
  const light = spec.color === "White" || spec.color === "Yellow";
  const silk = light ? "var(--color-gray-500)" : "var(--color-white)";
  const pad = spec.surfaceFinish === "ENIG" ? "var(--color-yellow-400)" : "var(--color-gray-300)";
  const trace = `color-mix(in srgb, ${mask} 72%, ${light ? "var(--color-black)" : "var(--color-white)"})`;
  const edge = `color-mix(in srgb, ${mask} 70%, var(--color-black))`;

  const lines = (part.placement ?? []).slice(0, 36);
  const partsHere = partsSideOf(spec) === side;
  const mirror = side === "bottom";

  // A grid of cells inside the board, clear of the corner holes.
  const inset = min * 0.14;
  const aw = W - 2 * inset;
  const ah = H - 2 * inset;
  const n = Math.max(1, lines.length);
  const cols = Math.max(1, Math.round(Math.sqrt((n * aw) / ah)));
  const rows = Math.ceil(n / cols);
  const cw = aw / cols;
  const ch = ah / rows;
  const unit = Math.min(cw, ch) * 0.55;
  const spots = lines.map((l, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = m + inset + cw * (c + 0.5);
    return { line: l, ref: firstRef(l), x: mirror ? vw - x : x, y: m + inset + ch * (r + 0.5) };
  });

  const holeR = min * 0.035;
  const holeAt = min * 0.07;
  const holes = [
    [m + holeAt, m + holeAt],
    [m + W - holeAt, m + holeAt],
    [m + holeAt, m + H - holeAt],
    [m + W - holeAt, m + H - holeAt],
  ];

  const cx = vw / 2;
  const cy = vh / 2;
  const sx = (view.flipX ? -1 : 1) * view.zoom;
  const sy = (view.flipY ? -1 : 1) * view.zoom;
  const transform = `translate(${cx} ${cy}) rotate(${view.rotate}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
  const font = Math.max(1.2, unit * 0.32);

  return (
    <svg role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} viewBox={`0 0 ${vw} ${vh}`} preserveAspectRatio="xMidYMid meet" className={className}>
      <g transform={transform}>
        <rect x={m} y={m} width={W} height={H} rx={min * 0.03} style={{ fill: mask, stroke: edge }} strokeWidth={min * 0.008} />
        {partsHere &&
          spots.slice(1).map((s, i) => {
            const a = spots[i];
            return <path key={`t${i}`} d={`M${a.x} ${a.y} H${s.x} V${s.y}`} fill="none" style={{ stroke: trace }} strokeWidth={unit * 0.06} strokeLinejoin="round" />;
          })}
        {holes.map(([x, y], i) => (
          <g key={`h${i}`}>
            <circle cx={x} cy={y} r={holeR * 1.6} style={{ fill: pad }} />
            <circle cx={x} cy={y} r={holeR} style={{ fill: "var(--color-pcb-drill)" }} />
          </g>
        ))}
        {spots.map((s, i) => {
          const shape = shapeOf(s.ref);
          if (!partsHere && !THT.test(s.ref)) return null;
          const w = shape.w * unit;
          const h = shape.h * unit;
          const x = s.x - w / 2;
          const y = s.y - h / 2;
          const p = Math.max(0.3, unit * 0.1);
          const pads: React.ReactNode[] = [];
          if (shape.pins === "two") {
            pads.push(<rect key="a" x={x - p * 0.2} y={y} width={p * 1.4} height={h} style={{ fill: pad }} />, <rect key="b" x={x + w - p * 1.2} y={y} width={p * 1.4} height={h} style={{ fill: pad }} />);
          } else {
            const count = shape.pins === "quad" ? 4 : shape.pins === "line" ? 5 : 2;
            for (let k = 0; k < count; k++) {
              const t = (k + 0.5) / count;
              if (shape.pins === "line") pads.push(<circle key={`l${k}`} cx={x + w * t} cy={s.y} r={p * 0.9} style={{ fill: pad }} />);
              else {
                pads.push(<rect key={`a${k}`} x={x + w * t - p / 2} y={y - p * 1.2} width={p} height={p * 1.2} style={{ fill: pad }} />);
                pads.push(<rect key={`b${k}`} x={x + w * t - p / 2} y={y + h} width={p} height={p * 1.2} style={{ fill: pad }} />);
                if (shape.pins === "quad") {
                  pads.push(<rect key={`c${k}`} x={x - p * 1.2} y={y + h * t - p / 2} width={p * 1.2} height={p} style={{ fill: pad }} />);
                  pads.push(<rect key={`d${k}`} x={x + w} y={y + h * t - p / 2} width={p * 1.2} height={p} style={{ fill: pad }} />);
                }
              }
            }
          }
          if (!partsHere) return <g key={`f${i}`}>{pads}</g>;
          return (
            <g key={`f${i}`}>
              {pads}
              {shape.body && <rect x={x} y={y} width={w} height={h} rx={p * 0.3} style={{ fill: "var(--color-gray-800)" }} />}
              <rect
                x={x - p * 1.6}
                y={y - p * 1.6}
                width={w + p * 3.2}
                height={h + p * 3.2}
                rx={p}
                fill="none"
                style={{ stroke: highlight === i ? "var(--color-border-brand)" : silk }}
                strokeWidth={highlight === i ? p * 0.9 : p * 0.25}
              />
              {unit > 3 && (
                <text
                  x={s.x}
                  y={y + h + p * 1.6 + font}
                  textAnchor="middle"
                  style={{ fill: silk, fontSize: font, fontFamily: "var(--font-family-mono)" }}
                  transform={mirror ? `translate(${2 * s.x} 0) scale(-1 1)` : undefined}
                >
                  {s.ref}
                </text>
              )}
            </g>
          );
        })}
      </g>
      {guides && (
        <g aria-hidden style={{ stroke: "var(--color-border-brand)" }} strokeWidth={min * 0.006} strokeDasharray={`${min * 0.03} ${min * 0.02}`}>
          <line x1={cx} y1={0} x2={cx} y2={vh} />
          <line x1={0} y1={cy} x2={vw} y2={cy} />
        </g>
      )}
    </svg>
  );
}
