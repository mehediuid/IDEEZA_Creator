// Send to Manufacture, the 3D form → manufacturers → request screens (plan C01–C11, D01–D20):
// the spec chips, the assembly side, the Your Request rail's lines, the Timeline's dates and the
// ticks a page keeps.
import { test } from "node:test";
import assert from "node:assert/strict";

const form = await import("../../.tmp-test/lib/manufacturing/request-form.js");
const { seedData, SAMPLE_IDS } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const { defaultAssembly } = await import("../../.tmp-test/lib/manufacturing/catalog.js");

const NOW = new Date(2026, 10, 29, 10, 0).getTime();
const data = seedData(NOW);
const drone = data.drafts.find((d) => d.id === SAMPLE_IDS.drafts.drone);

test("spec chips come from the part's own spec", () => {
  const sensor = drone.parts.find((p) => p.id === "s-drone-sensor");
  assert.deepEqual(form.specChipsOf(sensor), ["4-layer", "92 × 64 mm", "1.6 mm", "FR-4", "ENIG", "Assembly"]);
  const shell = drone.parts.find((p) => p.id === "s-drone-shell");
  assert.deepEqual(form.specChipsOf(shell), ["FDM", "PETG", "White", "110 × 80 × 24 mm", "Surface finish"]);
});

test("Double-side only when an included board assembles both sides", () => {
  assert.equal(form.sidesOf(drone.parts, drone.include), "Single-side");
  const both = drone.parts.map((p) => (p.id === "s-drone-sensor" ? { ...p, pcb: { ...p.pcb, assembly: { ...defaultAssembly(), side: "Both Sides" } } } : p));
  assert.equal(form.sidesOf(both, drone.include), "Double-side");
  assert.equal(form.sidesOf(both, { ...drone.include, pcb: false }), "Single-side");
});

test("the rail reads the form", () => {
  const services = { fabrication: true, sourcing: true, assembly: true, printing: false, stencil: false, testing: true };
  assert.equal(form.servicesText(services), "Fabrication, Parts sourcing, Assembly, Testing");
  assert.equal(form.servicesText({ ...services, fabrication: false, sourcing: false, assembly: false, testing: false }), "None ticked");
  assert.equal(form.assemblyText(services, "SMT", "Double-side"), "SMT, Double-side");
  assert.equal(form.assemblyText({ ...services, assembly: false }, "SMT", "Double-side"), "Not asked");
  assert.equal(form.recipientsText(1), "1 Manufacturer");
  assert.equal(form.recipientsText(4), "4 Manufacturers");
  assert.equal(form.volumesText([10, 1000]), "10, 1,000");
  assert.equal(form.volumeOf(" 1,250 "), 1250);
  assert.equal(form.volumeOf("1.5"), null);
  assert.equal(form.volumeOf(""), null);
});

test("the Timeline: two weeks from tomorrow; date fields round-trip by local day", () => {
  const t = form.defaultTimeline(NOW);
  assert.ok(t.from > NOW && t.to > t.from);
  assert.equal(form.dateInputOf(t.from), "2026-11-30");
  assert.equal(form.dateInputOf(t.to), "2026-12-16");
  assert.equal(form.msOfDateInput("2026-11-30"), t.from);
  assert.equal(form.msOfDateInput("2026-12-16", true), t.to);
  assert.equal(form.msOfDateInput(""), null);
  // A one-day timeline still ends after it starts.
  assert.ok(form.msOfDateInput("2026-12-01", true) > form.msOfDateInput("2026-12-01"));
});

test("ticks keep known manufacturers that can build it, each once", () => {
  // Mekong makes up to 2 layers; the drone's boards have 4. Formosa doesn't 3D print.
  assert.deepEqual(form.ticksOf(["precision-circuit", "nobody", "precision-circuit", "mekong", "formosa", "pearl-river"], drone), ["precision-circuit", "pearl-river"]);
});
