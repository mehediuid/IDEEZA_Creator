// The new credit unit (owner 2026-12-14, business case 8U3dfxrJwiqvVcrqBAdVUY): a Medium product
// went from 8 credits to 100, so every pack, plan and setting moved ×12.5. A ledger or a setting
// saved before is read once at ×12.5, so nobody's credits are worth less than before.
import { test } from "node:test";
import assert from "node:assert/strict";

const U = await import("../../.tmp-test/lib/create/credit-unit.js");
const C = await import("../../.tmp-test/lib/create/credits.js");
const S = await import("../../.tmp-test/lib/settings/prefs.js");

test("unit 1 → unit 2 is ×12.5, rounded the same way either sign", () => {
  assert.equal(U.CREDIT_UNIT, 2);
  assert.equal(U.toCurrentUnit(8), 100);
  assert.equal(U.toCurrentUnit(-8), -100);
  assert.equal(U.toCurrentUnit(1), 13);
  assert.equal(U.toCurrentUnit(-1), -13, "a charge and its refund still cancel");
  assert.equal(U.toCurrentUnit(0), 0);
});

test("an old ledger: every line ×12.5, the balance its lines again, bonuses too, dollars never", () => {
  const old = {
    balance: 14,
    ledger: [
      { id: "s", delta: 8, reason: "seed", ts: 1 },
      { id: "g", delta: 10, reason: "grant", pack: "Free", orderId: "grant_free", ts: 2 },
      { id: "p", delta: 200, reason: "purchase", bonus: 20, price: 10, pack: "Pro", orderId: "o", ts: 3 },
      { id: "b", delta: -8, reason: "build", buildId: "b1", ts: 4 },
      { id: "c", delta: -1, reason: "concept", buildId: "t1", ts: 5 },
      { id: "r", delta: 1, reason: "refund", buildId: "t1", ts: 6 },
      { id: "b2", delta: -196, reason: "build", buildId: "b2", ts: 7 },
    ],
  };
  const now = C.inCurrentUnit(old);
  assert.deepEqual(now.ledger.map((e) => e.delta), [100, 125, 2500, -100, -13, 13, -2450]);
  assert.equal(now.balance, 175, "the sum of the lines");
  assert.equal(now.ledger[2].bonus, 250);
  assert.equal(now.ledger[2].price, 10, "dollars never move");
});

test("old settings: Running low and the monthly limit ×12.5 once; new ones as saved; dollars never", () => {
  const old = S.normalizeSettings({ credits: { lowAt: 8, monthlyCap: 40, confirmAbove: 10 } });
  assert.equal(old.credits.unit, 2);
  assert.equal(old.credits.lowAt, 100);
  assert.equal(old.credits.monthlyCap, 500);
  assert.equal(old.credits.confirmAbove, 10, "an amount in dollars");
  const again = S.normalizeSettings(old);
  assert.equal(again.credits.lowAt, 100, "read once: saved with the new unit, it stays");
  assert.equal(S.normalizeSettings({}).credits.lowAt, 100, "the default: one Medium product");
  assert.equal(S.DEFAULT_SETTINGS.credits.lowAt, 100);
});
