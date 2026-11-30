// Send to Manufacture, UX study round 1 (owner 2026-11-29 "Yes, start round 1"; report
// W3P7ddk8bDtVtny2nqZJWC): the two bugs and the draft-slot fix.
// - U2: a request's PCB Assembly / Parts Sourcing / Stencil ticks become the boards' own settings,
//   so the quote prices what it says it includes and the order shows it.
// - U45: drafts with no project (planted sample work) are never "the same project", so Re-Order
//   on a sample order works.
// - U42: one product's draft (its ⋯ in a project of several) is kept apart from the project's.
import { test } from "node:test";
import assert from "node:assert/strict";

const catalog = await import("../../.tmp-test/lib/manufacturing/catalog.js");
const price = await import("../../.tmp-test/lib/manufacturing/price.js");
const rules = await import("../../.tmp-test/lib/manufacturing/rules.js");
const sim = await import("../../.tmp-test/lib/manufacturing/sim.js");
const { seedData } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const fromProject = await import("../../.tmp-test/lib/manufacturing/from-project.js");

const NOW = new Date(2026, 10, 29, 10, 0).getTime();
const S = 1000;
const DAY = 24 * 60 * 60 * 1000;
const ok = (r) => {
  assert.equal(r.ok, true, r.ok ? "" : r.reason);
  return r.data;
};

/** A bare-board draft, as "Send to manufacturing" makes it: assembly off. */
function bareDraft(over = {}) {
  const detected = { layers: 2, widthMm: 50, heightMm: 40 };
  return {
    id: "d1",
    projectId: "proj_1",
    projectName: "Desk Lamp",
    image: null,
    createdAt: NOW,
    updatedAt: NOW,
    quantity: 20,
    include: { pcb: true, "3d": false },
    parts: [
      {
        id: "b1",
        kind: "pcb",
        productId: "primary",
        productName: "Desk Lamp",
        name: "Desk Lamp PCB",
        image: null,
        detected,
        bom: [
          { ref: "U1", name: "ESP32-C3", qty: 1 },
          { ref: "R1", name: "10k", qty: 4 },
        ],
        placement: [],
        pcb: catalog.defaultPcbSpec(detected),
      },
    ],
    files: [{ name: "desk-lamp-board-files.zip", size: 130000, kind: "board" }],
    copy: null,
    ...over,
  };
}
const services = (over = {}) => ({ fabrication: true, sourcing: false, assembly: false, printing: false, stencil: false, testing: false, ...over });
const input = (over = {}) => ({
  draftId: "d1",
  services: services(),
  assemblyProcess: "SMT",
  sides: "Single-side",
  volumes: [20],
  targetCents: null,
  timeline: { from: NOW + DAY, to: NOW + 20 * DAY },
  requirement: "",
  manufacturerIds: ["pearl-river"],
  ...over,
});
const data = (drafts) => ({ version: 1, seeded: 1, drafts, requests: [], quotes: [], orders: [], addresses: [] });

test("U2: ticking PCB Assembly and Parts Sourcing on a bare-board draft prices them, and the draft follows", () => {
  const d0 = data([bareDraft()]);
  assert.equal(d0.drafts[0].parts[0].pcb.assembly, null, "starts as bare boards");
  const bare = ok(rules.sendRequest(d0, input(), NOW));
  const withAsm = ok(rules.sendRequest(d0, input({ services: services({ assembly: true, sourcing: true }) }), NOW));

  const rBare = bare.requests[0];
  const rAsm = withAsm.requests[0];
  const est = (r) => price.requestEstimateCents(r.parts, r.include, r.services, 20);
  assert.ok(est(rAsm) > est(rBare), "assembly and parts now cost money");
  const board = rAsm.parts[0].pcb;
  assert.ok(board.assembly, "the request's board has assembly on");
  assert.equal(board.assembly.partsSelection, "By Manufacturer", "Parts Sourcing ticked: the manufacturer buys the parts");
  assert.ok(withAsm.drafts[0].parts[0].pcb.assembly, "the draft keeps the same setting");

  // The quote the sample manufacturer sends prices the assembly too.
  const landed = sim.settle(withAsm, NOW + 60 * S).data;
  const q = landed.quotes.find((x) => x.requestId === rAsm.id);
  const landedBare = sim.settle(bare, NOW + 60 * S).data.quotes.find((x) => x.requestId === rBare.id);
  assert.ok(q.prices.length && landedBare.prices.length);
  assert.ok(q.prices[0].baseCents > landedBare.prices[0].baseCents);
});

