// Update NFT (dev gap list 2026-12-06, item 1): Earn › Sell's Main NFT panel says whether the NFT shows
// the project as it is, sends the new details to IDEEZA, and follows the request.
import { test } from "node:test";
import assert from "node:assert/strict";

const u = await import("../../.tmp-test/lib/market/nft-update.js");

const meta = (name, at, extra = {}) => ({ name, description: "A lamp", products: [{ id: "prd_1", name: "Lamp" }], cover: null, at, ...extra });
const listing = (metadata) => ({ id: "lst_1", projectId: "p1", slot: "main", status: "live", metadata });
const base = { projectId: "p1", store: u.EMPTY_NFT_UPDATES, listings: [], paused: false };

test("no record says what the NFT holds: null, then a baseline makes it up to date since the mint", () => {
  assert.equal(u.nftDetailsViewOf({ ...base, current: meta("Lamp", 50), now: 50 }), null);
  const store = u.withBaseline(u.EMPTY_NFT_UPDATES, "p1", meta("Lamp", 10));
  assert.deepEqual(u.nftDetailsViewOf({ ...base, store, current: meta("Lamp", 50), now: 50 }), { kind: "upToDate", since: 10, via: "mint" });
  // A second baseline never replaces the first.
  assert.equal(u.withBaseline(store, "p1", meta("Other", 99)), store);
});

test("a rename after the listing reads out of date; paused, the relist sends it", () => {
  const listings = [listing(meta("Lamp", 20))];
  const v = u.nftDetailsViewOf({ ...base, listings, current: meta("Desk Lamp", 60), now: 60 });
  assert.deepEqual(v, { kind: "changed", changes: ["the name"], since: 20, rejected: null });
  assert.deepEqual(u.nftDetailsViewOf({ ...base, listings, paused: true, current: meta("Desk Lamp", 60), now: 60 }), { kind: "relist", changes: ["the name"] });
});

test("a request waits, then the NFT holds what was sent", () => {
  const listings = [listing(meta("Lamp", 20))];
  const req = { id: "r1", projectId: "p1", at: 100, details: meta("Desk Lamp", 100), changes: ["the name"] };
  const store = u.withRequest(u.EMPTY_NFT_UPDATES, req, 100);
  const waiting = u.nftDetailsViewOf({ ...base, store, listings, current: meta("Desk Lamp", 110), now: 110 });
  assert.equal(waiting.kind, "waiting");
  assert.equal(u.requestStateOf(req, 100 + u.NFT_REVIEW_MS - 1), "waiting");
  const done = u.nftDetailsViewOf({ ...base, store, listings, current: meta("Desk Lamp", 0), now: 100 + u.NFT_REVIEW_MS });
  assert.deepEqual(done, { kind: "upToDate", since: 100 + u.NFT_REVIEW_MS, via: "update" });
});

test("cancel and turn down only while it waits; a turned-down request shows on the out-of-date state", () => {
  const listings = [listing(meta("Lamp", 20))];
  const req = { id: "r1", projectId: "p1", at: 100, details: meta("Desk Lamp", 100), changes: ["the name"] };
  const sent = u.withRequest(u.EMPTY_NFT_UPDATES, req, 100);
  const cancelled = u.withCancelled(sent, "r1", 105);
  assert.equal(u.requestStateOf(cancelled.requests[0], 200), "cancelled");
  const cv = u.nftDetailsViewOf({ ...base, store: cancelled, listings, current: meta("Desk Lamp", 200), now: 200 });
  assert.deepEqual(cv, { kind: "changed", changes: ["the name"], since: 20, rejected: null });

  const rejected = u.withRejected(sent, "r1", 105);
  const rv = u.nftDetailsViewOf({ ...base, store: rejected, listings, current: meta("Desk Lamp", 200), now: 200 });
  assert.equal(rv.kind, "changed");
  assert.equal(rv.rejected.id, "r1");
  assert.equal(rv.rejected.rejected.reason, "The name doesn't follow IDEEZA's listing rules. Change it, then send it again.");
  assert.match(u.sampleRejectReason(["1 product added"]), /^The new details don't follow/);
  // Too late: once updated, neither applies.
  const late = u.withCancelled(sent, "r1", 100 + u.NFT_REVIEW_MS);
  assert.equal(u.requestStateOf(late.requests[0], 100 + u.NFT_REVIEW_MS), "updated");
});

test("a new request replaces one still waiting; changesText joins with and", () => {
  const a = { id: "a", projectId: "p1", at: 100, details: meta("A", 100), changes: ["the name"] };
  const b = { id: "b", projectId: "p1", at: 101, details: meta("B", 101), changes: ["the name", "the cover"] };
  const s = u.withRequest(u.withRequest(u.EMPTY_NFT_UPDATES, a, 100), b, 101);
  assert.deepEqual(s.requests.map((r) => r.id), ["b"]);
  assert.equal(u.changesText(["the name"]), "the name");
  assert.equal(u.changesText(["the name", "the cover", "1 product added"]), "the name, the cover and 1 product added");
});

test("decodeNftUpdates keeps well-formed records only", () => {
  const raw = JSON.stringify({ version: 1, requests: [{ id: "r", projectId: "p1", at: 1, details: meta("L", 1), changes: ["the name", 3] }, { id: "x" }], baselines: [{ projectId: "p1", details: meta("L", 1) }, { projectId: "p2" }] });
  const s = u.decodeNftUpdates(raw);
  assert.deepEqual(s.requests.map((r) => r.changes), [["the name"]]);
  assert.equal(s.baselines.length, 1);
  assert.deepEqual(u.decodeNftUpdates("nope"), u.EMPTY_NFT_UPDATES);
});
