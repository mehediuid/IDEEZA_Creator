// Design-system values only on the web (app screens, DS components and the website pages). Owner, 2026-12-02: after the phone was cleaned
// (mobile-ds-values.test.mjs), "web a eto somossa keno?" → "অ্যাপের স্ক্রিন আগে" — the app's own
// screens first. Same rules as the phone (ds-values-rules.mjs), plus the ones the phone needed no
// rule for: type sizes, line heights, letter spacing and radii written by hand, and inline style
// values (zIndex, opacity, shadows, fontSize, lineHeight, transitions).
//
// Not checked here, on purpose:
// - the phone (/m), which has its own guard;
// - drawing and data: the PCB, 3D, Blockly, canvas and map files, src/lib, and the files below
//   whose colours are what they draw (a board, wires, footprints, a video's scenes).
// Container queries (`[@container(...)]`) measure a component, not the screen, so they are not
// breakpoints and are not checked.
import { test } from "node:test";
import assert from "node:assert/strict";
import { filesUnder, handTyped, inlineSpacing, ownIconSizes, ownInlineStyles, ownTypeAndRadius, violations } from "./ds-values-rules.mjs";

const PHONE = /^(?:components\/mobile\/|app\/m\/)/;
const DRAWING_AREAS = /^(?:components\/(?:pcb|3d)\/|app\/(?:pcb|3d)\/|components\/code\/blockly|components\/network\/map-canvas|components\/auth\/auth-stage-3d)/;

/** Files that draw: their colours are the thing drawn, not screen design. */
const DRAWING = new Set([
  "components/assembly/assembly-props.tsx", // wire colours
  "components/assembly/assembly-store.tsx", // wire colours
  "components/manufacturing/pcb/board-view.tsx", // the board: mask, silk, copper
  "components/create/model-panel/model-overlays.tsx", // the ground ellipse under the 3D model
  "components/innovations/comments/comment-dom.ts", // a white canvas fill under a PNG made into a JPEG
  "components/freelance/profile/reviews.tsx", // one avatar colour per client (the DS Avatar takes a palette colour)
  "components/video-jobs/project-video-dialog.tsx", // one fill per product in the video's timeline strip
  "components/hackathons/particle-hologram.tsx", // WebGL: its uniforms read DS colours, the hexes are only their fallbacks
]);

const isDrawing = (p) => DRAWING_AREAS.test(p) || /3d|canvas/i.test(p.split("/").pop()) || DRAWING.has(p);

const FILES = [...filesUnder("components"), ...filesUnder("app")].filter(
  (p) => !PHONE.test(p) && !isDrawing(p),
);

/**
 * The website pages' art keeps a few values the DS has no token for (owner 2026-12-02, "sob thik
 * koro": every value is DS except these, each built from DS colours where it has a colour).
 */
const ART = [
  {
    files: ["components/hackathons/hero.tsx", "components/hackathons/hero-showcase.tsx", "components/hackathons/prizes.tsx", "components/landing/creator-community.tsx", "components/landing/ecosystem.tsx", "components/landing/hero.tsx", "components/landing/footer.tsx"],
    hit: /^shadow of our own \(use a DS elevation\): shadow-\[(?=.*var\(--color-)[^#]*\]$/,
    why: "violet glows and inner card / prompt pill glows from DS colours at DS opacities; the DS has no glow elevation",
  },
  { files: ["components/landing/backed-by.tsx", "components/landing/manufacturing.tsx"], hit: /^box size/, why: "exported art pieces (chip, pins, chart marks, hatch and ring art) placed as one picture" },
  { files: ["components/landing/final-cta.tsx"], hit: /^DS palette shade/, why: "four cursor tags, each its own colour to match its cursor drawing" },
  { files: ["components/hackathons/hero.tsx"], hit: /^raw colour: #ffffff$/, why: "the stars canvas fill" },
  {
    files: ["components/admin/dashboard/charts.tsx"],
    hit: /^DS palette shade instead of a meaning token: var\(--color-(?:teal-600|blue-500|orange-600|violet-300)\)$/,
    why: "the Super Admin charts' series after the brand, one colour each in a fixed order, checked for colour-blind readers on both themes; the DS has no chart palette (owner 2026-12-13: the DS stays as it is)",
  },
];
const isArt = (path, v) => ART.some((a) => a.files.includes(path) && a.hit.test(v));

test("web screens use design-system values only", () => {
  const bad = [];
  for (const path of FILES) for (const v of violations(path, { web: true })) if (!isArt(path, v)) bad.push(`${path}: ${v}`);
  assert.deepEqual(bad, [], `values outside the design system:\n${bad.join("\n")}`);
});

test("the web rules catch what they are for", () => {
  for (const cls of ["text-[13px]", "text-base", "leading-[1.7]", "tracking-[0.02em]", "font-[550]", "rounded-[10px]"]) {
    assert.ok(ownTypeAndRadius(cls).length > 0, `${cls} should be caught`);
  }
  for (const cls of ["text-sm", "text-[length:var(--font-size-md)]", "leading-[var(--line-height-sm)]", "tracking-wide", "rounded-lg", "text-[12px]"]) {
    assert.equal(ownTypeAndRadius(cls).length, 0, `${cls} is the DS's own`);
  }
  // The DS's own number typed by hand, and spacing the DS doesn't have.
  for (const cls of ["p-[16px]", "-mt-[8px]", "gap-[22px]", "top-[8px]", "rounded-[8px]", "text-[12px]", "border-[2px]", "ring-[1.5px]"]) {
    assert.equal(handTyped(cls).length, 1, `${cls} should be caught`);
  }
  for (const cls of ["p-8", "-mt-4", "gap-[var(--spacing-9)]", "top-[13px]", "bottom-[20px]", "translate-y-[64px]", "-mt-[24px]", "rounded-lg", "text-sm", "border-2", "w-[16px]", "pt-[120px]"]) {
    assert.equal(handTyped(cls).length, 0, `${cls} is fine`);
  }
  assert.equal(ownIconSizes("<Icon icon={X} size={28} />").length, 1);
  assert.equal(ownIconSizes("<Icon\n  icon={X}\n  size={32}\n/>").length, 0);
  assert.equal(inlineSpacing("<div style={{ padding: 16, gap: \"8px\" }} />").length, 2);
  assert.equal(inlineSpacing("<div style={{ padding: \"var(--spacing-8)\", top: 8 }} />").length, 0);
  const caught = ["{ zIndex: 60 }", "{ opacity: 0.45 }", "{ fontSize: 13 }", "{ lineHeight: 1.45 }", "{ boxShadow: \"0 4px 8px rgba(0,0,0,.2)\" }", "{ transition: \"background .12s\" }", "{ borderRadius: 7 }"];
  for (const s of caught) assert.equal(ownInlineStyles(s).length, 1, `${s} should be caught`);
  const fine = ["{ zIndex: \"var(--z-dropdown)\" }", "{ opacity: \"var(--opacity-muted)\" }", "{ opacity: 0 }", "{ fontSize: 14 }", "{ fontSize: \"var(--font-size-sm)\" }", "{ lineHeight: \"var(--line-height-sm)\" }", "{ boxShadow: \"var(--elevation-2)\" }", "{ borderRadius: 8 }"];
  for (const s of fine) assert.equal(ownInlineStyles(s).length, 0, `${s} is the DS's own`);
});
