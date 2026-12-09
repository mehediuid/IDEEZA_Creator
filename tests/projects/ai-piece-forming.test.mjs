// FORM (owner 2026-12-08, on the Schematic tab's "Building the Schematic" box: "this loading screen is so bad it isn't
// worth looking at; Schematic, PCB, 3D — every tab has the same style. Fix it."). A piece on its way is no longer a
// box: the canvas itself, the piece taking shape on its dot grid, each piece in its own way (piece-forming.tsx).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("FORM-1: a piece on its way fills the canvas with the piece taking shape, no box and no generic spinner", () => {
  const view = read("src/components/ai-workspace/product-view.tsx");
  const start = view.indexOf("function PieceNotReady(");
  const body = view.slice(start, view.indexOf("function ReadyPiece(", start));
  assert.match(body, /<PieceForming kind=\{item\.kind\} progress=\{item\.progress\} state=\{state\} stage=\{stage\} words=\{words\} \/>/);
  assert.doesNotMatch(body, /rounded-xl border border-solid border-border bg-bg-subtle p-10/, "the old box is gone");
  assert.doesNotMatch(body, /<Spinner|<ProgressBar|ITEM_SUBTITLES/, "the drawing is the progress: no spinner, no second bar");
  assert.match(body, /role: "progressbar", "aria-label": title, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": pct/);
  // Its words: the tab's own name, how far, what it is doing; stopped and failed keep their sentences.
  assert.match(body, /`Building the \$\{name\}`/);
  assert.match(body, /· \{pct\} %/);
  assert.match(body, /PIECE_DOING\[item\.kind\]/);
  assert.match(body, /"You stopped it\. Say continue in the conversation to carry on\."/);
  assert.match(body, /"The other pieces aren't affected\. Trying again uses no more credits\."/);
  assert.match(body, />\s*Try again\s*<\/Button>/);
  // Edge to edge: a piece that isn't ready fills its panel (no gutter box round it).
  assert.match(view, /if \(status && status !== "ready"\) return true;/);
  // The picture on its way is the same language: the drawing cards' dot field, no box, no spinner.
  const concept = view.slice(view.indexOf("function ConceptWaiting("), view.indexOf("function PiecePanel("));
  assert.match(concept, /<DotField around=\{words\} rest=\{failed\} \/>/);
  assert.doesNotMatch(concept, /<Spinner/);
});

test("FORM-2: every piece takes shape its own way, in the design system's colours, still when stopped or reduced", () => {
  const src = read("src/components/ai-workspace/piece-forming.tsx");
  // Its own drawing for each tab: Schematic, PCB, BOM and Firmware drawn stroke by stroke; the 3D Module printed.
  assert.match(src, /wiring: \{ strokes: SCHEMATIC, pen: "dot" \}/);
  assert.match(src, /pcb: \{ strokes: PCB, pen: "dot" \}/);
  assert.match(src, /parts: \{ strokes: BOM, pen: "dot" \}/);
  assert.match(src, /code: \{ strokes: FIRMWARE, pen: "caret" \}/);
  assert.match(src, /function drawModule\(/);
  for (const k of ["wiring", "pcb", '"3d"', "assembly", "parts", "code"]) assert.match(src, new RegExp(`\\n  ${k}: "[A-Z][^"]+\\."`), k);
  // DS values only, read live so the theme switch reaches it.
  for (const v of ["--color-border-strong", "--color-icon-disabled", "--color-icon-default", "--color-icon-brand", "--border-width-1", "--border-width-2", "--opacity-muted"])
    assert.ok(src.includes(`"${v}"`), v);
  assert.doesNotMatch(src, /#[0-9a-f]{3,6}\b|rgba?\(/i, "no colour of its own");
  assert.match(src, /attributeFilter: \["class", "data-theme", "style"\]/);
  // Still when it isn't building or the maker asked for less motion; eased toward the build's progress otherwise.
  assert.match(src, /const still = \(\) => reduced\.matches \|\| live\.current\.state !== "building";/);
  assert.match(src, /shown = target < shown - 1 \? target : shown \+ \(target - shown\) \* \(1 - Math\.exp\(-dt \* 2\.4\)\);/);
  // Named as the tabs name them (BOM, Firmware in the agent view).
  assert.match(src, /AGENT_TABS\.find\(\(t\) => t\.key === kind\)\?\.label \?\? PIECE_NAME\[kind\]/);
});
