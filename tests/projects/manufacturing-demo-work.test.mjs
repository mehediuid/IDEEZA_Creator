// Manufacturing's sample work on the account's own projects (owner 2026-11-30: a new account is
// never blank, and what Manufacturing shows must match My projects). Every slot sits on a demo
// project, made from its build; an older record is rehomed, keeping the maker's own work.
import { test } from "node:test";
import assert from "node:assert/strict";

const { demoSeedOf } = await import("../../.tmp-test/lib/demo/demo-projects.js");
const { demoSeedRecord, withDemoCheckout, rehomeManufacturing, DEMO_HOMES } = await import("../../.tmp-test/lib/demo/demo-manufacturing.js");
const { buildsOf, productsOfProject } = await import("../../.tmp-test/lib/manual/project-read.js");
const { seedData } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const { manufacturingStatusOf } = await import("../../.tmp-test/lib/manufacturing/project-status.js");
const { orderStatusOf } = await import("../../.tmp-test/lib/manufacturing/rules.js");
const { settle } = await import("../../.tmp-test/lib/manufacturing/sim.js");
const { nextOrderId } = await import("../../.tmp-test/lib/manufacturing/ids.js");

const NOW = new Date(2026, 10, 30, 10, 0).getTime();
const DEMO = ["proj_demo_plant", "proj_demo_lamp", "proj_demo_band", "proj_demo_logger"];

function sourcesOf(now) {
  const seed = demoSeedOf(now);
  const out = {};
  for (const p of seed.projects) {
    const products = productsOfProject(p, buildsOf(p, seed.builds))
      .filter((x) => x.dropped === null)
      .map((x) => ({ id: x.id, name: x.name, job: x.built?.ref.job ?? null, bp: x.built?.product ?? null }));
    out[p.id] = { project: { id: p.id, name: p.name, image: null }, products };
  }
  return out;
}

const record = () => settle(withDemoCheckout(demoSeedRecord(sourcesOf(NOW), NOW), sourcesOf(NOW), NOW), NOW).data;

test("every sample sits on a project in My projects, except the bought copy", () => {
  const data = record();
  for (const d of data.drafts) {
    if (d.copy) continue;
    assert.ok(DEMO.includes(d.projectId), `${d.id} → ${d.projectId}`);
  }
  const names = { proj_demo_plant: "Smart Plant Pot", proj_demo_lamp: "Gesture LED Lamp", proj_demo_band: "Heart Rate Band", proj_demo_logger: "BLE Data Logger" };
  for (const o of data.orders) {
    const d = data.drafts.find((x) => x.id === o.draftId);
    assert.equal(o.projectName, names[d.projectId], o.id);
  }
  // The Draft tab: the logger's own board, not the sample drone's.
  const logger = data.drafts.find((d) => d.id === "s-mfd-drone");
  assert.equal(logger.projectId, "proj_demo_logger");
  assert.ok(logger.parts.some((p) => p.name === "LogTag PCB"));
  // RFQ-1042 in every quote state, on the band.
  assert.equal(data.drafts.find((d) => d.id === "s-mfd-hub").projectId, "proj_demo_band");
  const states = new Set(data.quotes.filter((q) => q.requestId === "RFQ-1042").map((q) => q.status));
  for (const s of ["received", "declined", "expired", "pending"]) assert.ok(states.has(s), s);
  // Each order is where DEMO_HOMES puts it, every status still there.
  for (const [n, projectId] of Object.entries(DEMO_HOMES.orders)) {
    const o = data.orders.find((x) => x.id === `ORD-${n}`);
    assert.equal(data.drafts.find((d) => d.id === o.draftId).projectId, projectId, n);
  }
  const statuses = new Set(data.orders.map((o) => orderStatusOf(o, NOW)));
  for (const s of ["accepted", "shipped", "delivered", "refund_requested", "disputed", "cancel_requested", "completed", "refunded", "cancelled"]) assert.ok(statuses.has(s), s);
  // The lamp's checkout is left unpaid; every project page has a Manufacturing line.
  assert.ok(data.quotes.some((q) => q.acceptedVolume === 50 && !q.orderId));
  for (const id of DEMO) assert.ok(manufacturingStatusOf(data, { projectId: id }, NOW), id);
  assert.equal(nextOrderId(data), "ORD-102394");
});

test("an older record is rehomed: samples on made-up projects out, the maker's own work kept", () => {
  const old = seedData(NOW);
  const own = { ...old.drafts[0], id: "mfd_mine", projectId: "proj_demo_plant", projectName: "Smart Plant Pot", sample: undefined };
  // The maker paid an order on a sample draft once: that thread stays.
  const paidOn = old.orders[1];
  const mineOrder = { ...paidOn, id: "ORD-102400", sample: undefined };
  const before = { ...old, drafts: [own, ...old.drafts], orders: [...old.orders, mineOrder] };
  const merged = withDemoCheckout(rehomeManufacturing(before, demoSeedRecord(sourcesOf(NOW), NOW)), sourcesOf(NOW), NOW);
  assert.ok(merged.drafts.some((d) => d.id === "mfd_mine"));
  assert.ok(merged.orders.some((o) => o.id === "ORD-102400"));
  assert.ok(merged.drafts.some((d) => d.id === paidOn.draftId), "the thread under the maker's order stays");
  const madeUp = merged.drafts.filter((d) => !d.copy && !d.projectId && d.id !== paidOn.draftId);
  assert.deepEqual(madeUp.map((d) => d.id), []);
  assert.equal(merged.drafts.find((d) => d.id === "s-mfd-hub").projectId, "proj_demo_band");
  // Once: running it again changes nothing.
  const again = withDemoCheckout(rehomeManufacturing(merged, demoSeedRecord(sourcesOf(NOW), NOW)), sourcesOf(NOW), NOW);
  assert.equal(again.drafts.length, merged.drafts.length);
  assert.equal(again.orders.length, merged.orders.length);
});

test("without projects the sample keeps its own made-up projects (tests, an empty browser)", () => {
  const plain = seedData(NOW);
  assert.equal(plain.drafts.find((d) => d.id === "s-mfd-drone").projectName, "Complete Drone System");
  assert.equal(plain.drafts.find((d) => d.id === "s-mfd-drone").projectId, null);
});
