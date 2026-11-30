// The demo projects' manufacturing (owner 2026-11-30: a new account is never blank in Manufacturing;
// every kind of data there to try). Each demo project gets its stage from its own build, through
// the same rules a person's clicks use, and a project the maker already sent is left alone.
import { test } from "node:test";
import assert from "node:assert/strict";

const { demoSeedOf } = await import("../../.tmp-test/lib/demo/demo-projects.js");
const { withDemoProjectWork, DEMO_MANUFACTURING_STAGES } = await import("../../.tmp-test/lib/demo/demo-manufacturing.js");
const { buildsOf, productsOfProject } = await import("../../.tmp-test/lib/manual/project-read.js");
const { seedData } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const { manufacturingStatusOf } = await import("../../.tmp-test/lib/manufacturing/project-status.js");
const { settle } = await import("../../.tmp-test/lib/manufacturing/sim.js");
const { nextOrderId, nextRequestId } = await import("../../.tmp-test/lib/manufacturing/ids.js");

const NOW = new Date(2026, 10, 30, 10, 0).getTime();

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

test("every demo project gets its stage, made from its own build", () => {
  const data = settle(withDemoProjectWork(seedData(NOW), sourcesOf(NOW), NOW), NOW).data;
  const kinds = Object.fromEntries(Object.keys(DEMO_MANUFACTURING_STAGES).map((id) => [id, manufacturingStatusOf(data, { projectId: id }, NOW)?.kind ?? null]));
  assert.deepEqual(kinds, { proj_demo_logger: "draft", proj_demo_band: "quotes", proj_demo_lamp: "checkout", proj_demo_plant: "order" });
  // The order is in production, the drafts carry the project's own board and picture.
  const plant = manufacturingStatusOf(data, { projectId: "proj_demo_plant" }, NOW);
  assert.equal(plant.status, "in_progress");
  const logger = data.drafts.find((d) => d.projectId === "proj_demo_logger");
  assert.ok(logger.parts.some((p) => p.kind === "pcb" && p.name === "LogTag PCB"));
  assert.match(logger.image, /ble-logger/);
  // The band's request asked 100 and also priced 250; two quotes came, one request was withdrawn.
  const bandDraft = data.drafts.find((d) => d.projectId === "proj_demo_band");
  const r = data.requests.find((x) => x.draftId === bandDraft.id);
  assert.deepEqual(r.volumes, [100, 250]);
  const states = data.quotes.filter((q) => q.requestId === r.id).map((q) => q.status).sort();
  assert.ok(states.includes("withdrawn"));
  assert.equal(states.filter((s) => s === "received").length, 2);
  // A person's next request and order still count up from the top.
  assert.equal(nextOrderId(data), "ORD-102394");
  assert.ok(Number(nextRequestId(data).slice(4)) > 1042);
});

test("a demo project the maker already sent keeps only its own work; the rest is added once", () => {
  const base = seedData(NOW);
  const own = { ...base.drafts[0], id: "mfd_mine", projectId: "proj_demo_plant", sample: undefined };
  const data = withDemoProjectWork({ ...base, drafts: [own, ...base.drafts] }, sourcesOf(NOW), NOW);
  assert.equal(data.drafts.filter((d) => d.projectId === "proj_demo_plant").length, 1);
  assert.equal(data.orders.some((o) => o.id === "ORD-102383"), false);
  const again = withDemoProjectWork(data, sourcesOf(NOW), NOW);
  assert.equal(again.drafts.length, data.drafts.length);
  assert.equal(again.requests.length, data.requests.length);
});
