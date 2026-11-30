// The Dispute Center as the owner set it (2026-11-30, dispute.ts): IDEEZA writes to both with the
// rules; the manufacturer agrees or disagrees; IDEEZA asks the maker; agree ends it, disagree goes
// back — at most DISPUTE_ROUNDS rounds; then the lawyer's fee: both agree → court, a no → dismissed.
import { test } from "node:test";
import assert from "node:assert/strict";

const { seedData, SAMPLE_IDS } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const rules = await import("../../.tmp-test/lib/manufacturing/rules.js");
const { settle } = await import("../../.tmp-test/lib/manufacturing/sim.js");
const { MEDIATOR, YOU, DISPUTE_ROUNDS, DISPUTE_SECONDS, LAWYER_FEE_CENTS, fillYou } = await import("../../.tmp-test/lib/manufacturing/dispute.js");

const NOW = new Date(2026, 10, 30, 10, 0).getTime();
const ID = SAMPLE_IDS.orders.disputed;
const LATER = (n) => NOW + n * (DISPUTE_SECONDS + 1) * 1000;
const jpg = [{ name: "label.jpg", size: 1000, type: "image/jpeg" }];
const d = (data) => rules.orderOf(data, ID).dispute;
const ok = (r) => {
  assert.equal(r.ok, true, r.ok ? "" : r.reason);
  return r.data;
};

test("the sample case: the claim, IDEEZA to both with the rules, the manufacturer disagrees, IDEEZA asks you", () => {
  const data = seedData(NOW);
  const c = d(data);
  assert.deepEqual(c.messages.map((m) => [m.author, m.decision ?? null]), [
    ["you", null],
    ["ideeza", null],
    ["manufacturer", "disagree"],
    ["ideeza", null],
  ]);
  assert.equal(c.stage, "you");
  assert.equal(c.round, 1);
  const open = c.messages[1];
  assert.ok(open.text.startsWith(`Hello ${YOU} and `) && open.text.includes(MEDIATOR.name));
  assert.match(open.points.join(" "), /at most 3 times/);
  assert.match(fillYou(open.text, "Maya"), /^Hello Maya and \w+,[\s\S]*Maya asked for a refund/);
  assert.match(fillYou(open.text, null), /^Hello you and \w+,[\s\S]* You asked for a refund/);
  // No "you's", "you gets", "You then sees" with no name on the account.
  for (const t of [open.text, ...open.points, open.outro].map((x) => fillYou(x, null))) assert.doesNotMatch(t, /you's|you gets|You sees|You then sees|You disagrees|You agrees/);
  assert.match(c.messages[3].outro, /Do you agree\?.*Round 1 of 3\./);
  assert.equal(rules.orderStatusOf(rules.orderOf(data, ID), NOW), "disputed");
});

test("agree: the case closes, no refund, the order is completed", () => {
  const data = ok(rules.answerDispute(seedData(NOW), ID, { decision: "agree", text: "", files: [] }, NOW));
  assert.equal(d(data).stage, "resolved");
  assert.equal(d(data).outcome.kind, "released");
  assert.equal(rules.orderStatusOf(rules.orderOf(data, ID), NOW), "completed");
  assert.equal(rules.answerDispute(data, ID, { decision: "agree", text: "", files: [] }, NOW).ok, false);
});

test("disagree with evidence: IDEEZA takes it to the manufacturer, who agrees — refunded", () => {
  let data = ok(rules.answerDispute(seedData(NOW), ID, { decision: "disagree", text: "The batch label says HASL.", files: jpg }, NOW));
  assert.equal(d(data).stage, "respondent");
  assert.equal(d(data).round, 2);
  assert.match(d(data).messages.at(-1).text, /No agreement yet\. \{You\} wrote:\n“The batch label says HASL\.” \(1 file attached\)/);
  assert.equal(rules.answerDispute(data, ID, { decision: "agree", text: "", files: [] }, NOW).ok, false, "not your turn");
  data = settle(data, LATER(1)).data;
  assert.equal(d(data).stage, "resolved");
  assert.equal(d(data).outcome.kind, "refunded");
  assert.equal(rules.orderStatusOf(rules.orderOf(data, ID), LATER(1)), "refunded");
});

test("disagreeing without evidence goes back and forth 3 rounds, then the lawyer: both agree → court", () => {
  let data = seedData(NOW);
  let t = NOW;
  for (let round = 1; round < DISPUTE_ROUNDS; round++) {
    data = ok(rules.answerDispute(data, ID, { decision: "disagree", text: `Round ${round}: still wrong.`, files: [] }, t));
    t += (DISPUTE_SECONDS + 1) * 1000;
    data = settle(data, t).data;
    assert.equal(d(data).stage, "you");
    assert.equal(d(data).round, round + 1);
  }
  data = ok(rules.answerDispute(data, ID, { decision: "disagree", text: "Still wrong.", files: [] }, t));
  assert.equal(d(data).stage, "lawyer");
  assert.equal(d(data).lawyer.feeCents, LAWYER_FEE_CENTS);
  assert.match(d(data).messages.at(-1).text, /lawyer and an international court/);
  data = ok(rules.answerLawyer(data, ID, true, t + 1000));
  assert.equal(d(data).stage, "lawyer", "waiting for the manufacturer");
  data = settle(data, t + (DISPUTE_SECONDS + 1) * 1000).data;
  assert.equal(d(data).stage, "court");
  assert.equal(rules.orderStatusOf(rules.orderOf(data, ID), t + 60_000), "disputed");
});

test("saying no to the lawyer dismisses the dispute", () => {
  let data = seedData(NOW);
  let t = NOW;
  for (let round = 1; round <= DISPUTE_ROUNDS; round++) {
    data = ok(rules.answerDispute(data, ID, { decision: "disagree", text: "No.", files: [] }, t));
    t += (DISPUTE_SECONDS + 1) * 1000;
    if (round < DISPUTE_ROUNDS) data = settle(data, t).data;
  }
  data = ok(rules.answerLawyer(data, ID, false, t));
  assert.equal(d(data).stage, "dismissed");
  assert.equal(rules.orderStatusOf(rules.orderOf(data, ID), t), "completed");
  assert.equal(rules.answerLawyer(data, ID, true, t).ok, false);
});

test("a refund that isn't agreed opens a case the same way", () => {
  let data = seedData(NOW);
  const o = data.orders.find((x) => rules.orderStatusOf(x, NOW) === "delivered");
  data = ok(rules.requestRefund(data, o.id, { reason: "Damaged in shipping", cents: Math.round(o.totalCents * 0.9), text: "Half the boards arrived cracked." }, NOW));
  data = settle(data, NOW + 120_000).data;
  const c = rules.orderOf(data, o.id).dispute;
  assert.deepEqual(c.messages.map((m) => m.author), ["you", "ideeza", "manufacturer", "ideeza"]);
  assert.equal(c.messages[0].text, "Half the boards arrived cracked.");
  assert.equal(c.stage, "you");
});
