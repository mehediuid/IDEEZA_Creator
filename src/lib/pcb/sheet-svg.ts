// The Schematic as a picture, with no editor (phone AI flow, Screen 8, D19 option A): the sheet the build drew for a
// product's version, as the web's Schematic tab shows it (schem-canvas.tsx + placed-objects.tsx) — the page with its
// design area, grid, zone numbers and violet corner marks, the titled blocks (Connectors · Power · Controller ·
// Peripherals) in their dashed frames, every IC as its real symbol, the supply and ground flags, the wires and the
// net names on them, and the filled title block. The words of the electrical check are the web's (part-of.ts
// sheetFactsOf: the same ERC the Schematic tab runs).
//
// Pure, relative imports only (node:test).

import type { BuildJob, BuildProduct } from "../create/history";
import { textWidthOf } from "./ic-symbol";
import { inScope, sectionsOf, sheetFactsOf } from "./part-of";
import { FONT, glyphSvg, runSvg, textObjectSvg } from "./placed-svg";
import { seededPcbDocOf } from "./seeded-doc";
import { sheetPageOf } from "./sheet-page";
import { el, escapeXml, num, withFallbacks } from "./svg-markup";
import { initialState, type CanvasObject, type PcbState } from "./types";

export type SheetSection = { id: string; label: string; box: { x: number; y: number; w: number; h: number } };

export type SheetPicture = {
  /** Ready SVG markup. Its viewBox is the page: 0 0 width height. */
  svg: string;
  /** The viewBox size, in the SVG's own units. */
  width: number;
  height: number;
  /** The sheet's titled blocks (Connectors · Power · Controller · Peripherals), for Jump to section, in the SVG's
   *  coordinates. */
  sections: SheetSection[];
  parts: number;
  nets: number;
  /** The electrical check's notes in a maker's words; [] = no problems; null = not checked. */
  checkNotes: string[] | null;
};

type Border = PcbState["schemBorder"];
type Field = PcbState["schemTitleFields"][number];
type SheetDoc = {
  objects?: CanvasObject[];
  schemBorder?: Partial<Border>;
  schemTitleShow?: boolean;
  schemTitleFields?: Array<Partial<Field> | null>;
};

/** Where the canvas puts the page's corner. */
const AT = 60;
const RUNS = new Set(["wire", "bus", "track", "dimension", "diffPair", "lengthTune", "polyline", "line", "ratsnest"]);
/** The sheet's own colour per drawing primitive (placed-objects.tsx SCHEM_DRAW_COLOR). */
const DRAW: Record<string, string> = {
  line: "var(--color-schem-draw-line)",
  polyline: "var(--color-schem-draw-line)",
  text: "var(--color-schem-draw-text)",
  note: "var(--color-schem-draw-text)",
};
const INK = "var(--color-text-primary)";

/** The sheet a build drew for this product and version, as a picture; null when the build drew no schematic. */
export function sheetPictureOf(job: BuildJob, product: BuildProduct, version: number): SheetPicture | null {
  const doc = seededPcbDocOf(job, product, version) as SheetDoc | undefined;
  if (!doc?.objects) return null;
  return sheetPictureFrom(doc);
}

/** The picture of a sheet document: its objects, its border and its title fields (over the PCB software's defaults,
 *  as the editor loads them). */
export function sheetPictureFrom(doc: SheetDoc): SheetPicture | null {
  const first = initialState.schematicSheets[0]?.id;
  const objects = (doc.objects ?? []).filter((o) => inScope(o, "schematic") && (o.sheetId ?? first) === first);
  if (!objects.length) return null;
  const border: Border = { ...initialState.schemBorder, ...(doc.schemBorder ?? {}) };
  const fields = fieldsOf(doc.schemTitleFields);
  const page = sheetPageOf(border.size);
  const out: string[] = [];

  out.push(pageSvg(border, page));
  if ((doc.schemTitleShow ?? initialState.schemTitleShow) && border.showTitleBlock) out.push(titleBlockSvg(border, page, fields));

  // Runs first (the canvas's wire layer), then every symbol, flag, label and text over them, in the sheet's order.
  const runs = objects.filter((o) => RUNS.has(o.kind) && o.kind !== "ratsnest");
  out.push(
    el(
      "g",
      { "data-part": "runs" },
      runs
        .map((o) => {
          const sp = (o.props ?? {}) as Record<string, unknown>;
          const own = (o.kind === "line" || o.kind === "polyline") && o.width && o.width > 0 ? o.width : null;
          const width = o.kind === "bus" ? 3 : (own ?? 1.7);
          return runSvg(o, o.color ?? DRAW[o.kind] ?? INK, width, sp.dash ? "6 4" : undefined);
        })
        .join(""),
    ),
  );
  const marks = objects
    .filter((o) => !RUNS.has(o.kind))
    .map((o) => (o.kind === "text" ? textObjectSvg(o, o.color ?? DRAW.text) : glyphSvg(o, { color: o.color ?? INK })))
    .filter((s): s is string => !!s);
  out.push(el("g", { "data-part": "symbols" }, marks.join("")));

  const svg = withFallbacks(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(page.w)} ${num(page.h)}" width="${num(page.w)}" height="${num(page.h)}" font-family="${FONT}">` +
      `<g transform="translate(${-AT} ${-AT})">${out.join("")}</g></svg>`,
  );
  const sections = sectionsOf(objects).map((s) => ({
    id: s.title,
    label: s.title,
    box: { x: s.box.minX - AT, y: s.box.minY - AT, w: s.box.maxX - s.box.minX, h: s.box.maxY - s.box.minY },
  }));
  const facts = sheetFactsOf(objects, "schematic");
  return {
    svg,
    width: page.w,
    height: page.h,
    sections,
    parts: facts.parts,
    nets: facts.nets,
    checkNotes: facts.check ? facts.check.map((i) => i.detail || i.title) : null,
  };
}