test("U2: assembly without Parts Sourcing means you send the parts; unticking assembly takes it off", () => {
  const withAsm = { ...bareDraft(), parts: rules.partsForServices(bareDraft().parts, services({ assembly: true })) };
  assert.equal(withAsm.parts[0].pcb.assembly.partsSelection, "By Customer");
  const off = rules.partsForServices(withAsm.parts, services());
  assert.equal(off[0].pcb.assembly, null);
  const stencil = rules.partsForServices(bareDraft().parts, services({ stencil: true }));
  assert.ok(stencil[0].pcb.stencil);
  // A board that already had assembly settings keeps them.
  const kept = rules.partsForServices(
    [{ ...bareDraft().parts[0], pcb: { ...bareDraft().parts[0].pcb, assembly: { ...catalog.defaultAssembly(), pcbaType: "Standard" } } }],
    services({ assembly: true, sourcing: true }),
  );
  assert.equal(kept[0].pcb.assembly.pcbaType, "Standard");
});

test("U45: Re-Order works on a sample order even while a sample draft waits", () => {
  const seeded = seedData(NOW);
  const done = seeded.orders.find((o) => rules.orderStatusOf(o, NOW) === "completed" || rules.orderStatusOf(o, NOW) === "cancelled");
  assert.ok(done, "the sample work has a finished order");
  assert.ok(seeded.drafts.some((d) => d.projectId === null), "sample drafts carry no project");
  const r = rules.reorder(seeded, done.id, NOW);
  assert.equal(r.ok, true, r.ok ? "" : r.reason);
});

test("U45: two drafts of the same real project still share one slot", () => {
  const first = ok(rules.createDraft(data([]), bareDraft({ id: "a" }), NOW));
  const again = rules.createDraft(first, bareDraft({ id: "b" }), NOW);
  assert.equal(again.ok, true);
  assert.equal(again.id, "a", "the waiting draft opens");
  assert.equal(again.data.drafts.length, 1);
});

test("U42: one product's draft and the whole project's draft are kept apart", () => {
  const products = [
    { id: "hub", name: "Hub", job: null, bp: null },
    { id: "probe", name: "Probe", job: null, bp: null },
  ];
  // from-project needs real builds to make parts; use the drafts it would make, by hand.
  const project = bareDraft({ id: "proj-draft" });
  const productOnly = bareDraft({ id: "prod-draft", productId: "hub", projectName: "Desk Lamp · Hub" });
  const d1 = ok(rules.createDraft(data([]), productOnly, NOW));
  const d2 = rules.createDraft(d1, project, NOW);
  assert.equal(d2.ok, true);
  assert.equal(d2.id, "proj-draft", "the project's own draft is made, not the product's reopened");
  assert.equal(d2.data.drafts.length, 2);
  // A second press on the product reopens the product's draft.
  const d3 = rules.createDraft(d2.data, bareDraft({ id: "prod-draft-2", productId: "hub" }), NOW);
  assert.equal(d3.id, "prod-draft");
  // draftFromProject names a product's draft after both.
  const none = fromProject.draftFromProject({ id: "p", name: "Desk Lamp", image: null }, products, NOW, { productId: "hub", productName: "Hub" });
  assert.equal(none.ok, false, "nothing built in these products");
});
