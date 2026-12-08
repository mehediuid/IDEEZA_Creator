// The AI workspace's agent view (owner 2026-12-06, plan XqoVdZmhUGQ1WyYCR3PZRk): what a typed message means.
import { test } from "node:test";
import assert from "node:assert/strict";

const { replyIntentOf, boldRuns, normWords, callArgs } = await import("../../.tmp-test/lib/ai-run/agent-words.js");

const NONE = { proposed: false, question: null, issue: null, paused: false, failed: false };
const Q = { suggested: "Li-ion 2,000 mAh", options: [{ id: "lipo-1000", name: "LiPo 1,000 mAh" }, { id: "aa-3", name: "AA ×3" }] };

test("a priced change: go / yes / ok start it, no / cancel drop it (D6)", () => {
  for (const t of ["go", "Yes", "ok!", "do it", "go ahead", "Sounds good", "do what you think is best"]) {
    assert.equal(replyIntentOf(t, { ...NONE, proposed: true }).kind, "go", t);
  }
  for (const t of ["no", "Cancel", "not now", "never mind"]) {
    assert.equal(replyIntentOf(t, { ...NONE, proposed: true }).kind, "cancel", t);
  }
});

test("a question: ok / best keeps the suggestion, an option's name picks it, the rest is a change", () => {
  assert.equal(replyIntentOf("ok", { ...NONE, question: Q }).kind, "keepSuggested");
  assert.equal(replyIntentOf("do waht you think is best", { ...NONE, question: Q }).kind, "keepSuggested");
  assert.deepEqual(replyIntentOf("use the LiPo 1,000 mAh", { ...NONE, question: Q }), { kind: "pickOther", id: "lipo-1000" });
  assert.deepEqual(replyIntentOf("lipo please", { ...NONE, question: Q }), { kind: "pickOther", id: "lipo-1000" });
  assert.equal(replyIntentOf("make the case matte black", { ...NONE, question: Q }).kind, "change");
});

test("an issue: fix it fixes (or notes a check that can't be fixed), keep it keeps", () => {
  assert.equal(replyIntentOf("fix it", { ...NONE, issue: { fixable: true } }).kind, "fixIssue");
  assert.equal(replyIntentOf("Fix it please", { ...NONE, issue: { fixable: true } }).kind, "fixIssue");
  assert.equal(replyIntentOf("fix it", { ...NONE, issue: { fixable: false } }).kind, "keepIssue");
  assert.equal(replyIntentOf("keep it as is", { ...NONE, issue: { fixable: true } }).kind, "keepIssue");
  assert.equal(replyIntentOf("got it", { ...NONE, issue: { fixable: false } }).kind, "keepIssue");
});

test("after Stop, continue carries on (D8); try again only when something failed", () => {
  assert.equal(replyIntentOf("continue", { ...NONE, paused: true }).kind, "resume");
  assert.equal(replyIntentOf("go", { ...NONE, paused: true }).kind, "resume");
  assert.equal(replyIntentOf("continue", NONE).kind, "change");
  assert.equal(replyIntentOf("try again", { ...NONE, failed: true }).kind, "retry");
  assert.equal(replyIntentOf("try again", NONE).kind, "change");
});

test("a priced change wins over the question and the issue", () => {
  assert.equal(replyIntentOf("yes", { ...NONE, proposed: true, question: Q, issue: { fixable: true } }).kind, "go");
});

test("bold runs and call arguments", () => {
  assert.deepEqual(boldRuns("I couldn't finish the **cordless** revision."), [
    { text: "I couldn't finish the ", bold: false },
    { text: "cordless", bold: true },
    { text: " revision.", bold: false },
  ]);
  assert.equal(normWords("Do waht you think is best!"), "do waht you think is best");
  const cut = callArgs("Routed 5 V plug-in board, ivory housing with rear port and a long tail", 20);
  assert.ok(cut.length <= 20 && cut.endsWith("…"), cut);
  assert.equal(callArgs("Lamp"), "Lamp");
});
