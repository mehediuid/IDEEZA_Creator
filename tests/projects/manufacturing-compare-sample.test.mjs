// Comparing quotes on the sample request (U15). Owner 2026-11-30: "eta paini" — RFQ-1042 had one
// received quote (Pearl River's was due a day after planting), so nothing compared; the seed now
// has Pearl River's quote in and Isar still quoting, and an older record gets Pearl River's quote
// landed once, only while the sample request is untouched. Then: no separate table repeating the
// cards — each card carries its marks (quoteMarksOf).
import { test } from "node:test";
import assert from "node:assert/strict";

const { seedData, topUpSamples, SAMPLE_IDS } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const { quoteMarksOf } = await import("../../.tmp-test/lib/manufacturing/quotes-view.js");
const { settle } = await import("../../.tmp-test/lib/manufacturing/sim.js");

const NOW = new Date(2026, 10, 30, 10, 0).getTime();
const DAY = 24 * 60 * 60 * 1000;

const marksOf = (data) =>
  quoteMarksOf(
    data.quotes.filter((q) => q.requestId === "RFQ-1042"),
    (id) => data.requests.find((x) => x.id === id) ?? null,
    NOW,
  );

/** The record as the first seed planted it a day ago: four manufacturers, Pearl River still due. */
function olderRecord() {
  const d = seedData(NOW - DAY / 2);
  const pearl = d.quotes.find((q) => q.id === "QT-1042-2");
  const pending = { ...pearl, status: "pending", plan: { at: NOW + DAY / 2, answer: "quote" }, prices: [], receivedAt: undefined, validUntil: undefined, events: [pearl.events[0]] };
  return {
    ...d,
    requests: d.requests.map((r) => (r.id === "RFQ-1042" ? { ...r, manufacturerIds: r.manufacturerIds.slice(0, 4) } : r)),
    quotes: d.quotes.filter((q) => q.id !== "QT-1042-5").map((q) => (q.id === pearl.id ? pending : q)),
  };
}

test("the sample request has two quotes to compare, and every quote state", () => {
  const d = seedData(NOW);
  const m = marksOf(d);
  assert.deepEqual([...m.keys()], ["QT-1042-1", "QT-1042-2"]);
  assert.ok([...m.values()].some((x) => x.lowestAt.includes(100)));
  assert.deepEqual(d.requests.find((r) => r.id === "RFQ-1042").volumes, [100], "the sample asks one quantity");
  assert.ok([...m.values()].some((x) => x.shortestLead));
  assert.ok([...m.values()].every((x) => x.leftOut.length === 0), "both quote everything asked");
  assert.equal(d.quotes.find((q) => q.id === SAMPLE_IDS.quotes.pending).manufacturerId, "isar");
  assert.equal(topUpSamples(d).changed, false);
});

test("an older record: Pearl River's quote lands once, then there are two to compare", () => {
  const old = olderRecord();
  assert.equal(marksOf(settle(old, NOW).data).size, 1);
  const up = topUpSamples(old);
  assert.equal(up.changed, true);
  const landed = settle(up.data, NOW).data;
  assert.equal(landed.quotes.find((q) => q.id === "QT-1042-2").status, "received");
  assert.equal(marksOf(landed).size, 2);
  assert.equal(topUpSamples(up.data).changed, false);
  assert.equal(topUpSamples(landed).changed, false);
});

test("a sample request someone acted on is left as it is", () => {
  const old = olderRecord();
  const accepted = { ...old, quotes: old.quotes.map((q) => (q.id === "QT-1042-1" ? { ...q, status: "accepted", orderId: "ORD-102394" } : q)) };
  assert.equal(topUpSamples(accepted).changed, false);
  const withdrawn = { ...old, quotes: old.quotes.map((q) => (q.id === "QT-1042-2" ? { ...q, status: "withdrawn" } : q)) };
  assert.equal(topUpSamples(withdrawn).changed, false);
  const noRequest = { ...old, requests: old.requests.filter((r) => r.id !== "RFQ-1042") };
  assert.equal(topUpSamples(noRequest).changed, false);
});