/** The title fields as the editor holds them once loaded: its defaults, with what the document says over them. */
function fieldsOf(saved: SheetDoc["schemTitleFields"]): Field[] {
  if (!Array.isArray(saved)) return initialState.schemTitleFields;
  return initialState.schemTitleFields.map((f) => {
    const x = saved.find((it) => !!it && it.key === f.key);
    if (!x) return f;
    return {
      ...f,
      on: typeof x.on === "boolean" ? x.on : f.on,
      valueOn: typeof x.valueOn === "boolean" ? x.valueOn : f.valueOn,
      value: typeof x.value === "string" ? x.value : f.value,
    };
  });
}

const letters = (n: number) => {
  let s = "";
  let x = n;
  do {
    s = String.fromCharCode(65 + (x % 26)) + s;
    x = Math.floor(x / 26) - 1;
  } while (x >= 0);
  return s;
};

/** The page: the design area (the surface with its 24 px grid), the zone numbers and letters, the corner marks. */
function pageSvg(b: Border, page: { w: number; h: number }): string {
  const PAD = 26;
  const l = AT + PAD;
  const t = AT + PAD;
  const w = page.w - PAD * 2;
  const h = page.h - PAD * 2;
  const out: string[] = [];
  out.push(el("rect", { x: l, y: t, width: num(w), height: num(h), rx: 6, fill: "var(--color-bg-surface)" }));
  const grid: string[] = [];
  for (let x = 0; x < w; x += 24) grid.push(`M${num(l + x + 0.5)} ${t}v${num(h)}`);
  for (let y = 0; y < h; y += 24) grid.push(`M${l} ${num(t + y + 0.5)}h${num(w)}`);
  out.push(el("path", { d: grid.join(""), stroke: INK, strokeOpacity: 0.12, strokeWidth: 1, fill: "none" }));

  const stroke = b.color && b.color.trim().toLowerCase() !== "#1e1e1e" ? b.color : INK;
  if (b.show && b.zoneRefOn) {
    const xN = Math.max(1, Math.min(40, parseInt(b.xRegion, 10) || 1));
    const yN = Math.max(1, Math.min(40, parseInt(b.yRegion, 10) || 1));
    const start = b.regionStart.toLowerCase();
    const label = (s: string, x: number, y: number) =>
      el("text", { x: num(x), y: num(y), textAnchor: "middle", fontSize: 11, fill: stroke, fillOpacity: 0.5 }, escapeXml(s));
    for (let i = 0; i < xN; i++) {
      const n = String(start.includes("top") ? i + 1 : xN - i);
      const cx = l + (w / xN) * (i + 0.5);
      out.push(label(n, cx, AT + 14), label(n, cx, AT + page.h - 7));
    }
    for (let i = 0; i < yN; i++) {
      const s = start.includes("left") ? letters(i) : letters(yN - 1 - i);
      const cy = t + (h / yN) * (i + 0.5) + 4;
      out.push(label(s, AT + 9, cy), label(s, AT + page.w - 9, cy));
    }
  }
  if (b.show) {
    // Violet L-marks at the design area's corners: the sheet's edge, in place of a ruled frame.
    const A = 22;
    const R = 6;
    const i = 0.75;
    const r = l + w;
    const bt = t + h;
    const d = [
      `M${l + i} ${t + A}V${t + i + R}a${R} ${R} 0 0 1 ${R} ${-R}H${l + A}`,
      `M${r - A} ${t + i}H${r - i - R}a${R} ${R} 0 0 1 ${R} ${R}V${t + A}`,
      `M${l + i} ${bt - A}V${bt - i - R}a${R} ${R} 0 0 0 ${R} ${R}H${l + A}`,
      `M${r - A} ${bt - i}H${r - i - R}a${R} ${R} 0 0 0 ${R} ${-R}V${bt - A}`,
    ].join("");
    out.push(el("path", { d, stroke: "var(--color-violet-600)", strokeOpacity: 0.78, strokeWidth: 1.5, fill: "none" }));
  }
  return el("g", { "data-part": "page" }, out.join(""));
}

const has = (v: string | undefined) => !!v && v !== "—" && v !== "-";
const valueOf = (fields: Field[], key: string) => {
  const f = fields.find((it) => it.key === key);
  return f && f.on && f.valueOn ? f.value : "";
};
/** Cut a line to fit `max` px at `size`, with an ellipsis. */
const fit = (s: string, size: number, max: number) => {
  if (textWidthOf(s, size) <= max) return s;
  const n = Math.max(1, Math.floor(max / (size * 0.6)) - 1);
  return `${s.slice(0, n).trimEnd()}…`;
};

