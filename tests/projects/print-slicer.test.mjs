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
  const s = normalizeSettings({ infill: 900, walls: 70, material: "NYLON", scale: 3, tune: { layerHeight: 9, seam: "zigzag", fan: 50 } }, "ASA");
  assert.deepEqual([s.infill, s.walls, s.material, s.scale], [15, 2, "ASA", 100]);
  assert.deepEqual(s.tune, { fan: 50 });
  assert.equal(PRINTERS.length, 10);
});

test("PRINT-8 a part moved or turned by hand sits where it was put; its layers follow", () => {
  const moves = { "enclosure:base#1": { x: 70, y: 60, rot: 90 } };
  const r = slice({ parts: parts(), printer: a1, settings: { ...defaultSettings("PLA"), moves } });
  const p = r.plates[0].placed.find((x) => x.key === "enclosure:base#1");
  assert.equal(p.x, 70);
  assert.equal(p.y, 60);
  assert.equal(p.rot, 90);
  assert.equal(p.moved, true);
  assert.equal(r.clash, null);
  // Turned: the base's 88 mm now runs along y, so its first layer spans 70 ± 21.5 in x and 60 ± 44 in y.
  const xs = [], ys = [];
  for (const path of r.plates[0].layers[0].paths) {
    if (path.kind !== "outer") continue;
    for (let i = 0; i < path.pts.length; i += 2) {
      if (Math.abs(path.pts[i] - 70) < 30 && Math.abs(path.pts[i + 1] - 60) < 50) {
        xs.push(path.pts[i]);
        ys.push(path.pts[i + 1]);
      }
    }
  }
  assert.ok(Math.max(...ys) - Math.min(...ys) > 80, "88 mm along y");
  assert.ok(Math.max(...xs) - Math.min(...xs) < 45, "43 mm along x");
  // Hand moves read back from storage; odd ones dropped.
  const n = normalizeSettings({ moves: { ...moves, bad: { x: "a", y: 1, rot: 90 }, odd: { x: 1, y: 1, rot: "45" }, turned: { x: 1, y: 1, rot: -45 } } }, "PLA");
  assert.deepEqual(Object.keys(n.moves), ["enclosure:base#1", "turned"]);
  assert.equal(n.moves.turned.rot, 315);
});

test("PRINT-9 a part past the plate's edge or on another part holds the print", () => {
  const off = slice({ parts: parts(), printer: a1, settings: { ...defaultSettings("PLA"), moves: { "enclosure:lid#1": { x: 250, y: 128, rot: 0 } } } });
  assert.equal(off.clash, "off");
  assert.equal(off.plates[0].placed.find((x) => x.key === "enclosure:lid#1").clash, "off");
  const base0 = slice({ parts: parts(), printer: a1, settings: defaultSettings("PLA") }).plates[0].placed.find((x) => x.partId === "enclosure:base");
  const onTop = slice({
    parts: parts(),
    printer: a1,
    settings: { ...defaultSettings("PLA"), moves: { "enclosure:lid#1": { x: base0.x + 10, y: base0.y, rot: 0 } } },
  });
  assert.equal(onTop.clash, "overlap");
  assert.equal(slice({ parts: parts(), printer: a1, settings: defaultSettings("PLA") }).clash, null);
});

const { tuneOf, defaultTune } = await import(L + "print/profiles.js");
const { FIELDS, TABS, changedFields, searchFields, withValue, withDefault, valueOf } = await import(L + "print/fields.js");
const { objectMesh, autoOrient, lengthOf } = await import(L + "print/slice.js");
const kindsOf = (r) => new Set(r.plates.flatMap((p) => p.layers.flatMap((l) => l.paths.map((x) => x.kind))));
const pla = (patch = {}, tune = {}) => ({ ...defaultSettings("PLA"), ...patch, tune });

