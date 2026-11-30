// Send to Manufacture's Quotes page and its Messages conversations (plan E01–E17, I01–I05, X10,
// X11, X13): the tabs and their counts, a card's Quote Total or its words, What's Included, the
// Price Breakdown, why Accept & Continue is off, the chat cards drawn from the record, and the
// conversations kept in step with it (created once, titled, unread on the manufacturer's news).
import { test } from "node:test";
import assert from "node:assert/strict";

const view = await import("../../.tmp-test/lib/manufacturing/quotes-view.js");
const fit = await import("../../.tmp-test/lib/manufacturing/fit.js");
const chat = await import("../../.tmp-test/lib/manufacturing/chat.js");
const rules = await import("../../.tmp-test/lib/manufacturing/rules.js");
const price = await import("../../.tmp-test/lib/manufacturing/price.js");
const money = await import("../../.tmp-test/lib/manufacturing/money.js");
const { seedData, SAMPLE_IDS } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const { settle } = await import("../../.tmp-test/lib/manufacturing/sim.js");
const mrules = await import("../../.tmp-test/lib/messages/rules.js");
const links = await import("../../.tmp-test/lib/messages/links.js");
const people = await import("../../.tmp-test/lib/messages/people.js");
const { normalizeMessages } = await import("../../.tmp-test/lib/messages/normalize.js");
const { EMPTY_MESSAGES, ME } = await import("../../.tmp-test/lib/messages/types.js");

const NOW = new Date(2026, 10, 29, 10, 0).getTime();
const HUB = SAMPLE_IDS.quotesDraft;
const Q = SAMPLE_IDS.quotes;
const ok = (r) => {
  assert.equal(r.ok, true, r.ok ? "" : r.reason);
  return r.data;
};
let n = 0;
const newId = () => `cnv_t${++n}`;

test("tabs: All holds every card, Quotes Request the ones waiting, Accepted the accepted (F1, F22)", () => {
  const data = seedData(NOW);
  const quotes = rules.quotesOfDraft(data, HUB, NOW);
  assert.deepEqual(view.quoteTabCounts(quotes, NOW), { all: 4, requests: 1, accepted: 0 });
  assert.deepEqual(view.quotesInTab(quotes, "requests", NOW).map((q) => q.id), [Q.pending]);
  const gan = rules.quoteOf(data, Q.accepted);
  const ganDraft = rules.requestOf(data, gan.requestId).draftId;
  const ganQuotes = rules.quotesOfDraft(data, ganDraft, NOW);
  assert.deepEqual(view.quotesInTab(ganQuotes, "accepted", NOW).map((q) => q.id), [Q.accepted]);
});

test("a card's Quote Total: the amount while a quote stands, words otherwise (E04–E08, F41)", () => {
  const data = seedData(NOW);
  const q = (id) => rules.quoteOf(data, id);
  const received = view.quoteTotalOf(q(Q.received), NOW);
  assert.equal(received.cents, price.quoteTotalCents(q(Q.received).prices[0]));
  assert.equal(received.volume, q(Q.received).prices[0].volume);
  assert.deepEqual(view.quoteTotalOf(q(Q.pending), NOW), { text: "Waiting for a quote" });
  assert.deepEqual(view.quoteTotalOf(q(Q.declined), NOW), { text: "No quote" });
  assert.deepEqual(view.quoteTotalOf(q(Q.expired), NOW), { text: "Request expired" });
  assert.equal(view.detailsKindOf(q(Q.pending)), "request");
  assert.equal(view.detailsKindOf(q(Q.received)), "quote");
});

test("Quote Details: What's Included follows the request, the breakdown adds up (E12, F3)", () => {
  const data = seedData(NOW);
  const q = rules.quoteOf(data, Q.received);
  const r = rules.requestOf(data, q.requestId);
  const rows = view.includedRowsOf(q, r);
  assert.equal(rows.length, Object.values(r.services).filter(Boolean).length);
  for (const row of rows) assert.equal(typeof row.included, "boolean");
  const lines = view.breakdownOf(q.prices[0]);
  assert.deepEqual(lines.map((l) => l.label), ["Base Amount", "Parts it can't get (credited)", "Suggested parts (added)", "Counter Price", "Grand Total"]);
  const p = q.prices[0];
  assert.equal(lines.at(-1).value, money.usd(price.quoteTotalCents(p)));
  assert.equal(price.quoteTotalCents(p), p.baseCents - p.missingCreditCents + p.substituteCents + p.counterCents);
});

