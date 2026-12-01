// Design-system values only on the phone (/m). Owner, 2026-12-01: "use the design system's colours,
// nothing of your own" — then the audit (context/handoff/ds-audit-2026-12-01.md) found colours,
// opacities, layers and motion of our own, and Tailwind's own scale beside the DS's (the DS preset
// only extends Tailwind, so `shadow-sm`, `z-10`, `opacity-50`, `text-white`, `duration-300` still
// work). This keeps them out: a colour is a DS token, an opacity is `--opacity-*`, a layer is a DS
// `z-*` name, a shadow is a DS elevation, motion is a DS duration and easing, a breakpoint is the
// DS's 768 / 1280.
//
// Box sizes up to 96 px (owner 2026-12-01, "Yes, snap them") are a size the DS itself uses: its
// spacing scale, the A01 button heights 36 / 44, the Tag MD height 28 and the icon slot 22 (the DS
// has no size tokens; its own components write these in px). A hairline is the DS border width.
// Pictures, charts and skeletons above 96 px are content sizes and not checked.
// Kept as they are, on purpose: the splash and the onboarding art (CL-009, the owner's design),
// and the drawn phone status bar and home indicator.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";

const SRC = new URL("../../src/", import.meta.url);
const read = (path) => readFileSync(new URL(path, SRC), "utf8");

function filesUnder(dir) {
  const out = [];
  for (const name of readdirSync(new URL(dir, SRC))) {
    const path = `${dir}/${name}`;
    if (statSync(new URL(path, SRC)).isDirectory()) out.push(...filesUnder(path));
    else if (/\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

/** The owner's approved art and the drawn device chrome keep their own values. */
const ART = new Set([
  "components/mobile/account/onboarding.tsx",
  "components/mobile/account/parts.tsx",
  "components/mobile/status-bar.tsx",
  "components/mobile/home-indicator.tsx",
]);

const FILES = [...filesUnder("components/mobile"), ...filesUnder("app/m")].filter((p) => !ART.has(p));

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\w])\/\/.*$/gm, "$1");
}

/** The quoted and template strings in the code: where class names live. */
function classStrings(code) {
  return [...code.matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
}

const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const COLOR_UTIL = "bg|text|border|from|via|to|ring|fill|stroke|outline|divide|placeholder|decoration|shadow|caret|accent";

/** Each rule: a name, and a test over one class string (returns the hits). */
const CLASS_RULES = [
  ["Tailwind palette colour (not the DS's)", new RegExp(String.raw`(?<![\w-])(?:${COLOR_UTIL})-(?:(?:${PALETTE})-\d{2,3}|white|black)(?![\w-])`, "g")],
  ["DS palette shade instead of a meaning token", new RegExp(String.raw`var\(--color-(?:${PALETTE})-\d{2,3}\)`, "g")],
  ["colour with an alpha of our own (bg-x/50)", new RegExp(String.raw`(?<![\w-])(?:${COLOR_UTIL})-[\w-]+\/(?:\d+|\[)`, "g")],
  ["opacity of our own (use --opacity-*)", /(?<![\w-])opacity-(?!0(?![\w.])|100(?![\w.])|\[var\(--opacity-)[\w.[\]-]+/g],
  ["layer of our own (use a DS z name)", /(?<![\w-])-?z-(?:\d+|\[[^\]]*\])/g],
  ["shadow of our own (use a DS elevation)", /(?<![\w-])shadow(?:-(?:sm|md|lg|xl|2xl)|-\[[^\]]*\])?(?![\w-])/g],
  ["glass blur (the DS has fills, no blur)", /(?<![\w-])backdrop-blur(?:-[\w[\]]+)?(?![\w-])/g],
  ["duration or easing of our own", /(?<![\w-])(?:duration-(?:\d+|\[[^\]]*\])|ease-(?:in|out|in-out|linear|\[[^\]]*\]))(?![\w-])/g],
  ["Tailwind type value (not the DS's)", /(?<![\w-])(?:leading-(?:none|tight|snug|normal|loose|\d+)|font-(?:thin|extralight|light|normal|black))(?![\w-])/g],
  ["radius of our own", /(?<![\w-])rounded(?:-[trblse]{1,2})?(?:-\[\d[^\]]*\]|(?![\w-]))/g],
  // The one width below the DS's two: the smallest phones (under 360 px), where a row of four must
  // fold. Any other width is the DS's 768 (md) or 1280 (xl).
  ["breakpoint the DS doesn't have", /(?<![\w-])(?:sm|lg|2xl|max-sm|max-lg|max-2xl|min-\[(?!360px\])[^\]]*\]|max-\[(?!359px\])[^\]]*\]):/g],
];

