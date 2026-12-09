// Phone AI run, round 3 UX audit (2026-12-09), the full-screen piece viewer: M6 the check's verdict is a plain row,
// M7 the Schematic opens on the whole sheet, M8 the counts agree and the BOM claims no grouping it doesn't draw, M9 a
// case part is named by its name, M10 the phone's Download files names rows by piece and lists no stand-in file, M12 a
// stopped piece offers Continue, L4 Edit on a computer is a plain sheet, L9 one close style. Reads the sources.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = new URL("../../src/", import.meta.url);
const read = (path) => readFileSync(new URL(path, SRC), "utf8");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\w])\/\/.*$/gm, "$1");
const RUN = "components/mobile/ai/run/";
const viewer = () => code(read(RUN + "viewer.tsx"));

test("M6: the verdict is a plain 48-pt row, warning ink only when the check found something", () => {
  const src = code(read(RUN + "view-check.tsx"));
  const row = src.slice(src.indexOf("export function VerdictRow"), src.indexOf("function FindingRow"));
  assert.match(row, /min-h-\[48px\]/);
  assert.doesNotMatch(row, /bg-bg-subtle|bg-bg-surface|bg-surface-raised/, "no fill behind good news");
  assert.match(row, /ok \|\| notRun \? "text-text-primary" : "text-text-warning"/);
  assert.match(row, /ArrowRight01Icon/, "still a row that opens the check");
  // The issue row above it in the foot is plain the same way.
  assert.doesNotMatch(viewer(), /rounded-xl bg-bg-subtle px-6 text-left/);
});

test("M7: the Schematic opens fitted to the whole sheet", () => {
  assert.match(viewer(), /width=\{sheet\.width\} height=\{sheet\.height\} initial=\{null\}/);
  assert.doesNotMatch(viewer(), /initial=\{sheet\.sections\[0\]/);
});

test("M8: the 3D Module counts parts as the others do and the case apart; the BOM states no counts", () => {
  const src = viewer();
  assert.match(src, /const electronic = shown3d\.parts\.filter\(\(p\) => !isBodyRef\(p\.ref\)\)\.length;/);
  assert.match(src, /label: "Case"/);
  assert.doesNotMatch(src, /label: "Lines"|shown3d\.parts\.length\) \}/);
  assert.doesNotMatch(src, /piece === "parts" && bp\) \{/, "no facts under the BOM");
  const list = code(read("components/mobile/ai/deliverables.tsx"));
  assert.match(list, /plain \? "Quantities are per board\." : "Grouped by function · quantities are per board"/);
});

test("M9: a case part by its name, an electronic part by its BOM ref; the tag keeps its ref", () => {
  const src = viewer();
  assert.match(src, /export function partWordsOf/);
  assert.match(src, /\/\^\(MECH\|PCB\)-\\d\+\$\/i/);
  assert.match(src, /return \{ label: part\.name, short: `the \$\{part\.name\}` \};/);
  assert.match(src, /return \{ label: `\$\{ref\} · \$\{part\.name\}`, short: ref \};/);
  assert.match(src, /\{`Ask about \$\{pickedWords\?\.short\}`\}/);
  assert.match(src, /onAsk\(\{ part: tagOf\(picked, productId, "3d"\) \}\)/, "the engine still gets the ref");
  assert.match(src, /"Case part"/);
});

test("M10: Download files on the phone names rows by piece and lists no stand-in or editor-only file", () => {
  const src = code(read(RUN + "downloads-sheet.tsx"));
  assert.match(src, /parts: \{ name: "BOM", shown: "parts" \}/);
  assert.match(src, /code: \{ name: "Firmware", shown: "code" \}/);
  assert.match(src, /netlist: \{ name: "Schematic", shown: "wiring"/);
  assert.match(src, /model: \{ name: "3D Module", shown: "3d" \}/);
  assert.doesNotMatch(src, /gerbers:/, "no board-files row: they are made in the PCB editor");
  assert.match(src, /if \(row\.key === "model"\) continue;/, "a model is listed only with a file");
  assert.match(src, /phoneFileRowsOf\(fileRowsOf\(job, bp, powerWaits\), bp\)/);
  assert.doesNotMatch(src, /sample shape|Parts list|Board files|3D model couldn/);
});

test("M12: a stopped piece says where it stopped and offers Continue, the run's own resume", () => {
  const src = viewer();
  assert.match(src, /\{`Stopped at \$\{stoppedAt\} %`\}/);
  assert.match(src, /<Button hierarchy="secondary" size="sm" className=\{cn\(HIT, "shrink-0"\)\} onClick=\{\(\) => r\.resume\("Continue"\)\}>/);
  assert.doesNotMatch(src, /You stopped the build\. Nothing more runs or is charged\./, "said once, on the foot");
});

test("L4: Edit on a computer is the sheet title, one line, the address and Copy link; no EmptyState", () => {
  const src = viewer();
  const sheet = src.slice(src.indexOf("export function EditOnComputerSheet"));
  assert.doesNotMatch(sheet, /EmptyState|T\.display/);
  assert.match(sheet, /title="Edit on a computer"/);
  assert.match(sheet, /description="Open this run in IDEEZA on a computer/);
  assert.match(sheet, /<Button hierarchy="primary" size="lg" className="w-full"/);
});

test("L9: the viewer's close is ghost xl in both orientations", () => {
  const src = viewer();
  const closes = [...src.matchAll(/<IconButton hierarchy="(\w+)" size="xl" aria-label="Close"/g)].map((m) => m[1]);
  assert.equal(closes.length, 2);
  assert.deepEqual([...new Set(closes)], ["ghost"]);
});
