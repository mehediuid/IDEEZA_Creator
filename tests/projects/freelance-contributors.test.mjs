// The sample people on a project's Contributors tab (lib/freelance/contributor-samples.ts; G19, Prototype only).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAMPLE_CONTRIBUTORS_KEY,
  SAMPLE_CONTRIBUTORS_PROJECT,
  SAMPLE_JOB,
  plantsOn,
  sampleContributorsOf,
} from "../../.tmp-test/lib/freelance/contributor-samples.js";
import { contributorsIn } from "../../.tmp-test/lib/manual/contributors.js";
import { requestsOf, statusOf, tabCounts } from "../../.tmp-test/lib/manual/contributor-access.js";
import { ownershipOf } from "../../.tmp-test/lib/manual/ownership.js";

const NOW = Date.parse("2026-11-26T12:00:00");

test("planted once per account on the demo Heart Rate Band, under a work key", () => {
  assert.equal(SAMPLE_CONTRIBUTORS_PROJECT, "proj_demo_band");
  assert.match(SAMPLE_CONTRIBUTORS_KEY, /^ideeza:/, "rides with the account's work (work-vault.ts)");
  assert.equal(plantsOn({ contributors: [] }), true);
  assert.equal(plantsOn({}), true);
  assert.equal(plantsOn({ contributors: [{ id: "ctb_x" }] }), false, "a maker's own people are never mixed in");
  assert.equal(plantsOn(null), false);
});

test("every state the Figma draws is there, and the rows read back as stored", () => {
  const list = sampleContributorsOf(NOW);
  assert.equal(contributorsIn(list), list, "the normalizer keeps them as they are");
  assert.deepEqual(
    new Set(list.map((c) => statusOf(c, NOW))),
    new Set(["active", "invited", "requested", "declined", "revoked", "ended"]),
  );
  assert.deepEqual(tabCounts(list, NOW), { all: 10, requests: 2, active: 5, ended: 3 });
  assert.deepEqual(new Set(list.map((c) => c.role)), new Set(["viewer", "editor", "coOwner", "freelancer"]));
});

test("the two requests come from the sample job post, newest first; one already has view access", () => {
  const asks = requestsOf(sampleContributorsOf(NOW));
  assert.equal(asks.length, 2);
  for (const c of asks) {
    assert.equal(c.source, "job");
    assert.equal(c.jobId, SAMPLE_JOB.id);
    assert.equal(c.jobTitle, "Smart Home Hub PCB");
  }
  assert.equal(asks[0].wantedAccess, "view");
  assert.equal(asks[1].wantedAccess, "edit");
  assert.equal(asks[1].access, "view");
});

test("the one Owner's 10% is the only share, so the maker keeps 90%", () => {
  const split = ownershipOf({ createdAt: NOW - 30 * 86_400_000, contributors: sampleContributorsOf(NOW), sales: [], listedPercent: 0 });
  assert.equal(split.maker, 90);
});