/** color-mix(…) at a percentage of our own, not calc(var(--opacity-*) * 100%). */
function ownMixes(code) {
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
const DS_SIZES = new Set([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 44, 48, 64, 80, 96]);
/** The DS spacing keys in the preset (n → its token); any other number is Tailwind's own 4 px step. */
const DS_KEYS = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16, 20, 24, 32, 40, 48]);

/** w / h / size / min / max of our own up to 96 px: `h-[56px]`, `size-[38px]`, Tailwind's `h-14`. */
function ownSizes(cls) {
  const hits = [];
  for (const m of cls.matchAll(/(?<![\w-])-?(?:(?:min-|max-)?[wh]|size)-(\[(\d+(?:\.\d+)?)px\]|\d+(?:\.\d+)?)(?![\w.-])/g)) {
    const px = m[2] !== undefined ? Number(m[2]) : DS_KEYS.has(Number(m[1])) ? null : Number(m[1]) * 4;
    if (px !== null && px <= 96 && !DS_SIZES.has(px)) hits.push(m[0]);
  }
  return hits;
}

const RAW_COLOUR = /(?<=[\s"'`(:,[_])(?:#[0-9a-fA-F]{3,8}(?=[\s"'`),;\]_])|rgba?\(\s*\d|hsla?\(\s*\d)/g;

function violations(path) {
  const code = stripComments(read(path));
  const out = [];
  for (const s of classStrings(code)) {
    for (const [name, rx] of CLASS_RULES) for (const m of s.matchAll(rx)) out.push(`${name}: ${m[0]}`);
    for (const h of ownSizes(s)) out.push(`box size the DS doesn't use (or a hairline not as --border-width-1): ${h}`);
    if (/(?<![\w-])(?:transition(?:-[a-z]+|-\[[^\]]+\])?|animate-in|animate-out)(?![\w-])/.test(s) && !/(?<![\w-])transition-none(?![\w-])/.test(s)) {
      if (!/(?<![\w-])duration-(?:instant|fast|normal|slow|slower)(?![\w-])/.test(s)) out.push(`motion without a DS duration: ${s.trim().slice(0, 80)}`);
    }
  }
  for (const h of ownMixes(code)) out.push(`colour mixed at a % of our own: ${h}`);
  for (const m of code.matchAll(RAW_COLOUR)) out.push(`raw colour: ${m[0]}`);
  return out;
}

test("/m uses design-system colours, opacities, layers, shadows, motion, breakpoints and box sizes only", () => {
  const bad = [];
  for (const path of FILES) for (const v of violations(path)) bad.push(`${path}: ${v}`);
  assert.deepEqual(bad, [], `values outside the design system:\n${bad.join("\n")}`);
});

test("the rules catch what they are for", () => {
  const sample = (cls) => CLASS_RULES.some(([, rx]) => new RegExp(rx.source, rx.flags).test(cls));
  for (const cls of ["bg-gray-800", "text-white", "bg-black/50", "opacity-50", "z-10", "-z-10", "shadow-sm", "backdrop-blur-sm", "duration-300", "ease-out", "leading-none", "rounded-[10px]", "lg:flex"]) {
    assert.ok(sample(cls), `${cls} should be caught`);
  }
  for (const cls of ["bg-bg-page", "opacity-0", "opacity-[var(--opacity-muted)]", "z-sticky", "-z-sticky", "shadow-1", "shadow-modal", "duration-fast", "ease-decelerate", "leading-md", "rounded-full", "md:flex", "w-1/2"]) {
    assert.ok(!sample(cls), `${cls} is the DS's own`);
  }
  for (const cls of ["h-[56px]", "min-h-[52px]", "size-[38px]", "w-[88px]", "h-14", "h-[1px]", "size-14"]) assert.equal(ownSizes(cls).length, 1, `${cls} should be caught`);
  for (const cls of ["h-[48px]", "size-[28px]", "min-h-[44px]", "w-[64px]", "h-24", "w-[240px]", "h-full", "w-1/2", "h-[var(--border-width-1)]"]) assert.equal(ownSizes(cls).length, 0, `${cls} is the DS's own`);
  assert.equal(ownMixes("color-mix(in_srgb,var(--color-bg-page)_calc(var(--opacity-muted)*100%),transparent)").length, 0);
  assert.equal(ownMixes("color-mix(in_srgb,var(--color-black)_70%,transparent)").length, 1);
});
