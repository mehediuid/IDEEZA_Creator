// The 3D Module's canvas in the agent view (owner 2026-12-08, on the dev team's 3D Module: its left tool column out,
// the rest "as recommended"; Materials picked from Solid · Glass · Wireframe · Outline; Section not for now; the views as
// we have them; the PCB's 3D needs no views).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const canvas = read("components/ai-workspace/module-canvas.tsx");
const pv = read("components/ai-workspace/product-view.tsx");
const panel = read("components/create/model-panel/model-panel.tsx");
const mesh = read("components/create/model-panel/part-mesh.tsx");
const viewer = read("components/create/model-panel/assembly-viewer-impl.tsx");
const workspace = read("components/ai-workspace/workspace.tsx");

test("MODULE-1: the top left has the views and Materials, nothing else of the dev column", () => {
  assert.match(
    canvas,
    /\{ value: "iso", label: "3\/4" \},\s*\{ value: "front", label: "Front" \},\s*\{ value: "side", label: "Side" \},\s*\{ value: "top", label: "Top" \},/,
    "the views as we have them",
  );
  assert.match(canvas, /<Segmented[\s\S]*?label="View"[\s\S]*?command\("view"\)/, "a view frames the whole model from there, picked again too");
  assert.match(
    canvas,
    /\{ value: "solid", label: "Solid" \},\s*\{ value: "glass", label: "Glass" \},\s*\{ value: "wireframe", label: "Wireframe" \},\s*\{ value: "outline", label: "Outline" \},/,
    "Materials: Solid · Glass · Wireframe · Outline",
  );
  assert.match(canvas, /selected: l\.value === look/, "Materials is one choice");
  assert.doesNotMatch(canvas, /label: "Section"/, "no Section for now");
});

test("MODULE-2: the viewer's own camera column and explode card are gone in the workspace", () => {
  assert.match(pv, /<ModuleCanvas[\s\S]*?<ModelFill[\s\S]*?control=\{control\}/, "the 3D Module's viewer is driven by its canvas");
  assert.match(panel, /const outside = pickable \? control : undefined;/);
  assert.match(panel, /\{!fullscreen && !loading && !failed && !outside && \(\s*<div className="absolute left-\[15px\] top-\[15px\]">\s*<Toolbar/, "no camera column");
  assert.match(panel, /\{!failed && \(!bare \|\| pickable\) && !outside && \(/, "no explode card of its own");
  // The PCB's own 3D (no documents yet) keeps the viewer as it was: no views there.
  assert.match(pv, /<ModelFill key=\{`\$\{product\.id\}-board`\} bare fill assembly=\{boardOnly\(assembly\)\} pick=\{pick3d\} bar=\{bar3d\} \/>/);
});

test("MODULE-3: the view bar has Explode, zoom and full screen; the percentage fits the model", () => {
  assert.match(canvas, /<ZoomFrame\s+label="the 3D Module"\s+zoom=\{false\}\s+fill\s/, "the frame's own zoom is off, the bar at the centre");
  assert.match(canvas, /Explode\s*<\/span>\s*<Slider[\s\S]*?onValueChange=\{setExplode\}/);
  assert.match(canvas, /aria-label="Zoom out"[\s\S]*?command\("zoom-out"\)/);
  assert.match(canvas, /aria-label=\{`Zoom \$\{zoom\}%\. Fit the model`\}[\s\S]*?command\("fit-all"\)/);
  assert.match(canvas, /aria-label="Zoom in"[\s\S]*?command\("zoom-in"\)/);
  assert.match(canvas, /above=\{picked \? bar : undefined\}/, "a picked part's bar over the view bar");
  assert.match(canvas, /side=\{\s*picked \? undefined : \(/, "how to pick a part at the bottom right, while none is picked");
});

test("MODULE-4: the facts are the model's parts, size and the run's assembly check", () => {
  assert.match(canvas, /\{parts\} \{parts === 1 \? "part" : "parts"\}/);
  assert.match(canvas, /mm3\(\{ l: Math\.round\(s\.l\), w: Math\.round\(s\.w\), h: Math\.round\(s\.h\) \}\)/);
  assert.match(canvas, /link\?\.issuesOf\?\.\(productId, "assembly"\)/);
  assert.match(canvas, /Assembly check: no problems/);
  assert.match(canvas, /items=\{problems\.map\(\(row\) => \(\{ id: row\.key, label: headOf\(row\), onSelect: \(\) => show\(row\) \}\)\)\}/, "a problem opens its card");
  assert.match(workspace, /issuesOf: \(id, piece\) => r\.issues\.filter\(\(i\) => i\.productId === id && i\.piece === piece\)/);
  assert.match(workspace, /showIssue: \(row\) => showIssueRef\.current\?\.\(row\)/);
});

test("MODULE-5: a picked part's bar names its material", () => {
  assert.match(pv, /value=\{part3d\.material \? `\$\{part3d\.name\} · \$\{part3d\.material\}` : part3d\.name\}/);
});

test("MODULE-6: the viewer draws the material picked, and the views and zoom move its camera", () => {
  assert.match(mesh, /if \(look === "wireframe"\) return <meshBasicMaterial visible=\{false\} \/>;/, "wireframe: faces unseen, still picked");
  assert.match(mesh, /look === "glass" && clear[\s\S]*?key="glass"[\s\S]*?transparent opacity=\{GLASS_OPACITY\} depthWrite=\{false\}/, "glass: the case clear, a new material");
  assert.match(mesh, /const clear = part\.shape === "shell-base" \|\| part\.shape === "shell-lid" \|\| part\.shape === "mesh";/);
  assert.match(mesh, /<Edges threshold=\{15\} color=\{look === "outline" \? inks\.edge : inks\.line\}/, "edges for wireframe and outline");
  assert.match(viewer, /command === "view"[\s\S]*?PRESET_DIR\[presetRef\.current\]/);
  assert.match(viewer, /command === "fit" \|\| command === "fit-all"/);
  assert.match(viewer, /const from = goal\.current \? goal\.current\.position\.clone\(\) : camera\.position\.clone\(\);/, "two quick presses count as two");
  assert.match(viewer, /const steps = nonce - applied\.current;\s*applied\.current = nonce;\s*if \(!command \|\| steps <= 0\) return;/, "presses in one render too");
  assert.match(viewer, /const k = \(command === "zoom-in" \? 0\.8 : 1\.25\) \*\* steps;/);
  assert.match(viewer, /if \(pct !== zoomed\.current\) \{\s*zoomed\.current = pct;\s*onZoom\(pct\);/);
});
