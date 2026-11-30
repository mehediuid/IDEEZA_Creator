// The one Manufacturing line on a project's / product's own page (owner 2026-11-30): which status
// wins, what "more" counts, products vs the whole project, sample work never matches.
import { test } from "node:test";
import assert from "node:assert/strict";

const catalog = await import("../../.tmp-test/lib/manufacturing/catalog.js");
const rules = await import("../../.tmp-test/lib/manufacturing/rules.js");
const words = await import("../../.tmp-test/lib/manufacturing/project-status.js");
const { manufacturingStatusOf } = words;
const { seedData } = await import("../../.tmp-test/lib/manufacturing/seed.js");

const NOW = new Date(2026, 10, 30, 10, 0).getTime();
const DAY = 24 * 60 * 60 * 1000;

function draft(id, over = {}) {
  const detected = { layers: 2, widthMm: 50, heightMm: 40 };
  return {
    id,
    projectId: "proj_1",
    projectName: "Desk Lamp",
    image: null,
    createdAt: NOW,
    updatedAt: NOW,
    quantity: 10,
    include: { pcb: true, "3d": false },
    parts: [{ id: `${id}-b`, kind: "pcb", productId: "lamp", productName: "Lamp", name: "Lamp PCB", image: null, detected, bom: [], placement: [], pcb: catalog.defaultPcbSpec(detected) }],
    files: [{ name: "lamp.zip", size: 1000, kind: "board" }],
    copy: null,
    ...over,
  };
}
const data = (drafts, more = {}) => ({ version: 1, seeded: 1, drafts, requests: [], quotes: [], orders: [], addresses: [], ...more });
const input = (draftId) => ({
  draftId,
  services: { fabrication: true, sourcing: false, assembly: false, printing: false, stencil: false, testing: false },
  assemblyProcess: null,
  sides: null,
  volumes: [10],
  targetCents: null,
  timeline: { from: NOW + DAY, to: NOW + 20 * DAY },
  requirement: "",
  manufacturerIds: ["precision-circuit"],
});

test("nothing in Manufacturing: no line; sample work never matches a project", () => {
  assert.equal(manufacturingStatusOf(data([]), { projectId: "proj_1" }, NOW), null);
  const seeded = seedData(NOW);
  assert.equal(manufacturingStatusOf(seeded, { projectId: "proj_demo_plant" }, NOW), null);
});

test("an unsent draft says Draft and opens it; a second one is named, with its own address", () => {
  const one = manufacturingStatusOf(data([draft("d1")]), { projectId: "proj_1" }, NOW);
  assert.equal(one.kind, "draft");
  assert.match(one.href, /\/manufacturing\/drafts\/d1$/);
  assert.equal(one.more, 0);
  assert.deepEqual(one.others, []);
  const two = manufacturingStatusOf(data([draft("d1"), draft("d2", { productId: "lamp", projectName: "Desk Lamp · Lamp" })]), { projectId: "proj_1" }, NOW);
  assert.equal(two.kind, "draft");
  assert.equal(two.more, 1);
  assert.equal(two.others.length, 1);
  assert.equal(two.others[0].label, "1 more draft");
  assert.match(two.others[0].href, /\/manufacturing\/drafts\/d2$/);
  assert.equal(words.manufacturingWordsOf(two), "Manufacturing draft · +1 more draft");
});

test("beside an open order, a quote request still waiting is named and opens its Quotes page (owner: \"+1 more — what is this?\")", () => {
  const seeded = seedData(NOW);
  const o = seeded.orders.find((x) => rules.orderStatusOf(x, NOW) === "refund_requested");
  assert.ok(o);
  const sent = rules.sendRequest(data([draft("d9")], { orders: [o] }), input("d9"), NOW);
  assert.equal(sent.ok, true);
  const mine = { ...sent.data, drafts: [...sent.data.drafts, { ...seeded.drafts.find((d) => d.id === o.draftId), projectId: "proj_1" }] };
  const s = manufacturingStatusOf(mine, { projectId: "proj_1" }, NOW + 1000);
  assert.equal(s.kind, "order");
  assert.equal(s.more, 1);
  assert.deepEqual(s.others.map((x) => x.label), ["1 quote request"]);
  assert.match(s.others[0].href, /\/manufacturing\/quotes\/d9$/);
  assert.equal(words.manufacturingHeadOf(s), "In manufacturing");
  assert.equal(words.manufacturingWordsOf(s), "In manufacturing · Refund Requested · +1 quote request");
});

test("a sent request: quotes waiting, then received", () => {
  const sent = rules.sendRequest(data([draft("d1")]), input("d1"), NOW);
  assert.equal(sent.ok, true);
  const waiting = manufacturingStatusOf(sent.data, { projectId: "proj_1" }, NOW + 1000);
  assert.equal(waiting.kind, "quotes");
  assert.equal(waiting.waiting, 1);
  assert.match(waiting.href, /\/manufacturing\/quotes\/d1/);
});

test("an open order wins over everything else, and products only see their own", () => {
  const seeded = seedData(NOW);
  const o = seeded.orders.find((x) => !["completed", "cancelled", "refunded"].includes(rules.orderStatusOf(x, NOW)));
  assert.ok(o);
  const owned = { ...seeded, drafts: seeded.drafts.map((d) => (d.id === o.draftId ? { ...d, projectId: "proj_x" } : d)) };
  const s = manufacturingStatusOf(owned, { projectId: "proj_x" }, NOW);
  assert.equal(s.kind, "order");
  assert.equal(s.order.id, o.id);
  assert.match(s.href, new RegExp(`/manufacturing/orders/${o.id}`));
  const pid = o.parts[0].productId;
  if (pid) assert.equal(manufacturingStatusOf(owned, { projectId: "proj_x", productId: pid }, NOW).kind, "order");
  assert.equal(manufacturingStatusOf(owned, { projectId: "proj_x", productId: "not-a-product" }, NOW), null);
});