test("Accept & Continue waits for the parts review, then goes (E13)", () => {
  let data = seedData(NOW);
  const q = rules.quoteOf(data, Q.received);
  assert.ok(q.substitutes.length > 0 && !q.partsReviewed);
  assert.match(view.acceptBlockOf(q, NOW), /Review the suggested parts/);
  data = ok(rules.approveParts(data, Q.received, NOW));
  assert.equal(view.acceptBlockOf(rules.quoteOf(data, Q.received), NOW), null);
  // A revision on its way holds it too.
  data = ok(rules.askRevision(data, Q.received, "Can you do 10 days?", NOW));
  assert.match(view.acceptBlockOf(rules.quoteOf(data, Q.received), NOW), /revised quote/);
});

test("the chat's quote card facts: Unit price × Qty = Total, substitutes in amber until reviewed (I02, F38)", () => {
  const data = seedData(NOW);
  const q = rules.quoteOf(data, Q.received);
  const facts = Object.fromEntries(view.quoteFactsOf(q, "Smart Plant Watering Hub").map((f) => [f.label, f]));
  assert.equal(facts.Item.value, "Smart Plant Watering Hub");
  assert.match(facts["Valid until"].value, /\d{4}/);
  assert.equal(facts.Substitute.warn, true);
  assert.match(facts.Substitute.value, /Parts?$/);
  assert.equal(view.otherVolumesLine(q, q.prices[0].volume) !== null, q.prices.length > 1);
});

test("chat cards: request sent, the first quote replaced by the revised one, your revise ask (I02, I04, X13)", () => {
  const data = seedData(NOW);
  const q = rules.quoteOf(data, Q.received);
  const cards = chat.rfqCardsOf(data, HUB, q.manufacturerId, NOW);
  const kinds = cards.map((c) => c.kind);
  assert.equal(kinds[0], "sent");
  const quotes = cards.filter((c) => c.kind === "quote");
  assert.equal(quotes.length, 2);
  assert.deepEqual(quotes.map((c) => c.live), [false, true]);
  assert.equal(quotes[1].revised, true);
  assert.match(quotes[0].note, /pcs$/);
  assert.ok(kinds.includes("revise"));
  for (let i = 1; i < cards.length; i++) assert.ok(cards[i - 1].at <= cards[i].at);
  // A decline is one line with its reason.
  const declined = rules.quoteOf(data, Q.declined);
  const dCards = chat.rfqCardsOf(data, HUB, declined.manufacturerId, NOW);
  assert.deepEqual(dCards.map((c) => c.kind), ["sent", "line"]);
  assert.match(dCards[1].text, /declined the request: Manufacturing capability mismatch/);
});