/** The title block: the sheet's compact corner card — the IDEEZA mark, the title, "Schematic sheet", then every set
 *  field with its label (schem-canvas.tsx TitleBlock). Laid out from estimated text widths, since a picture can't
 *  measure its words. */
function titleBlockSvg(b: Border, page: { w: number; h: number }, fields: Field[]): string {
  const title = valueOf(fields, "title") || "Untitled Board";
  const rows: Array<[string, string]> = [];
  const add = (label: string, v: string) => has(v) && rows.push([label, v]);
  add("Company", valueOf(fields, "company"));
  add("Project", valueOf(fields, "project"));
  add("Author", valueOf(fields, "author"));
  add("Doc No.", valueOf(fields, "docNo"));
  add("Revision", valueOf(fields, "revision"));
  add("Sheet", valueOf(fields, "sheetNo"));
  add("Date", valueOf(fields, "date"));
  if (fields.some((f) => f.key === "sheetSize" && f.on)) rows.push(["Size", `${b.size} ${b.orientation}`]);

  const PX = 10;
  const PY = 6;
  const GAP = 6;
  // Words flow in one text line each (tspans), so they sit at their real widths; only the card's own width is
  // estimated (a picture can't measure its words), a little on the narrow side of the font's average.
  const W = (s: string, size: number) => textWidthOf(s, size) * 0.93;
  const maxInner = Math.min(Math.min(450, page.w - 80), 290) - PX * 2;
  const brand = W("IDEEZA", 10) + 2;
  const kind = W("· Schematic sheet", 10);
  const titleText = fit(title, 12, Math.max(24, maxInner - 14 - brand - kind - GAP * 3));
  const line1 = 14 + GAP + brand + GAP + W(titleText, 12) + GAP + kind;
  const pairs = rows.map(([label, value]) => {
    const v = fit(value, 11, 180);
    return { label, v, w: W(label, 10) + 4 + W(v, 11) };
  });
  const inner = Math.min(maxInner, Math.max(line1, pairs.reduce((s, p, i) => s + p.w + (i ? 10 : 0), 0)));
  // The fields wrap onto as many lines as they need.
  const lines: (typeof pairs)[] = [];
  for (const p of pairs) {
    const last = lines[lines.length - 1];
    const used = last ? last.reduce((s, q, i) => s + q.w + (i ? 10 : 0), 0) : 0;
    if (last && used + 10 + p.w <= inner) last.push(p);
    else lines.push([p]);
  }
  const LINE1 = 15;
  const ROW = 14;
  const height = PY * 2 + LINE1 + (lines.length ? 3 + lines.length * ROW + (lines.length - 1) : 0);
  const width = inner + PX * 2;
  const right = b.drawing.toLowerCase().includes("right");
  const bottom = b.drawing.toLowerCase().includes("bottom");
  const x = right ? AT + page.w - 34 - width : AT + 34;
  const y = bottom ? AT + page.h - 34 - height : AT + 34;

  const out: string[] = [];
  out.push(
    el("rect", { x: num(x + 0.5), y: num(y + 0.5), width: num(width - 1), height: num(height - 1), rx: 6, fill: "var(--color-canvas-card)", stroke: INK, strokeOpacity: 0.5, strokeWidth: 1 }),
  );
  const cy = y + PY + LINE1 / 2;
  out.push(el("circle", { cx: num(x + PX + 7), cy: num(cy), r: 7, fill: "var(--color-violet-600)" }));
  out.push(el("path", { d: "M6 4l14 8-14 8z", transform: `translate(${num(x + PX + 3.5)} ${num(cy - 3.5)}) scale(0.29)`, fill: "var(--color-text-on-brand)" }));
  out.push(
    el(
      "text",
      { x: num(x + PX + 14 + GAP), y: num(cy + 4) },
      el("tspan", { fontSize: 10, fontWeight: 700, letterSpacing: 0.3, fill: "var(--color-violet-600)" }, "IDEEZA") +
        el("tspan", { dx: GAP, fontSize: 12, fontWeight: 700, fill: INK }, escapeXml(titleText)) +
        el("tspan", { dx: GAP, fontSize: 10, fill: "var(--color-text-tertiary)" }, "· Schematic sheet"),
    ),
  );
  lines.forEach((line, i) => {
    const by = y + PY + LINE1 + 3 + i * (ROW + 1) + ROW / 2 + 4;
    const spans = line.map(
      (p, j) =>
        el("tspan", { dx: j ? 10 : undefined, fontSize: 10, fill: "var(--color-text-tertiary)" }, escapeXml(p.label)) +
        el("tspan", { dx: 4, fontSize: 11, fontWeight: 500, fill: "var(--color-text-secondary)" }, escapeXml(p.v)),
    );
    out.push(el("text", { x: num(x + PX), y: num(by) }, spans.join("")));
  });
  return el("g", { "data-part": "title-block" }, out.join(""));
}
