// Send to Manufacture UX study round 1, quotes side (U8/U16 per unit, U12 copy units, U18 ended
// quotes and Find another manufacturer, U27 news, U41 Re-Request prefill, U43 back to checkout).
import { test } from "node:test";
import assert from "node:assert/strict";

const view = await import("../../.tmp-test/lib/manufacturing/quotes-view.js");
const form = await import("../../.tmp-test/lib/manufacturing/request-form.js");
const rules = await import("../../.tmp-test/lib/manufacturing/rules.js");
const price = await import("../../.tmp-test/lib/manufacturing/price.js");
const { seedData, SAMPLE_IDS } = await import("../../.tmp-test/lib/manufacturing/seed.js");

const NOW = new Date(2026, 10, 29, 10, 0).getTime();
const Q = SAMPLE_IDS.quotes;
const ok = (r) => {
  assert.equal(r.ok, true, r.ok ? "" : r.reason);
  return r.data;
};

test("per unit: a quote's total ÷ its volume is whole cents (U8, U16)", () => {
  const data = seedData(NOW);
  const p = rules.quoteOf(data, Q.received).prices[0];
  const total = price.quoteTotalCents(p);
  assert.equal(view.unitCentsOf(total, p.volume) * p.volume, total);
  assert.match(view.perUnitText(total, p.volume), /^\$[\d,]+\.\d\d per unit$/);
});

test("an expired quote keeps what it was; ended quotes are told apart (U18)", () => {
  const data = seedData(NOW);
  const expired = rules.quoteOf(data, Q.expired);
  const line = view.expiredLineOf(expired);
  assert.match(line.title, /^Quote expired on /);
  assert.match(line.was, /^was \$[\d,]+ for [\d,]+ pcs$/);
  const quotes = rules.quotesOfDraft(data, SAMPLE_IDS.quotesDraft, NOW);
  assert.equal(view.allEnded(quotes, NOW), false);
  assert.equal(view.allEnded(quotes.filter((q) => view.ENDED.includes(q.status)), NOW), true);
  assert.equal(view.allEnded([], NOW), false);
  assert.equal(form.findAnotherHref("d1", ["a", "b", "c"], ["b"]), "/manufacturing/drafts/d1/manufacturers?ids=a,c");
});

test("Re-Request opens Request Quote with the old answers (U41)", () => {
  const data = seedData(NOW);
  const q = rules.quoteOf(data, Q.expired);
  const r = rules.requestOf(data, q.requestId);
  assert.equal(form.reRequestHref(r.draftId, q.manufacturerId, r.id), `/manufacturing/drafts/${r.draftId}/request?ids=${q.manufacturerId}&from=${r.id}`);
  const p = form.prefillOf(r, NOW);
  assert.deepEqual(p.volumes, r.volumes);
  assert.deepEqual(p.services, r.services);
  assert.equal(p.requirement, r.requirement);
  assert.ok(p.to > NOW && p.from < p.to, "the timeline can still be sent");
  // A timeline that has started keeps its length from tomorrow.
  const late = form.prefillOf({ ...r, timeline: { from: NOW - 5 * 86_400_000, to: NOW - 86_400_000 } }, NOW);
  assert.ok(late.from > NOW && late.to > late.from);
});

test("READY TO SEND: within a bought copy's units (U12)", () => {
  const draft = { copy: { copyKey: "k", label: "Copy #7", allowance: 40, href: "/" } };
  assert.deepEqual(form.copyReadyOf(draft, [40]), { label: "Within your copy's 40 units", ok: true });
  assert.equal(form.copyReadyOf(draft, [40, 50]).ok, false);
  assert.equal(form.copyReadyOf({ copy: null }, [500]), null);
});

test("Accept & Continue keeps the quote as accepted until paid (U43)", () => {
  let data = seedData(NOW);
  const q = rules.quoteOf(data, Q.received);
  const volume = q.prices[0].volume;
  assert.equal(view.checkoutVolumeOf(q, NOW), null);
  assert.equal(rules.startCheckout(data, Q.received, 99_999, NOW).ok, false);
  data = ok(rules.startCheckout(data, Q.received, volume, NOW));
  assert.equal(view.checkoutVolumeOf(rules.quoteOf(data, Q.received), NOW), volume);
  assert.equal(rules.startCheckout(data, Q.pending, 1, NOW).ok, false);
});

test("news: a quote, a decline and a revised quote are said by name (U27)", () => {
  const data = seedData(NOW);
  const quotes = rules.quotesOfDraft(data, SAMPLE_IDS.quotesDraft, NOW);
  const news = view.newsOf(quotes, (id) => id.toUpperCase());
  assert.ok(news.some((n) => n.text.endsWith("sent a quote")));
  assert.ok(news.some((n) => n.text.endsWith("declined your request")));
  assert.equal(new Set(news.map((n) => n.key)).size, news.length);
});
