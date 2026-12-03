// The design-system value rules shared by the phone guard (mobile-ds-values) and the web guard
// (web-ds-values). Owner, 2026-12-01: "use the design system's colours, nothing of your own"; the
// audit (context/handoff/ds-audit-2026-12-01.md) found colours, opacities, layers and motion of our
// own, and Tailwind's own scale beside the DS's (the DS preset only extends Tailwind, so
// `shadow-sm`, `z-10`, `opacity-50`, `text-white`, `duration-300` still work).
//
// A colour is a DS token, an opacity is `--opacity-*`, a layer is a DS `z-*` name, a shadow is a DS
// elevation, motion is a DS duration and easing, a breakpoint is the DS's 768 / 1280, a radius and a
// type size are the DS's. Box sizes up to 96 px are a size the DS itself uses: its spacing scale,
// the A01 button heights 36 / 44, the Tag MD height 28 and the icon slot 22 (the DS has no size
// tokens; its own components write these in px). A hairline is the DS border width.
import { readFileSync, readdirSync, statSync } from "node:fs";

export const SRC = new URL("../../src/", import.meta.url);
export const read = (path) => readFileSync(new URL(path, SRC), "utf8");

export function filesUnder(dir) {
  const out = [];
  for (const name of readdirSync(new URL(dir, SRC))) {
    const path = `${dir}/${name}`;
    if (statSync(new URL(path, SRC)).isDirectory()) out.push(...filesUnder(path));
    else if (/\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

export function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\w])\/\/.*$/gm, "$1");
}

/** The quoted and template strings in the code: where class names live. */
export function classStrings(code) {
  return [...code.matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
}

const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const COLOR_UTIL = "bg|text|border|from|via|to|ring|fill|stroke|outline|divide|placeholder|decoration|shadow|caret|accent";

/** The DS type sizes and radii in px (tokens.css), for values written by hand. */
const DS_FONT_PX = new Set([10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 48, 60, 72]);
const DS_RADIUS_PX = new Set([0, 2, 4, 6, 8, 12, 16, 24]);

/** Each rule: a name, and a test over one class string (returns the hits). */
export const CLASS_RULES = [
  ["Tailwind palette colour (not the DS's)", new RegExp(String.raw`(?<![\w-])(?:${COLOR_UTIL})-(?:(?:${PALETTE})-\d{2,3}|white|black)(?![\w-])`, "g")],
  ["DS palette shade instead of a meaning token", new RegExp(String.raw`var\(--color-(?:${PALETTE})-\d{2,3}\)`, "g")],
  ["colour with an alpha of our own (bg-x/50)", new RegExp(String.raw`(?<![\w-])(?:${COLOR_UTIL})-[\w-]+\/(?:\d+|\[)`, "g")],
  ["opacity of our own (use --opacity-*)", /(?<![\w-])opacity-(?!0(?![\w.])|100(?![\w.])|\[var\(--opacity-)[\w.[\]-]+/g],
  // A step from a DS layer (`z-[calc(var(--z-sticky)+1)]`) is the DS's own.
  ["layer of our own (use a DS z name)", /(?<![\w-])-?z-(?:\d+|\[(?!calc\(var\(--z-|var\(--z-)[^\]]*\])/g],
  ["shadow of our own (use a DS elevation)", /(?<![\w-])shadow(?:-(?:sm|md|lg|xl|2xl)|-\[[^\]]*\])?(?![\w-])/g],
  ["glass blur (the DS has fills, no blur)", /(?<![\w-])backdrop-blur(?:-[\w[\]]+)?(?![\w-])/g],
  ["duration or easing of our own", /(?<![\w-])(?:duration-(?:\d+|\[[^\]]*\])|ease-(?:in|out|in-out|linear|\[[^\]]*\]))(?![\w-])/g],
  ["Tailwind type value (not the DS's)", /(?<![\w-])(?:leading-(?:none|tight|snug|normal|loose|\d+)|font-(?:thin|extralight|light|normal|black))(?![\w-])/g],
  ["radius of our own", /(?<![\w-])rounded(?:-[trblse]{1,2})?(?:-\[\d[^\]]*\]|(?![\w-]))/g],
  // The one width below the DS's two: the smallest phones (under 360 px), where a row of four must
  // fold. Any other width is the DS's 768 (md) or 1280 (xl).
  ["breakpoint the DS doesn't have", /(?<![\w-])(?:sm|lg|2xl|max-sm|max-lg|max-2xl|min-\[(?!360px\])[^\]]*\]|max-\[(?!359px\])[^\]]*\]):/g],
];