test("PRINT-10 every setting has a tab, words and a real range; changes are kept, searched and put back one by one", () => {
  assert.equal(TABS.length, 7);
  for (const f of FIELDS) {
    assert.ok(TABS.some((t) => t.id === f.tab) || f.tab === "filament", f.label);
    if (f.kind === "number") assert.ok(f.min < f.max && f.step > 0, f.label);
  }
  const s0 = defaultSettings("PLA");
  assert.equal(changedFields(s0, a1, "PLA").length, 0);
  const lh = FIELDS.find((f) => f.key === "layerHeight");
  const s1 = withValue(lh, s0, 0.12);
  assert.deepEqual(changedFields(s1, a1, "PLA").map((f) => f.key), ["layerHeight"]);
  // The first layer follows a thinner layer until set itself.
  assert.equal(tuneOf(s1, a1).firstLayerHeight, 0.2);
  assert.equal(valueOf(lh, withDefault(lh, s1, "PLA"), a1), 0.2);
  assert.deepEqual(searchFields("seam").map((f) => f.key), ["seam"]);
  assert.ok(searchFields("nozzle temp").length >= 2);
  // The Default line width carries the others with it.
  const t = tuneOf(pla({}, { widthDefault: 0.5 }), a1);
  assert.equal(t.widthOuter, 0.5);
  assert.equal(defaultTune(a1, defaultSettings("PETG")).nozzleTemp, 240);
});

test("PRINT-11 layer height, walls, top and bottom layers and the infill pattern change the lines", () => {
  const fine = slice({ parts: parts(), printer: a1, settings: pla({}, { layerHeight: 0.12 }) });
  assert.ok(fine.plates[0].layers.length > 300);
  const block = [{ part: { ...lid, id: "block", size: [40, 40, 20] }, mesh: boxMesh(-20, -20, 0, 20, 20, 20) }];
  const walls = (s) => slice({ parts: block, printer: a1, settings: s }).plates[0].layers[50].paths.filter((p) => p.kind === "inner").length;
  assert.equal(walls(pla({ walls: 2 })), 1);
  assert.equal(walls(pla({ walls: 4 })), 3);
  // Every part's first layer has its walls and floor (a cut that starts mid-edge used to lose them).
  const first = new Set(slice({ parts: [parts()[0]], printer: a1, settings: pla() }).plates[0].layers[0].paths.map((p) => p.kind));
  assert.ok(first.has("outer") && first.has("solid"), [...first].join());
  const r = slice({ parts: parts(), printer: a1, settings: pla() });
  assert.ok(kindsOf(r).has("top"), "the lid's top is a top surface");
  const lines = (pattern) => {
    const p = slice({ parts: parts(), printer: a1, settings: pla({ infill: 20 }, { infillPattern: pattern }) }).plates[0];
    return p.layers[50].paths.filter((x) => x.kind === "sparse").reduce((a, x) => a + x.pts.length / 4, 0);
  };
  assert.ok(lines("grid") > 0 && lines("triangles") > 0 && lines("rectilinear") > 0);
  const conc = slice({ parts: parts(), printer: a1, settings: pla({}, { topPattern: "concentric" }) });
  assert.ok(conc.plates[0].layers.some((l) => l.paths.some((p) => p.kind === "top" && p.closed)), "concentric tops are rings");
});

test("PRINT-12 speeds, flow and the filament's cost change the time, grams and cost", () => {
  const base = totalsOf(slice({ parts: parts(), printer: a1, settings: pla() }));
  const slow = totalsOf(slice({ parts: parts(), printer: a1, settings: pla({}, { speedSparse: 30, speedInner: 30, speedOuter: 20 }) }));
  assert.ok(slow.seconds > base.seconds * 1.3, `${slow.seconds} vs ${base.seconds}`);
  const more = totalsOf(slice({ parts: parts(), printer: a1, settings: pla({}, { flow: 1.1 }) }));
  assert.ok(more.grams > base.grams * 1.05);
  assert.ok(Math.abs(base.cost - (base.grams / 1000) * 20) < 1e-6);
  const dear = totalsOf(slice({ parts: parts(), printer: a1, settings: pla({}, { costPerKg: 40 }) }));
  assert.ok(Math.abs(dear.cost - base.cost * 2) < 1e-6);
});

