// PCB Details (B08–B33): the detected line, PCB Qty under a copy's units, the changed check
// behind Save change and the leave guard, the parts on a side and the placement file.
import { test } from "node:test";
import assert from "node:assert/strict";

const form = await import("../../.tmp-test/lib/manufacturing/pcb-form.js");
const catalog = await import("../../.tmp-test/lib/manufacturing/catalog.js");

const detected = { layers: 2, widthMm: 50.2, heightMm: 56.17 };

test("the detected line names layers and size in mm and inches (B10)", () => {
  assert.equal(form.detectedLine(detected), "Detected 2 layer board of 50.2x56.17mm (1.98x2.21 inches).");
  assert.equal(form.detectedLine({ layers: 4, widthMm: 92, heightMm: 64 }), "Detected 4 layer board of 92x64mm (3.62x2.52 inches).");
});

test("a typed size is a positive number of mm", () => {
  assert.equal(form.parseMm("56.17"), 56.17);
  assert.equal(form.parseMm(" 92 "), 92);
  assert.equal(form.parseMm("12,5"), 12.5);
  assert.equal(form.parseMm("0"), null);
  assert.equal(form.parseMm(""), null);
  assert.equal(form.parseMm("-3"), null);
  assert.equal(form.parseMm("4mm"), null);
});

test("PCB Qty keeps the draft's own number and lists only what a copy can make (D8, A14, U5)", () => {
  const own = form.qtyChoices(7, null);
  assert.ok(own.some((c) => c.value === 7 && !c.off));
  assert.ok(own.every((c) => !c.off));
  assert.deepEqual(
    own.map((c) => c.value),
    [...own.map((c) => c.value)].sort((a, b) => a - b),
  );
  const copy = { copyKey: "k", label: "Copy #7 of 50 · Business use", allowance: 40, href: "/x" };
  const capped = form.qtyChoices(5, copy);
  assert.ok(capped.some((c) => c.value === 40 && !c.off));
  assert.ok(capped.every((c) => c.value <= 40 && !c.off));
  const one = form.qtyChoices(1, { ...copy, allowance: 1 });
  assert.deepEqual(one.map((c) => c.value), [1]);
});

test("U4, U10, U33: the design's own facts, the next part and the size boxes", () => {
  const draft = {
    copy: null,
    include: { pcb: true, "3d": true },
    reviewed: [],
    parts: [
      { id: "a-pcb", kind: "pcb", name: "A PCB" },
      { id: "a-3d", kind: "3d", name: "A enclosure" },
      { id: "b-pcb", kind: "pcb", name: "B PCB" },
    ],
  };
  assert.equal(form.nextPartOf(draft, "a-pcb").id, "a-3d");
  assert.equal(form.nextPartOf({ ...draft, reviewed: ["a-3d"] }, "a-pcb").id, "b-pcb");
  assert.equal(form.nextPartOf({ ...draft, reviewed: ["a-3d", "b-pcb"] }, "a-pcb"), null);
  assert.equal(form.nextPartOf({ ...draft, include: { pcb: true, "3d": false } }, "a-pcb").id, "b-pcb");
  assert.deepEqual(form.partPositionOf(draft, "b-pcb"), { n: 3, of: 3 });
  assert.equal(form.designLockOf({ copy: null }), null);
  assert.equal(form.designLockOf({ copy: { label: "x" } }), "Set by the creator's design");
  assert.equal(form.layersWarning(detected, detected.layers), null);
  assert.match(form.layersWarning({ ...detected, layers: 2 }, 4), /Your design has 2 layers/);
  assert.equal(form.sizeWarning(detected, detected.widthMm, detected.heightMm), null);
  assert.match(form.sizeWarning(detected, detected.widthMm + 1, detected.heightMm), /A different size/);
  assert.equal(form.mmTyping("4a.b.5"), "4.5");
  assert.equal(form.mmTyping("12,5"), "12.5");
  assert.match(form.dimsProblem("abc", "10"), /width and height/);
  assert.match(form.dimsProblem("900", "10"), /up to 500/);
  assert.equal(form.dimsProblem("50", "40"), null);
  assert.equal(form.parseQty("3"), 3);
  assert.equal(form.parseQty("1,000"), 1000);
  assert.equal(form.parseQty("2.5"), null);
});

test("a spec read back in another key order is not a change (B08, X5)", () => {
  const spec = catalog.defaultPcbSpec(detected);
  const shuffled = Object.fromEntries(Object.entries(spec).reverse());
  assert.equal(form.specChanged({ spec, qty: 5 }, { spec: shuffled, qty: 5 }), false);
  assert.equal(form.specChanged({ spec, qty: 5 }, { spec, qty: 10 }), true);
  assert.equal(form.specChanged({ spec, qty: 5 }, { spec: { ...spec, color: "Black" }, qty: 5 }), true);
  assert.equal(form.specChanged({ spec, qty: 5 }, { spec: { ...spec, assembly: catalog.defaultAssembly() }, qty: 5 }), true);
});

test("parts sit on the assembly side, the top when not assembled (B30)", () => {
  const part = { placement: [{ designators: "U1", partName: "MCU", comment: "ESP32", footprint: "QFN-32" }] };
  const off = catalog.defaultPcbSpec(detected);
  assert.equal(form.placementOn(part, off, "top").length, 1);
  assert.equal(form.placementOn(part, off, "bottom").length, 0);
  const bottom = { ...off, assembly: { ...catalog.defaultAssembly(), side: "Bottom Side" } };
  assert.equal(form.partsSideOf(bottom), "bottom");
  assert.equal(form.placementOn(part, bottom, "top").length, 0);
  assert.equal(form.placementOn({}, off, "top").length, 0);
});

test("the placement file quotes what needs it (B30)", () => {
  const csv = form.placementCsv(
    [
      { designators: "C1, C2", partName: "100 nF capacitor", comment: "100nF", footprint: "C0402" },
      { designators: "U1", partName: 'Chip "A"' },
    ],
    "top",
  );
  assert.equal(csv, 'Top Designator,Part Name,Comment,Footprint\n"C1, C2",100 nF capacitor,100nF,C0402\nU1,"Chip ""A""",,\n');
  assert.equal(form.placementFileName("Sensor board PCB", "bottom"), "sensor-board-pcb-placement-bottom.csv");
});

test("the leave guard holds back only another page of the app (X5)", () => {
  const here = "http://localhost:3280/manufacturing/drafts/d1/pcb/p1";
  assert.equal(form.leaveTarget("/manufacturing/drafts/d1", here), "/manufacturing/drafts/d1");
  assert.equal(form.leaveTarget(here, here), null);
  assert.equal(form.leaveTarget("https://example.com/", here), null);
  assert.equal(form.leaveTarget("/manufacturing?tab=quotes", here), "/manufacturing?tab=quotes");
});