/** Type and radius written by hand at a value the DS doesn't have: `text-[13px]`, `rounded-[10px]`, `text-base`. */
export function ownTypeAndRadius(cls) {
  const hits = [];
  for (const m of cls.matchAll(/(?<![\w-])text-(?:\[(\d+(?:\.\d+)?)(px|rem|em)\]|(base))(?![\w-])/g)) {
    if (m[3] || m[2] !== "px" || !DS_FONT_PX.has(Number(m[1]))) hits.push(`type size of our own: ${m[0]}`);
  }
  for (const m of cls.matchAll(/(?<![\w-])leading-\[(?!var\()[^\]]+\]/g)) hits.push(`line height of our own: ${m[0]}`);
  for (const m of cls.matchAll(/(?<![\w-])tracking-\[(?!var\()[^\]]+\]/g)) hits.push(`letter spacing of our own: ${m[0]}`);
  for (const m of cls.matchAll(/(?<![\w-])font-\[\d+\]/g)) hits.push(`weight of our own: ${m[0]}`);
  for (const m of cls.matchAll(/(?<![\w-])rounded(?:-[trblse]{1,2})?-\[(\d+(?:\.\d+)?)px\]/g)) {
    if (!DS_RADIUS_PX.has(Number(m[1]))) hits.push(`radius of our own: ${m[0]}`);
  }
  return hits;
}

/** The DS spacing scale in px (tokens.css --spacing-*). */
export const DS_SPACING_PX = new Set([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 32, 40, 48, 64, 80, 96]);
const SPACE_UTIL = "p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|scroll-m[xytrbl]?|scroll-p[xytrbl]?|indent";
const POS_UTIL = "top|left|right|bottom|inset|inset-x|inset-y|start|end|translate-x|translate-y";

/**
 * The DS's own number typed by hand (`p-[16px]` is `p-8`, `rounded-[8px]` is `rounded-lg`,
 * `text-[14px]` is `text-md`, `border-[2px]` is `border-2`), so it wouldn't follow the DS's phone
 * values; and spacing up to 96 px the DS doesn't have (`gap-[22px]`).
 */
