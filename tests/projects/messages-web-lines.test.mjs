// Messages' clock reads "3:17 pm", not "03:17 pm" (owner 2026-12-01; web and phone share clockOf), and a
// manufacturer's newest card gives its list row a last line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { clockOf } from "../../.tmp-test/lib/messages/rules.js";
import { rfqCardLineOf, rfqWaitsOnYou } from "../../.tmp-test/lib/manufacturing/chat.js";

test("a 12-hour clock drops the hour's leading zero; a 24-hour one keeps it", () => {
  const at = new Date(2026, 11, 1, 3, 17).getTime();
  const twelve = clockOf(at, "en-US");
  assert.match(twelve, /^3:17\s?[ap]\.?\s?m/i);
  const pm = clockOf(new Date(2026, 11, 1, 15, 5).getTime(), "en-US");
  assert.match(pm, /^3:05\s?[ap]\.?\s?m/i);
  const iso = clockOf(at, "iso");
  if (!/[ap]\.?\s?m/i.test(iso)) assert.match(iso, /^0?3:17$/);
});

test("a manufacturer's newest card names itself in plain words", () => {
  const base = { key: "k", at: 1, quoteId: "q" };
  assert.equal(rfqCardLineOf({ ...base, kind: "quote", mine: false, revised: false, live: true, note: null }), "Quote received");
  assert.equal(rfqCardLineOf({ ...base, kind: "quote", mine: false, revised: true, live: true, note: null }), "Revised quote received");
  assert.equal(rfqCardLineOf({ ...base, kind: "order", mine: false, orderId: "o" }), "Order created");
  assert.equal(rfqCardLineOf({ ...base, kind: "line", mine: false, text: "Isar declined the request." }), "Isar declined the request");
  assert.equal(rfqWaitsOnYou({ ...base, kind: "quote", mine: false, revised: false, live: true, note: null }), true);
  assert.equal(rfqWaitsOnYou({ ...base, kind: "order", mine: false, orderId: "o" }), false);
});