test("PRINT-13 a skirt, a brim and a raft go on the plate when asked; the raft lifts the part", () => {
  const r = slice({ parts: parts(), printer: a1, settings: pla({ brim: true }, { skirtLoops: 2, raftLayers: 3 }) });
  const k = kindsOf(r);
  assert.ok(k.has("skirt") && k.has("brim") && k.has("raft"));
  const plain = slice({ parts: parts(), printer: a1, settings: pla() });
  assert.equal(r.plates[0].layers.length, plain.plates[0].layers.length + 3);
  assert.ok(Math.abs(r.plates[0].layers[3].z - (plain.plates[0].layers[0].z + 0.6)) < 1e-6);
});

test("PRINT-14 a part turned over needs supports; auto orient stands it back up; its size follows its scale", () => {
  const cup = [{ part: base, mesh: cupMesh(88, 43, 39, 2) }];
  const over = { "enclosure:base": { scale: [100, 100, 100], rx: 180, ry: 0 } };
  const r = slice({ parts: cup, printer: a1, settings: pla({ objects: over }) });
  assert.ok(kindsOf(r).has("support"), "upside down, the inside floor hangs over");
  const none = slice({ parts: cup, printer: a1, settings: pla({ objects: over, supports: "off" }) });
  assert.ok(!kindsOf(none).has("support"));
  // A shelf over a block: its columns over the block stand on the part, the rest on the plate.
  const shelf = new Float32Array([...boxMesh(-15, -15, 0, 15, 15, 10), ...boxMesh(-30, -30, 20, 30, 30, 22)]);
  const sp = (only) =>
    slice({ parts: [{ part: { ...lid, id: "shelf", size: [60, 60, 22] }, mesh: shelf }], printer: a1, settings: pla({}, { supportPlateOnly: only }) })
      .plates[0].layers.flatMap((l) => l.paths.filter((x) => x.kind === "support"))
      .reduce((a, x) => a + lengthOf(x), 0);
  assert.ok(sp(true) > 0 && sp(true) < sp(false), `${sp(true)} < ${sp(false)}`);
  assert.deepEqual(autoOrient(objectMesh(cupMesh(88, 43, 39, 2), 1, over["enclosure:base"]), 45), { rx: 180, ry: 0 });
  assert.deepEqual(autoOrient(cupMesh(88, 43, 39, 2), 45), { rx: 0, ry: 0 });
  const tall = slice({ parts: cup, printer: a1, settings: pla({ objects: { "enclosure:base": { scale: [100, 100, 150], rx: 0, ry: 0 } } }) });
  assert.deepEqual(tall.plates[0].placed[0].size, [88, 43, 58.5]);
  const side = slice({ parts: cup, printer: a1, settings: pla({ objects: { "enclosure:base": { scale: [100, 100, 100], rx: 90, ry: 0 } } }) });
  assert.deepEqual(side.plates[0].placed[0].size, [88, 39, 43]);
});

test("PRINT-15 the G-code follows the temperatures, fan, retraction and lift", () => {
  const prusa = printerOf("prusa-mk4s");
  const s = pla({}, { nozzleTempFirst: 220, nozzleTemp: 205, fan: 60, retractLength: 1.5, zHop: 0.4 });
  const code = new TextDecoder().decode(printFileOf(slice({ parts: parts(), printer: prusa, settings: s }), prusa, s, "PlantPal").bytes);
  assert.match(code, /M109 S220/);
  assert.match(code, /M104 S205/);
  assert.match(code, /M106 S153/);
  assert.match(code, /G1 E-1\.5 F2400/);
  assert.match(code, /G0 Z[\d.]+ F3000\nG0 X/);
});

