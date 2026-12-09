// One placed object of a drawing as SVG markup, the way the PCB software's canvas places it (placed-objects.tsx
// PlacedGlyph): the object's glyph centred on its point, turned and mirrored as the object says, a designator under a
// small part, a text as one line from its corner. The phone's Schematic and PCB pictures (sheet-svg.ts, board-svg.ts)
// draw every object through here, so the two pictures and the web's canvas place things alike.
//
// Pure, relative imports only (node:test).

import { landFrom, landReach } from "./build-land";
import { GLYPHS, icSymbolGlyph, landGlyph, supplyGlyph, wireLabelGlyph } from "./glyphs";
import { icSymbolOf, leadOf } from "./ic-symbol";
import { el, markupOf, num } from "./svg-markup";
import type { CanvasObject } from "./types";

export const FONT = "var(--font-family-body)";

/** The canvas's text objects: one line, 12 px, from the object's corner (the canvas pads it 2 px down, 6 px in). */
export function textObjectSvg(o: CanvasObject, color: string): string {
  const rot = o.rotation ?? 0;
  return el(
    "text",
    {
      x: num(o.x + 7),
      y: num(o.y + 13),
      fontSize: 12,
      fontFamily: FONT,
      fill: color,
      transform: rot ? `rotate(${num(rot)} ${num(o.x)} ${num(o.y)})` : undefined,
    },
    escapeText(o.text || "Text"),
  );
}

const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A straight run (wire, track, block frame) with round ends. */
export function runSvg(o: CanvasObject, stroke: string, width: number, dash?: string): string {
  return el("line", {
    x1: num(o.x),
    y1: num(o.y),
    x2: num(o.endX ?? o.x),
    y2: num(o.endY ?? o.y),
    stroke,
    strokeWidth: num(width),
    strokeLinecap: "round",
    strokeDasharray: dash,
  });
}

export type GlyphPaint = {
  /** The object's own colour (layer, net or ink): the glyph paints in it. */
  color: string;
  /** The top silkscreen's colour on a board, null while it is hidden: a real land draws its outline and its
   *  designator in it. */
  silk?: string | null;
};

/** Any other placed object: its glyph at its point, as PlacedGlyph draws it. Null for what the canvas draws nothing
 *  for (a symbol's own lead pin). */
export function glyphSvg(o: CanvasObject, paint: GlyphPaint): string | null {
  const sp = (o.props ?? {}) as Record<string, unknown>;
  if (o.kind === "pin" && sp.lead === true) return null;
  const sym = o.kind === "ic" ? icSymbolOf(sp) : null;
  const onWire = o.kind === "net" && (sp.side === "left" || sp.side === "right") ? (sp.side as "left" | "right") : null;
  const land = o.kind === "fpLand" ? landFrom(sp.land) : null;
  const reach = land ? landReach(land) : null;
  const landSilk = paint.silk === undefined ? "var(--color-pcb-silk-top)" : paint.silk;
  const hh = sym ? sym.h / 2 + 2 : reach ? reach.hh + 2 : 24;

  let body: unknown;
  if (sym) body = icSymbolGlyph(sym, o.text, String(sp.value ?? o.comment ?? ""));
  else if (land) body = landGlyph(land, landSilk);
  else if (onWire) body = wireLabelGlyph(o.text ?? "", onWire, typeof sp.size === "number" ? sp.size : undefined);
  else if (o.kind === "vcc5v") body = supplyGlyph(o.text || "+5V");
  else if (o.kind === "via" && sp.gen === "route") {
    // A via the build's routing put in, at its real size (mil → px, 1 mm = 10 px): a copper ring around its drill.
    const outer = (o.width ?? 24) * 0.254;
    const hole = Math.min(outer * 0.7, (o.drill ?? 12) * 0.254);
    return group(o, paint.color, el("circle", { cx: 0, cy: 0, r: num((outer + hole) / 4), stroke: "currentColor", strokeWidth: num((outer - hole) / 2), fill: "none" }));
  } else body = GLYPHS[o.kind] ?? null;

  const inner = body ? markupOf(body) : el("circle", { cx: 0, cy: 0, r: 6, fill: "currentColor" });
  let out = group(o, paint.color, inner);

  // The designator under a small part (a symbol and a net name carry their own words): upright, under the part's
  // box, where the box sits once the part is turned.
  if (o.text && o.kind !== "vcc5v" && !sym && !onWire) {
    const rot = ((o.rotation ?? 0) * Math.PI) / 180;
    const ly = hh - 2;
    const cx = o.x - Math.sin(rot) * ly;
    const cy = o.y + Math.cos(rot) * ly;
    const silk = typeof sp.desig_silk === "string" ? sp.desig_silk : null;
    out += el(
      "text",
      { x: num(cx), y: num(cy + 3.2), textAnchor: "middle", fontSize: 9, fontFamily: FONT, fill: silk ?? (land ? (landSilk ?? paint.color) : paint.color) },
      escapeText(o.text),
    );
  }
  return out;
}

function group(o: CanvasObject, color: string, inner: string): string {
  const sp = (o.props ?? {}) as Record<string, unknown>;
  const rot = o.rotation ?? 0;
  const fx = sp.flipX ? -1 : 1;
  const fy = sp.flipY ? -1 : 1;
  const t = [`translate(${num(o.x)} ${num(o.y)})`];
  if (rot) t.push(`rotate(${num(rot)})`);
  if (fx !== 1 || fy !== 1) t.push(`scale(${fx} ${fy})`);
  return el("g", { transform: t.join(" "), color }, inner);
}

/** How far a placed object reaches from its point, for the picture's frame. */
export function reachOf(o: CanvasObject): { hw: number; hh: number } {
  const sp = (o.props ?? {}) as Record<string, unknown>;
  const sym = o.kind === "ic" ? icSymbolOf(sp) : null;
  if (sym) return { hw: sym.w / 2 + leadOf(sym) + 2, hh: sym.h / 2 + 14 };
  const land = o.kind === "fpLand" ? landFrom(sp.land) : null;
  if (land) {
    const r = landReach(land);
    const turned = Math.abs(Math.sin(((o.rotation ?? 0) * Math.PI) / 180)) > 0.5;
    return turned ? { hw: r.hh + 2, hh: r.hw + 12 } : { hw: r.hw + 2, hh: r.hh + 12 };
  }
  if (o.kind === "text") return { hw: (o.text?.length ?? 4) * 8 + 8, hh: 16 };
  return { hw: 24, hh: 30 };
}