export function handTyped(cls) {
  const hits = [];
  const rx = new RegExp(String.raw`(?<![\w\-\[])-?(${SPACE_UTIL}|${POS_UTIL})-\[-?(\d+(?:\.\d+)?)px\](?![\w-])`, "g");
  for (const m of cls.matchAll(rx)) {
    const px = Number(m[2]);
    // Positions, translates and pull-backs (negative margins, scroll margins) are offsets measured
    // against fixed boxes: from 20 px up the spacing tokens shrink under 768 px and the boxes don't,
    // so those stay in px. Under 20 px the tokens never change, so the name is the same number.
    const offset = new RegExp(String.raw`^(?:${POS_UTIL}|scroll-m[xytrbl]?)$`).test(m[1]) || /^-|\[-/.test(m[0]);
    if (offset && px >= 20) continue;
    if (DS_SPACING_PX.has(px)) hits.push(`DS spacing typed by hand: ${m[0]}`);
    else if (!offset && px <= 96) hits.push(`spacing the DS doesn't have: ${m[0]}`);
  }
  for (const m of cls.matchAll(/(?<![\w-])rounded(?:-[trblse]{1,2})?-\[(\d+(?:\.\d+)?)px\]/g)) if (DS_RADIUS_PX.has(Number(m[1]))) hits.push(`DS radius typed by hand: ${m[0]}`);
  for (const m of cls.matchAll(/(?<![\w-])text-\[(\d+(?:\.\d+)?)px\]/g)) if (DS_FONT_PX.has(Number(m[1]))) hits.push(`DS type size typed by hand: ${m[0]}`);
  for (const m of cls.matchAll(/(?<![\w-])(?:border(?:-[trblxyse])?|ring|outline|ring-offset|outline-offset|divide-[xy])-\[(\d+(?:\.\d+)?)px\]/g)) {
    if ([1, 1.5, 2, 3, 4].includes(Number(m[1]))) hits.push(`DS line width typed by hand: ${m[0]}`);
  }
  return hits;
}

/** Icon sizes: the A01 slots 14–24, the banner glyph 12 and the M48 state badge icon 32. */
export const DS_ICON_PX = new Set([12, 14, 16, 18, 20, 22, 24, 32]);
export function ownIconSizes(code) {
  const hits = [];
  for (const m of code.matchAll(/<(?:Icon|HugeiconsIcon|[A-Z]\w*Icon)\b(?:[^<>]|=>)*?\bsize=\{(\d+)\}/gs)) {
    if (!DS_ICON_PX.has(Number(m[1]))) hits.push(`icon size the DS doesn't have: ${m[1]}`);
  }
  return hits;
}

/** Spacing written as a number inside `style={{ … }}`: a DS token by name instead. */
export function inlineSpacing(code) {
  const hits = [];
  for (const m of code.matchAll(/style=\{\{/g)) {
    let depth = 0;
    let end = m.index;
    for (let j = m.index + 6; j < code.length; j++) {
      if (code[j] === "{") depth++;
      else if (code[j] === "}" && --depth === 0) {
        end = j;
        break;
      }
    }
    const body = code.slice(m.index, end + 1);
    for (const h of body.matchAll(/\b(?:padding|margin)(?:Top|Right|Bottom|Left|Inline|Block|InlineStart|InlineEnd)?\s*:\s*(?:(\d+(?:\.\d+)?)(?![\d.\w])|["'`](\d+(?:\.\d+)?)px["'`])|\b(?:gap|rowGap|columnGap)\s*:\s*(?:(\d+(?:\.\d+)?)(?![\d.\w])|["'`](\d+(?:\.\d+)?)px["'`])/g)) {
      const px = Number(h[1] ?? h[2] ?? h[3] ?? h[4]);
      if (px > 0 && px <= 96) hits.push(`inline spacing not by name: ${h[0]}`);
    }
  }
  return hits;
}

/** color-mix(…) at a percentage of our own, not calc(var(--opacity-*) * 100%). */
export function ownMixes(code) {
  const hits = [];
  for (const m of code.matchAll(/color-mix\(/g)) {
    let depth = 0;
    let end = m.index;
    for (let i = m.index; i < code.length; i++) {
      if (code[i] === "(") depth++;
      else if (code[i] === ")" && --depth === 0) {
        end = i;
        break;
      }
    }
    const body = code.slice(m.index, end + 1).replace(/calc\(\s*var\(--opacity-[\w-]+\)\s*\*\s*100%\s*\)/g, "");
    if (/\d%/.test(body)) hits.push(body.slice(0, 80));
  }
  return hits;
}

/** The sizes the DS uses for a box: spacing scale + A01 36 / 44 + Tag MD 28 + icon slot 22. */
export const DS_SIZES = new Set([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 44, 48, 64, 80, 96]);
/** The DS spacing keys in the preset (n → its token); any other number is Tailwind's own 4 px step. */
export const DS_KEYS = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16, 20, 24, 32, 40, 48]);

/** w / h / size / min / max of our own up to 96 px: `h-[56px]`, `size-[38px]`, Tailwind's `h-14`. */
export function ownSizes(cls) {
  const hits = [];
  for (const m of cls.matchAll(/(?<![\w-])-?(?:(?:min-|max-)?[wh]|size)-(\[(\d+(?:\.\d+)?)px\]|\d+(?:\.\d+)?)(?![\w.-])/g)) {
    const px = m[2] !== undefined ? Number(m[2]) : DS_KEYS.has(Number(m[1])) ? null : Number(m[1]) * 4;
    if (px !== null && px <= 96 && !DS_SIZES.has(px)) hits.push(m[0]);
  }
  return hits;
}

/**
 * Inline style values of our own (`style={{ zIndex: 50, fontSize: 13, opacity: 0.5 }}`): a layer,
 * opacity, shadow, type size, weight, line height or radius that isn't a DS token.
 */
export function ownInlineStyles(code) {
  const hits = [];
  const rules = [
    [/\bzIndex:\s*-?\d+/g, "layer of our own"],
    [/\bopacity:\s*(?!0(?![.\d])|1(?![.\d]))[\d.]+/g, "opacity of our own"],
    [/\b(?:boxShadow|textShadow|filter|backdropFilter):\s*["'`](?![^"'`]*var\(--(?:elevation|shadow))(?!none["'`])[^"'`]+/g, "shadow or filter of our own"],
    [/\bfontWeight:\s*(?!400\b|500\b|600\b|700\b|800\b)\d+/g, "weight of our own"],
    [/\blineHeight:\s*(?:[\d.]+(?![\d.]*px)|["'`][\d.]+["'`])/g, "line height of our own"],
    [/\btransition:\s*["'`][^"'`]*\d+m?s/g, "duration of our own"],
  ];
  for (const [rx, name] of rules) for (const m of code.matchAll(rx)) hits.push(`${name}: ${m[0]}`);
  for (const m of code.matchAll(/\bfontSize:\s*(?:(\d+(?:\.\d+)?)(?![\d.])|["'`](\d+(?:\.\d+)?)(px|rem|em)["'`])/g)) {
    const px = m[1] ?? m[2];
    if ((m[3] && m[3] !== "px") || !DS_FONT_PX.has(Number(px))) hits.push(`type size of our own: ${m[0]}`);
  }
  for (const m of code.matchAll(/\bborderRadius:\s*(?:(\d+(?:\.\d+)?)(?![\d.%])|["'`](\d+(?:\.\d+)?)px["'`])/g)) {
    if (!DS_RADIUS_PX.has(Number(m[1] ?? m[2]))) hits.push(`radius of our own: ${m[0]}`);
  }
  return hits;
}

export const RAW_COLOUR = /(?<=[\s"'`(:,[_])(?:#[0-9a-fA-F]{3,8}(?=[\s"'`),;\]_])|rgba?\(\s*\d|hsla?\(\s*\d)/g;

/** Every value of our own in one file. `web` adds the checks the phone needed no rule for. */
export function violations(path, { web = false } = {}) {
  const code = stripComments(read(path));
  const out = [];
  for (const s of classStrings(code)) {
    for (const [name, rx] of CLASS_RULES) for (const m of s.matchAll(rx)) out.push(`${name}: ${m[0]}`);
    for (const h of ownSizes(s)) out.push(`box size the DS doesn't use (or a hairline not as --border-width-1): ${h}`);
    out.push(...handTyped(s));
    if (web) out.push(...ownTypeAndRadius(s));
    // A bare `transition` / `animate-in` runs on the preset's DEFAULT, the DS interaction duration
    // and standard easing (tailwind-preset.ts), so it needs no duration of its own.
  }
  for (const h of ownMixes(code)) out.push(`colour mixed at a % of our own: ${h}`);
  for (const m of code.matchAll(RAW_COLOUR)) out.push(`raw colour: ${m[0]}`);
  if (web) out.push(...ownInlineStyles(code));
  if (path.endsWith(".tsx")) out.push(...ownIconSizes(code));
  out.push(...inlineSpacing(code));
  return out;
}