test("PRINT-16 lay flat puts the biggest face down; the print mode reads back as a 3-axis printer prints", async () => {
  const { layFlat } = await import(L + "print/slice.js");
  const { ADVANCED_KEYS } = await import(L + "print/fields.js");
  // A thin plate stood on its edge (40 × 2 × 60): lying flat, its 40 × 60 face goes down.
  const standing = boxMesh(-20, -1, 0, 20, 1, 60);
  const flat = layFlat(standing);
  const size = meshSize(objectMesh(standing, 1, { scale: [100, 100, 100], ...flat }));
  assert.equal(Math.round(size[2]), 2, `lying flat it is 2 mm tall, not ${size[2]}`);
  // Already flat: it stays as it is.
  assert.deepEqual(layFlat(boxMesh(-30, -20, 0, 30, 20, 3)), { rx: 0, ry: 0 });
  // Auto by default; Fast kept; Mixed and 5-axis (a 5-axis printer's) read back as Auto.
  assert.equal(defaultSettings("PLA").mode, "auto");
  assert.equal(normalizeSettings({ mode: "fast" }, "PLA").mode, "fast");
  assert.equal(normalizeSettings({ mode: "five" }, "PLA").mode, "auto");
  // The expert settings wait under Advanced; the ones a maker sets never do.
  for (const k of ["layerHeight", "walls", "infill", "supports", "brim", "speedOuter"]) assert.ok(!ADVANCED_KEYS.has(k), k);
  for (const k of ["widthOuter", "elephantFoot", "supportXYGap"]) assert.ok(ADVANCED_KEYS.has(k), k);
});

test("PRINT-17 no empty layer over the top: the last layer has lines at every layer height", () => {
  for (const quality of ["draft", "standard", "fine"]) {
    const r = slice({ parts: parts(), printer: a1, settings: { ...defaultSettings("PLA"), quality } });
    for (const p of r.plates) {
      assert.ok(p.layers.length > 0, quality);
      assert.ok(p.layers[p.layers.length - 1].paths.length > 0, `${quality}: the top layer prints something`);
    }
  }
});

test("PRINT-18 the Printing window's position: plates print one after another, layers share a plate's time", async () => {
  const { printNowOf } = await import(L + "print/print-now.js");
  const t0 = 1_000_000;
  // Two plates: 600 s of 100 layers, then 400 s of 50 layers.
  const job = {
    id: "pj", projectId: "p", productId: "q", title: "T", printerName: "P",
    startedAt: t0, seconds: 1000, layers: 100, stoppedAt: null,
    plates: [{ seconds: 600, layers: 100 }, { seconds: 400, layers: 50 }],
  };
  const at = (s) => printNowOf(job, t0 + s * 1000);
  assert.deepEqual([at(0).plateIx, at(0).layer, at(0).inLayer], [0, 1, 0]);
  // 3 s into plate 1: layer 1, halfway through it (6 s a layer).
  assert.equal(at(3).layer, 1);
  assert.ok(Math.abs(at(3).inLayer - 0.5) < 1e-9);
  assert.deepEqual([at(300).plateIx, at(300).layer, at(300).layers], [0, 50, 100]);
  // Plate 2 starts after 600 s: 8 s a layer.
  assert.deepEqual([at(604).plateIx, at(604).layer, at(604).layers, at(604).plates], [1, 1, 50, 2]);
  assert.equal(at(1000).progress, 1);
  assert.deepEqual([at(5000).plateIx, at(5000).layer, at(5000).inLayer], [1, 50, 1]);
  // A stopped print stays where it stopped, whatever the clock says.
  const stopped = { ...job, stoppedAt: t0 + 300_000 };
  assert.equal(printNowOf(stopped, t0 + 900_000).layer, 50);
  // An older print without plates reads as one plate of its layers.
  const old = { ...job, plates: undefined };
  assert.deepEqual([printNowOf(old, t0 + 500_000).plates, printNowOf(old, t0 + 500_000).layer], [1, 50]);
});
