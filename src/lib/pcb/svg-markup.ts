// SVG markup as a string, for the drawings the phone shows as pictures (board-svg.ts, sheet-svg.ts). The symbol and
// land drawings live in glyphs.tsx as React elements, shared with the PCB software's canvas; this turns those elements
// into markup without react-dom, so a picture can be drawn anywhere (a phone screen, a node test) and stays the same
// drawing the web shows.
//
// Pure, relative imports only (node:test).

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Text for an SVG text node or attribute value. */
export const escapeXml = esc;

/** SVG attributes that keep their camel case (every other React prop name is written in kebab case). */
const KEEP = new Set([
  "viewBox", "preserveAspectRatio", "patternUnits", "patternContentUnits", "patternTransform", "gradientUnits",
  "gradientTransform", "clipPathUnits", "markerWidth", "markerHeight", "markerUnits", "refX", "refY", "textLength",
  "lengthAdjust", "startOffset", "pathLength",
]);

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function attrName(name: string): string {
  if (name === "className") return "class";
  if (name === "xlinkHref") return "xlink:href";
  return KEEP.has(name) ? name : kebab(name);
}

/** A number as short markup: at most 2 decimals, no trailing zeros. */
export function num(v: number): string {
  if (!Number.isFinite(v)) return "0";
  const r = Math.round(v * 100) / 100;
  return String(Object.is(r, -0) ? 0 : r);
}

function attrValue(v: unknown): string {
  return typeof v === "number" ? num(v) : esc(String(v));
}

/** `{a: 1, b: "x"}` → ` a="1" b="x"` (undefined, null and false are left out). */
export function attrs(props: Record<string, unknown>): string {
  let out = "";
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false || k === "children" || k === "key" || k === "ref") continue;
    if (k.startsWith("on") && typeof v === "function") continue;
    if (k === "style" && typeof v === "object") {
      const css = Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined && x !== null && x !== "")
        .map(([p, x]) => `${kebab(p)}:${typeof x === "number" ? num(x) : String(x)}`)
        .join(";");
      if (css) out += ` style="${esc(css)}"`;
      continue;
    }
    out += ` ${attrName(k)}="${attrValue(v === true ? "" : v)}"`;
  }
  return out;
}

/** One element as markup: `el("rect", {x: 1}, "")` → `<rect x="1"/>`. */
export function el(tag: string, props: Record<string, unknown>, inner = ""): string {
  return inner ? `<${tag}${attrs(props)}>${inner}</${tag}>` : `<${tag}${attrs(props)}/>`;
}

type ElementLike = { type: unknown; props: Record<string, unknown> | null };
const isElement = (n: unknown): n is ElementLike =>
  !!n && typeof n === "object" && "type" in (n as object) && "props" in (n as object);

/** A React element tree (the glyphs: plain SVG tags, fragments) as markup. A function component is called with its
 *  props, so a small wrapper still draws; anything else (hooks, context) is not supported and draws nothing. */
export function markupOf(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string") return esc(node);
  if (typeof node === "number") return num(node);
  if (Array.isArray(node)) return node.map(markupOf).join("");
  if (!isElement(node)) return "";
  const props = node.props ?? {};
  const children = markupOf(props.children);
  if (typeof node.type === "string") return el(node.type, props, children);
  if (typeof node.type === "function") {
    try {
      return markupOf((node.type as (p: Record<string, unknown>) => unknown)(props));
    } catch {
      return "";
    }
  }
  // A fragment (or any other wrapper): its children only.
  return children;
}

/** The design-system values the drawings read, with their dark-theme value: the picture is drawn with the tokens (an
 *  SVG put in the page follows the theme, light or dark) and still reads when it is shown as an image, where the
 *  page's variables don't reach. */
const FALLBACK: Record<string, string> = {
  "--font-family-body": "Manrope, system-ui, sans-serif",
  "--color-text-primary": "#f8fafc",
  "--color-text-secondary": "#cbd5e1",
  "--color-text-tertiary": "#94a3b8",
  "--color-text-on-brand": "#ffffff",
  "--color-bg-surface": "#0c121d",
  "--color-canvas-card": "#1e293b",
  "--color-violet-600": "#7c2db9",
  "--color-schem-draw-line": "#cbd5e1",
  "--color-schem-draw-text": "#f1f5f9",
  "--color-pcb-top-copper": "#ef4444",
  "--color-pcb-bottom-copper": "#3b82f6",
  "--color-pcb-inner1": "#22c55e",
  "--color-pcb-inner2": "#f97316",
  "--color-pcb-silk-top": "#f8fafc",
  "--color-pcb-silk-bottom": "#94a3b8",
  "--color-pcb-drill": "#475569",
  "--color-pcb-outline": "#7c2db9",
  "--color-pcb-substrate": "#14532d",
  "--color-green-400": "#4ade80",
  "--color-draw-line": "#cbd5e1",
  "--color-draw-text": "#f1f5f9",
};

/** Gives every `var(--token)` in the markup its fallback value (a `var()` that already has one is left alone). */
export function withFallbacks(svg: string): string {
  return svg.replace(/var\((--[a-z0-9-]+)\)/g, (m, name: string) => (FALLBACK[name] ? `var(${name}, ${FALLBACK[name]})` : m));
}