test("chat cards: an accepted quote, then its order (I05, AFT03, AFT04)", () => {
  const data = seedData(NOW);
  const q = rules.quoteOf(data, Q.accepted);
  const draftId = rules.requestOf(data, q.requestId).draftId;
  const cards = chat.rfqCardsOf(data, draftId, q.manufacturerId, NOW);
  const accepted = cards.find((c) => c.kind === "accepted");
  const order = cards.find((c) => c.kind === "order");
  assert.equal(accepted.orderId, q.orderId);
  assert.equal(order.orderId, q.orderId);
  assert.ok(cards.indexOf(accepted) < cards.indexOf(order));
  // The quote not chosen says so in its own conversation.
  const other = rules.quoteOf(data, Q.notChosen);
  const otherCards = chat.rfqCardsOf(data, draftId, other.manufacturerId, NOW);
  assert.match(otherCards.at(-1).text, /wasn't chosen/);
});

test("conversations follow the record: one per manufacturer asked, titled by the request, created once (I01, D20)", () => {
  const data = seedData(NOW);
  const synced = chat.syncRfqThreads(EMPTY_MESSAGES, data, NOW, newId);
  const pairs = chat.rfqPairsOf(data, NOW);
  assert.equal(synced.conversations.length, pairs.length);
  const pc = rules.quoteOf(data, Q.received);
  const c = synced.conversations.find((x) => x.subject.kind === "rfq" && x.subject.draftId === HUB && x.subject.manufacturerId === pc.manufacturerId);
  assert.equal(c.subject.title, "RFQ-1042 · Smart Plant Watering Hub");
  assert.equal(mrules.subjectNameOf(c.subject), "RFQ-1042 · Smart Plant Watering Hub");
  assert.equal(c.kind, "direct");
  assert.equal(mrules.stateOf(c, ME).folder, "inbox");
  // Nothing moved: nothing to write.
  assert.equal(chat.syncRfqThreads(synced, data, NOW, newId), null);
  // The revised quote came after your ask: unread. A request still waiting: read.
  assert.equal(mrules.isUnread(synced, c, ME), true);
  const pending = rules.quoteOf(data, Q.pending);
  const pc2 = synced.conversations.find((x) => x.subject.kind === "rfq" && x.subject.manufacturerId === pending.manufacturerId && x.subject.draftId === HUB);
  assert.equal(mrules.isUnread(synced, pc2, ME), false);
  // It reads, then the waiting manufacturer quotes: unread again, and first in the list.
  const read = mrules.markRead(synced, pc2.id, ME, NOW + 1);
  const later = NOW + 3 * 24 * 60 * 60 * 1000;
  const moved = settle(data, later).data;
  const after = chat.syncRfqThreads(read, moved, later, newId);
  const pc3 = after.conversations.find((x) => x.id === pc2.id);
  assert.equal(rules.quoteOf(moved, Q.pending).status === "received" || rules.quoteOf(moved, Q.pending).status === "declined", true);
  assert.equal(mrules.isUnread(after, pc3, ME), true);
  assert.ok(pc3.lastAt > pc2.lastAt);
});

test("a stored rfq conversation reads back; Messages links start one (I01)", () => {
  const data = seedData(NOW);
  const synced = chat.syncRfqThreads(EMPTY_MESSAGES, data, NOW, newId);
  const back = normalizeMessages(JSON.parse(JSON.stringify(synced)));
  assert.deepEqual(back.conversations, synced.conversations);
  assert.ok(back.conversations.some((c) => c.outsideAt > 0));
  const start = links.parseStart(new URLSearchParams("to=mf%3Aprecision-circuit&rfq=s-mfd-hub"));
  assert.deepEqual(start, { kind: "rfq", to: "mf:precision-circuit", draftId: HUB });
  assert.equal(links.startHref(start), "/messages/new?to=mf%3Aprecision-circuit&rfq=s-mfd-hub");
  assert.equal(people.personOf("mf:precision-circuit", { teams: [], creators: [] }).name, "PrecisionCircuit Co.");
  assert.equal(mrules.subjectKeyOf({ kind: "rfq", draftId: "d1", manufacturerId: "m1", title: "x" }), "r:d1:m1");
});

test("round 2: MOQ, a partial fit that quotes or declines, compare, keep my part (U13, U14, U15, U17)", async () => {
  const { minimumLine, answerOf, quotedVolumeOf } = fit;
  assert.equal(minimumLine(25, [20]), "Minimum order 25: you asked for 20");
  assert.equal(answerOf({ level: "partial", fails: ["No testing"], declines: [] }), "quote");
  assert.equal(answerOf({ level: "partial", fails: ["No ENIG finish"], declines: ["No ENIG finish"] }), "decline");
  assert.equal(quotedVolumeOf({ moq: 25 }, 20), 25);
  assert.equal(quotedVolumeOf({ moq: 25 }, 100), 100);
  assert.equal(view.moneyFor([600_000, 1_437_750])(600_000), "$6,000.00");
  assert.equal(view.moneyFor([600_000])(600_000), "$6,000");
  assert.equal(view.minimumNoteOf({ prices: [{ volume: 25 }] }, { volumes: [20] }), "Quoted at our minimum of 25 pcs");
  assert.equal(view.minimumNoteOf({ prices: [{ volume: 20 }] }, { volumes: [20] }), null);
  assert.match(rules.keepPartsMessage([{ ref: "U1", original: { name: "ESP32-C3 module" } }]), /my own part: U1 \(ESP32-C3 module\)/);
});
