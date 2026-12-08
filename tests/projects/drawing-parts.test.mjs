// The AI workspace's Schematic and PCB tabs read the drawing's parts (owner 2026-12-08, on the dev team's schematic
// canvas): a click picks a part (never a wire or a label), its twin on the other drawing, its words in the part bar,
// the schematic's sections for Jump to section, and its facts (parts, nets, the electrical check).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { b1, lamp } from "./fixtures/build-load.mjs";

const L = "../../.tmp-test/lib/";
const { productsOf } = await import(L + "create/history.js");
const { schematicFromBuild } = await import(L + "pcb/from-build.js");
const { convertSchematicToPcb } = await import(L + "pcb/schematic-to-pcb.js");
const { checkWordsOf, isPart, partAt, partWordsOf, pickedPart, sectionsOf, sheetFactsOf, twinOf } = await import(
  L + "pcb/part-of.js"
);

const srcOf = (p) => ({ title: p.title, parts: p.parts, spec: p.spec });
const sheetOf = (job) => schematicFromBuild(srcOf(productsOf(job)[0])).objects;

test("a click picks a part: a symbol, or the symbol its pin belongs to; never a wire, label, flag or frame", () => {
  const objects = sheetOf(b1);
  const u1 = objects.find((o) => o.text === "U1" && isPart(o, "schematic"));
  assert.ok(u1, "U1 is a part");
  const pin = objects.find((o) => o.kind === "pin" && o.props?.owner === u1.id);
  assert.equal(partAt(objects, pin.id, "schematic")?.id, u1.id);
  for (const kind of ["wire", "net", "gnd", "line", "text"]) {
    const o = objects.find((x) => x.kind === kind);
    if (o) assert.equal(partAt(objects, o.id, "schematic"), null, `${kind} is not a part`);
  }
  assert.equal(pickedPart(objects, [u1.id], "schematic")?.id, u1.id);
  assert.equal(pickedPart(objects, [u1.id], "pcb"), null, "a schematic symbol is not picked on the PCB");
  assert.equal(pickedPart(objects, [], "schematic"), null);
});

test("each part has its twin on the PCB, and the bar names it by its reference and value", () => {
  const sheet = sheetOf(b1);
  const board = convertSchematicToPcb(sheet).objects;
  const all = [...sheet, ...board];
  const parts = sheet.filter((o) => isPart(o, "schematic"));
  assert.ok(parts.length > 2);
  for (const p of parts) {
    const fp = twinOf(all, p);
    assert.ok(fp, `${p.text} has a footprint`);
    assert.ok(isPart(fp, "pcb"), `${p.text}'s footprint is a part on the PCB`);
    assert.equal(twinOf(all, fp)?.id, p.id, `${p.text}: the footprint leads back`);
    // The footprint says what its symbol says.
    assert.deepEqual(partWordsOf(all, fp), partWordsOf(all, p));
    assert.equal(partWordsOf(all, p).ref, p.text);
  }
});

test("the schematic's sections are its titled blocks, each a box round what it holds", () => {
  const objects = sheetOf(b1);
  const sections = sectionsOf(objects);
  assert.ok(sections.length >= 2);
  for (const s of sections) {
    assert.ok(s.box.maxX > s.box.minX && s.box.maxY > s.box.minY, `${s.title} has a box`);
    assert.ok(["Connectors", "Power", "Controller", "Peripherals"].includes(s.title));
  }
  // Every part sits in one section's box.
  for (const p of objects.filter((o) => isPart(o, "schematic"))) {
    assert.ok(sections.some((s) => p.x > s.box.minX && p.x < s.box.maxX && p.y > s.box.minY && p.y < s.box.maxY), `${p.text} is in a section`);
  }
});

test("the facts: parts and nets counted, the electrical check run on the sheet", () => {
  const b1Facts = sheetFactsOf(sheetOf(b1), "schematic");
  assert.equal(b1Facts.parts, sheetOf(b1).filter((o) => isPart(o, "schematic")).length);
  assert.ok(b1Facts.nets > 0);
  assert.deepEqual(b1Facts.check.map((i) => i.detail), ["C1 pin 2 has no connection"]);
  assert.equal(checkWordsOf(b1Facts.check), "1 warning");
  assert.deepEqual(sheetFactsOf(sheetOf(lamp), "schematic").check, []);
  assert.equal(checkWordsOf([]), "No problems");
  assert.equal(
    checkWordsOf([{ severity: "error" }, { severity: "warning" }, { severity: "warning" }, { severity: "note" }]),
    "1 error · 2 warnings · 1 note",
  );
  // The PCB counts its footprints; its check is the build's, not the sheet's.
  const board = convertSchematicToPcb(sheetOf(b1)).objects;
  const pcb = sheetFactsOf([...sheetOf(b1), ...board], "pcb");
  assert.equal(pcb.parts, b1Facts.parts);
  assert.equal(pcb.check, null);
});

test("the workspace: a pick waits for Add to chat; View on PCB, Jump to section and the facts on the drawings", () => {
  const read = (f) => readFileSync(new URL(`../../src/components/ai-workspace/${f}`, import.meta.url), "utf8");
  const view = read("product-view.tsx");
  const bar = read("part-bar.tsx");
  // Picking the 3D model names the part; it goes to the chat only through Add to chat.
  assert.doesNotMatch(view, /onSelect: \(part\) => setPicked\(part \? tagOf/);
  assert.match(view, /pick=\{pick3d\}\s*\n\s*bar=\{bar3d\}/);
  assert.match(view, /onAdd=\{\(\) => setPicked\(tagOf\(part3d, product\.id\)\)\}/);
  // The Schematic: Jump to section at the top left, the part bar over the view bar, the facts at the bottom left.
  assert.match(view, /\{host && <SectionJump \/>\}/);
  assert.match(view, /<DrawingPartBar scope="schematic"/);
  assert.match(view, /<SheetFacts scope="schematic" \/>/);
  assert.match(view, /<DrawingPartBar scope="pcb"/);
  // The bar: reference and value, Add to chat, the other drawing.
  assert.match(bar, /\{added \? "In the chat" : "Add to chat"\}/);
  assert.match(bar, /"View on PCB" : "View on schematic"/);
  // How to pick a part: a quiet line at the bottom right, never over the zoom (owner 2026-12-08).
  assert.match(bar, /Click a part to pick it/);
  assert.match(bar, /if \(!part\) return null;/);
  assert.match(view, /side=\{host \? <PickHint scope="schematic" \/> : undefined\}/);
  assert.match(view, /side=\{host \? <PickHint scope="pcb" \/> : undefined\}/, "the PCB flat or in 3D");
  const frame = readFileSync(new URL("../../src/components/ai-workspace/zoom-frame.tsx", import.meta.url), "utf8");
  assert.match(
    frame,
    /"pointer-events-auto min-w-0 justify-self-end",\s*wideBar \? "\[@container\(max-width:1023px\)\]:hidden" : "\[@container\(max-width:767px\)\]:hidden",\s*\)\}\s*>\s*\{side\}/,
  );
  // The read-only drawing picks a part on a click that didn't drag.
  const canvas = readFileSync(new URL("../../src/components/pcb/canvas-area.tsx", import.meta.url), "utf8");
  assert.match(canvas, /if \(view && isLeft && Math\.hypot\(ev\.clientX - start\.x, ev\.clientY - start\.y\) < DRAG_THRESHOLD/);
});