test("a quote that leaves a service out says so and is never the Lowest cost", () => {
  const d = seedData(NOW);
  const pearl = d.quotes.find((q) => q.id === "QT-1042-2");
  // Pearl River leaves assembly out and is far cheaper: it isn't marked, and with one full quote
  // left nothing is marked at all.
  const cheap = { ...pearl, included: pearl.included.filter((s) => s !== "assembly"), prices: pearl.prices.map((p) => ({ ...p, baseCents: Math.round(p.baseCents / 4) })) };
  const m = marksOf({ ...d, quotes: d.quotes.map((q) => (q.id === pearl.id ? cheap : q)) });
  assert.deepEqual(m.get("QT-1042-2").leftOut, ["PCB Assembly (PCBA)"]);
  assert.deepEqual(m.get("QT-1042-2").lowestAt, []);
  assert.deepEqual(m.get("QT-1042-1").lowestAt, []);
  assert.equal(m.get("QT-1042-1").shortestLead, false);
});

test("an older record's sample targets written as totals become per unit, once", () => {
  const d = seedData(NOW);
  const OLD = { "RFQ-1042": 120000, "RFQ-1041": 90000, "RFQ-1038": 150000 };
  const old = {
    ...d,
    requests: d.requests.map((r) => (OLD[r.id] ? { ...r, targetCents: OLD[r.id] } : r)),
    orders: d.orders.map((o) => (OLD[o.requestId] ? { ...o, targetCents: OLD[o.requestId] } : o)),
  };
  const up = topUpSamples(old);
  assert.equal(up.changed, true);
  const req = (id) => up.data.requests.find((r) => r.id === id).targetCents;
  assert.deepEqual([req("RFQ-1042"), req("RFQ-1041"), req("RFQ-1038")], [1200, 900, 1500]);
  assert.ok(up.data.orders.filter((o) => OLD[o.requestId]).every((o) => o.targetCents === { "RFQ-1041": 900, "RFQ-1038": 1500 }[o.requestId]));
  assert.equal(topUpSamples(up.data).changed, false);
  // A target someone set on their own request is never touched.
  const own = { ...d, requests: [...d.requests, { ...d.requests[0], id: "RFQ-1050", draftId: "mine", targetCents: 120000 }] };
  assert.equal(topUpSamples(own).changed, false);
});

test("Lowest cost is per quantity: the cheaper one at 250 isn't the cheaper one at 100", () => {
  const d = seedData(NOW);
  const r = { ...d.requests.find((x) => x.id === "RFQ-1042"), volumes: [100, 250] };
  const price = (v, base) => ({ volume: v, baseCents: base, missingCreditCents: 0, substituteCents: 0, counterCents: 0 });
  const q1 = { ...d.quotes.find((q) => q.id === "QT-1042-1"), prices: [price(100, 200000), price(250, 600000)] };
  const q2 = { ...d.quotes.find((q) => q.id === "QT-1042-2"), prices: [price(100, 210000), price(250, 450000)] };
  const m = quoteMarksOf([q1, q2], () => r, NOW);
  assert.deepEqual(m.get(q1.id).lowestAt, [100]);
  assert.deepEqual(m.get(q2.id).lowestAt, [250]);
});

test("an older record's sample request that asked 100 and 250 asks 100 only, once", () => {
  const d = seedData(NOW);
  const r0 = d.requests.find((x) => x.id === "RFQ-1042");
  const twice = (q) => (q.requestId === "RFQ-1042" && q.prices.length ? { ...q, prices: [...q.prices, { ...q.prices[0], volume: 250 }] } : q);
  const old = { ...d, requests: d.requests.map((r) => (r === r0 ? { ...r, volumes: [100, 250] } : r)), quotes: d.quotes.map(twice) };
  const up = topUpSamples(old);
  assert.equal(up.changed, true);
  assert.deepEqual(up.data.requests.find((r) => r.id === "RFQ-1042").volumes, [100]);
  assert.ok(up.data.quotes.filter((q) => q.requestId === "RFQ-1042").every((q) => q.prices.every((p) => p.volume === 100)));
  assert.equal(topUpSamples(up.data).changed, false);
  // Left alone once a quantity was picked to accept.
  const picked = { ...old, quotes: old.quotes.map((q) => (q.id === "QT-1042-1" ? { ...q, acceptedVolume: 250 } : q)) };
  assert.ok(topUpSamples(picked).data.requests.find((r) => r.id === "RFQ-1042").volumes.length === 2);
});
