// The phone's run keeper (phone AI flow, phase 1): which IDEEZA AI runs keep moving while the person is off the run
// screen. The engine only moves while something calls it, so a run with engine work left (reading, thinking about
// answers, drawing, the build, a change, Version 1, the settling after the build) is kept, the one on screen always,
// at most KEEP_AT_MOST in all, newest first.
import { test } from "node:test";
import assert from "node:assert/strict";

const { KEEP_AT_MOST, jobOfChat, runHasWork, keptRunIds } = await import("../../.tmp-test/lib/ai-run/keeper.js");

const NOW = 1_800_000_000_000;
const chat = (id, setup = "answered") => ({ id, title: id, turns: [{ id: "s", role: "setup", status: setup, ts: NOW }], createdAt: NOW, updatedAt: NOW });
const run = (chatId, extra = {}) => ({ chatId, createdAt: NOW, messages: [], questions: [], changes: [], versions: [{ n: 1, productId: "primary", label: "First build", at: NOW }], current: {}, ...extra });
const job = (chatId, status, extra = {}) => ({ id: `b_${chatId}`, chatId, status, createdAt: NOW - 60_000, updatedAt: NOW - 10 * 60_000, ...extra });

test("KEEPER-1 a run with engine work left is kept; a settled one isn't", () => {
  assert.equal(runHasWork(run("a"), chat("a", "loading"), null, NOW), true, "reading the idea");
  assert.equal(runHasWork(run("a", { brief: { thinking: { at: NOW } } }), chat("a", "asking"), null, NOW), true, "thinking about the answers");
  assert.equal(runHasWork(run("a"), chat("a", "asking"), null, NOW), false, "waiting on the person's answers");
  assert.equal(runHasWork(run("a"), chat("a"), null, NOW), true, "drawing, then booking");
  assert.equal(runHasWork(run("a"), chat("a"), job("a", "running"), NOW), true, "the build runs");
  assert.equal(runHasWork(run("a", { changes: [{ status: "running" }] }), chat("a"), job("a", "ready"), NOW), true, "a change runs");
  assert.equal(runHasWork(run("a", { versions: [] }), chat("a"), job("a", "ready"), NOW), true, "Version 1 still to make");
  assert.equal(runHasWork(run("a"), chat("a"), job("a", "ready", { updatedAt: NOW - 30_000 }), NOW), true, "settling after the build");
  assert.equal(runHasWork(run("a"), chat("a"), job("a", "ready"), NOW), false, "settled");
  assert.equal(runHasWork(run("a"), null, null, NOW), false, "no chat");
  // A build that ended partial or failed never makes Version 1: it settles like a finished one.
  assert.equal(runHasWork(run("a", { versions: [] }), chat("a"), job("a", "partial"), NOW), false, "partial build, settled");
  assert.equal(runHasWork(run("a", { versions: [] }), chat("a"), job("a", "failed"), NOW), false, "failed build, settled");
  assert.equal(runHasWork(run("a", { versions: [] }), chat("a"), job("a", "ready"), NOW), true, "ready build, Version 1 to make");
  // A picture that didn't come out waits for Try again; one drawing again is work.
  const drew = (status, extra = []) => ({ ...chat("a"), turns: [{ id: "s", role: "setup", status: "answered", ts: NOW }, { id: "p1", role: "assistant", status, ts: NOW }, ...extra] });
  assert.equal(runHasWork(run("a"), drew("failed"), null, NOW), false, "picture failed");
  assert.equal(runHasWork(run("a"), drew("failed", [{ id: "p2", role: "assistant", status: "pending", ts: NOW + 1 }]), null, NOW), true, "drawing it again");
  assert.equal(runHasWork(run("a"), drew("ready"), null, NOW), true, "picture ready, booking the build");
});

test("KEEPER-2 the one on screen first, then the newest working, at most KEEP_AT_MOST", () => {
  const ids = ["a", "b", "c", "d", "e"];
  const runs = Object.fromEntries(ids.map((id, i) => [id, run(id, { createdAt: NOW + i })]));
  const chats = ids.map((id) => chat(id, "loading"));
  const kept = keptRunIds(runs, chats, [], ["a"], NOW);
  assert.equal(kept[0], "a");
  assert.equal(kept.length, KEEP_AT_MOST);
  assert.deepEqual(kept.slice(1), ["e", "d"]);
  // Nothing working: only the one on screen.
  const idle = keptRunIds(runs, ids.map((id) => chat(id)), ids.map((id) => job(id, "ready")), ["c"], NOW);
  assert.deepEqual(idle, ["c"]);
  // A screen showing a chat with no run keeps nothing for it.
  assert.deepEqual(keptRunIds({}, [], [], ["zzz"], NOW), []);
});

test("KEEPER-3 a chat's newest build is its job", () => {
  const builds = [job("a", "ready", { id: "old", createdAt: NOW - 9 }), job("a", "running", { id: "new", createdAt: NOW }), job("b", "ready")];
  assert.equal(jobOfChat(builds, "a").id, "new");
  assert.equal(jobOfChat(builds, "x"), null);
});
