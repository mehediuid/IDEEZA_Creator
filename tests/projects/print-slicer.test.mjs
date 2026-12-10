// Print on your own printer (owner, 2026-12-10): the product's 3D Module body is laid on the plate, sliced
// and written as G-code / .gcode.3mf in the browser (lib/print/*).
import { test } from "node:test";
import assert from "node:assert/strict";

const L = "../../.tmp-test/lib/";
const { cupMesh, boxMesh, meshSize, printableOf, printedWords } = await import(L + "print/parts.js");
const { PRINTERS, printerOf, defaultSettings, normalizeSettings } = await import(L + "print/profiles.js");
const { slice, totalsOf, durationWords } = await import(L + "print/slice.js");
const { printFileOf, md5, gcodeOf } = await import(L + "print/gcode.js");
const { deriveAssembly } = await import(L + "three/assembly.js");
const { productsOf } = await import(L + "create/history.js");
const { lamp } = await import("./fixtures/build-load.mjs");

const base = { id: "enclosure:base", ref: "MECH-01", name: "Enclosure base", kind: "cup", size: [88, 43, 39], wall: 2 };
const lid = { id: "enclosure:lid", ref: "MECH-02", name: "Enclosure lid", kind: "plate", size: [88, 43, 2], wall: 2 };
const parts = () => [
  { part: base, mesh: cupMesh(88, 43, 39, 2) },
  { part: lid, mesh: boxMesh(-44, -21.5, 0, 44, 21.5, 2) },
];
const a1 = printerOf("bambu-a1");

test("PRINT-1 meshes stand on the plate at their real size, faces pointing out (no supports in a plain case)", () => {
  const m = cupMesh(20, 20, 20, 2);
  // The underside faces down.
  const ux = m[3] - m[0], uy = m[4] - m[1], vx = m[6] - m[0], vy = m[7] - m[1];
  assert.ok(ux * vy - uy * vx < 0);
  const r = slice({ parts: parts(), printer: a1, settings: defaultSettings("PLA") });
  assert.ok(!r.plates[0].layers.some((l) => l.paths.some((p) => p.kind === "support")));
  assert.deepEqual(meshSize(cupMesh(88, 43, 39, 2)), [88, 43, 39]);
  assert.equal(cupMesh(10, 10, 10, 1).length % 9, 0);
});

test("PRINT-2 the base and lid go on one plate, walls, floors and infill in every layer", () => {
  const r = slice({ parts: parts(), printer: a1, settings: defaultSettings("PETG") });
  assert.equal(r.plates.length, 1);
  assert.equal(r.tooBig.length, 0);
  const p = r.plates[0];
  assert.equal(p.placed.length, 2);
  // 39 mm at 0.2 mm layers.
  assert.equal(p.layers.length, 195);
  const kinds = (i) => new Set(p.layers[i].paths.map((x) => x.kind));
  assert.ok(kinds(0).has("outer") && kinds(0).has("solid"), "first layer: walls and a solid floor");
  assert.ok(kinds(100).has("outer") && kinds(100).has("inner"), "the cup's walls");
  // Each part inside the plate.
  for (const layer of p.layers) for (const path of layer.paths) for (let i = 0; i < path.pts.length; i += 2) {
    assert.ok(path.pts[i] > 0 && path.pts[i] < 256 && path.pts[i + 1] > 0 && path.pts[i + 1] < 256);
  }
  const t = totalsOf(r);
  assert.ok(t.grams > 10 && t.grams < 120, `grams ${t.grams}`);
  assert.ok(t.seconds > 20 * 60 && t.seconds < 6 * 3600, `time ${t.seconds}`);
  assert.match(durationWords(t.seconds), /min|h/);
});

test("PRINT-3 more infill, more filament; copies go on the plate", () => {
  const thin = totalsOf(slice({ parts: parts(), printer: a1, settings: { ...defaultSettings("PLA"), infill: 10 } }));
  const full = totalsOf(slice({ parts: parts(), printer: a1, settings: { ...defaultSettings("PLA"), infill: 60 } }));
  assert.ok(full.grams > thin.grams);
  const two = slice({ parts: parts(), printer: a1, settings: { ...defaultSettings("PLA"), copies: { "enclosure:base": 2 } } });
  assert.equal(two.plates.flatMap((p) => p.placed).length, 3);
});

test("PRINT-4 a part bigger than the printer says so and gives the scale that fits", () => {
  const big = [{ part: { ...base, size: [300, 60, 40] }, mesh: cupMesh(300, 60, 40, 2) }];
  const r = slice({ parts: big, printer: printerOf("bambu-a1-mini"), settings: defaultSettings("PLA") });
  assert.equal(r.tooBig.length, 1);
  assert.ok(r.fitScale > 40 && r.fitScale < 70, `fit ${r.fitScale}`);
  const ok = slice({ parts: big, printer: printerOf("bambu-a1-mini"), settings: { ...defaultSettings("PLA"), scale: r.fitScale } });
  assert.equal(ok.tooBig.length, 0);
});

test("PRINT-5 Bambu gets a .gcode.3mf with plate G-code and its md5; others plain .gcode", () => {
  assert.equal(md5(new TextEncoder().encode("abc")), "900150983cd24fb0d6963f7d28e17f72");
  const s = defaultSettings("PETG");
  const r = slice({ parts: parts(), printer: a1, settings: s });
  const f = printFileOf(r, a1, s, "PlantPal");
  assert.equal(f.filename, "plantpal.gcode.3mf");
  const text = new TextDecoder("latin1").decode(f.bytes);
  assert.match(text, /Metadata\/plate_1\.gcode\.md5/);
  assert.match(text, /3D\/3dmodel\.model/);
  const prusa = printerOf("prusa-mk4s");
  const g = printFileOf(slice({ parts: parts(), printer: prusa, settings: s }), prusa, s, "PlantPal");
  assert.equal(g.filename, "plantpal.gcode");
  const code = new TextDecoder().decode(g.bytes);
  assert.match(code, /M109 S240/);
  assert.match(code, /;LAYER:194/);
  assert.match(code, /G1 X[\d.]+ Y[\d.]+ E[\d.]+ F\d+/);
});

test("PRINT-6 the enclosure prints, the board and parts don't", () => {
  const bp = productsOf(lamp)[0];
  const a = deriveAssembly({ title: bp.title, parts: bp.parts, spec: bp.spec });
  const { printed, notPrinted } = printableOf(a);
  assert.ok(printed.length >= 1);
  assert.ok(printed.every((p) => p.id.startsWith("enclosure")));
  assert.ok(notPrinted.length >= 1);
  assert.match(printedWords(printed), /enclosure/);
});

test("PRINT-7 stored settings put back to the defaults when odd", () => {
  const s = normalizeSettings({ infill: 900, walls: 7, material: "NYLON", scale: 3 }, "ASA");
  assert.deepEqual([s.infill, s.walls, s.material, s.scale], [15, 2, "ASA", 100]);
  assert.equal(PRINTERS.length, 10);
});
