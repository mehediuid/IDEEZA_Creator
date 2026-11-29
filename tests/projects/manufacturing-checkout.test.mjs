// Secure Checkout's derived facts (plan F01–F22): the steps, the locked Production scope and the
// Order items from the request and the quote, the Estimate Shipping Date, the card form's checks
// with the Figma's messages, and the demo wallet request a Crypto payment sends.
import { test } from "node:test";
import assert from "node:assert/strict";

const co = await import("../../.tmp-test/lib/manufacturing/checkout.js");
const catalog = await import("../../.tmp-test/lib/manufacturing/catalog.js");
const rules = await import("../../.tmp-test/lib/manufacturing/rules.js");
const { seedData, SAMPLE_IDS } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const { activityTitleOf } = await import("../../.tmp-test/lib/wallet/request-view.js");

const NOW = new Date(2026, 10, 29, 10, 0).getTime();

test("checkoutStepOf: shipping and payment as asked, anything else Review", () => {
  assert.equal(co.checkoutStepOf("shipping"), "shipping");
  assert.equal(co.checkoutStepOf("payment"), "payment");
  assert.equal(co.checkoutStepOf("nope"), "review");
  assert.equal(co.checkoutStepOf(null), "review");
  assert.deepEqual(
    co.CHECKOUT_STEPS.map((s) => s.label),
    ["Review", "Shipping", "Make Payment"],
  );
});

test("scopeRowsOf: the services asked for, Included when the quote includes them, assembly names how", () => {
  const r = {
    services: { fabrication: true, sourcing: true, assembly: true, printing: false, stencil: false, testing: true },
    assemblyProcess: "SMT",
    sides: "Double-side",
  };
  const rows = co.scopeRowsOf(r, { included: ["fabrication", "assembly", "testing"] });
  assert.deepEqual(
    rows.map((x) => [x.label, x.included]),
    [
      ["Fabrication", true],
      ["Parts sourcing", false],
      ["Assembly (SMT, double-side)", true],
      ["Testing", true],
    ],
  );
});

test("orderItemsOf: the included parts with their spec line and 'n pcs · as quoted'", () => {
  const data = seedData(NOW);
  const q = rules.quoteOf(data, SAMPLE_IDS.quotes.received);
  const r = rules.requestOf(data, q.requestId);
  const items = co.orderItemsOf(r, 100);
  assert.ok(items.length > 0);
  for (const it of items) assert.equal(it.qty, "100 pcs · as quoted");
  const board = items.find((i) => i.kind === "pcb");
  if (board) assert.match(board.spec, /^\d+-layer · /);
  const left = co.orderItemsOf({ parts: r.parts, include: { pcb: false, "3d": true } }, 5);
  assert.ok(left.every((i) => i.kind === "3d"));
});

test("specLineOf: a board's layers, thickness and finish; a printed part's technology, material, colour", () => {
  const board = { id: "b", kind: "pcb", productId: null, productName: "", name: "Main", image: null, pcb: catalog.defaultPcbSpec({ layers: 2, widthMm: 50, heightMm: 40 }) };
  assert.match(co.specLineOf(board), /^2-layer · /);
  const part = { id: "p", kind: "3d", productId: null, productName: "", name: "Shell", image: null, print: catalog.defaultPrintSpec() };
  assert.equal(co.specLineOf(part), "SLA · 9600 Resin · White");
});

test("shipDateOf: the quoted lead days, or one day at 24 Hours", () => {
  const day = 24 * 60 * 60 * 1000;
  assert.equal(Math.round((co.shipDateOf(NOW, "standard", 6) - NOW) / day), 6);
  assert.equal(Math.round((co.shipDateOf(NOW, "rush", 6) - NOW) / day), 1);
});

test("arrivesByOf (U20): the ship date plus the method's longest transit, one wording", () => {
  const day = 24 * 60 * 60 * 1000;
  // 6 build days + FedEx "3-4 days" → 10 days; 24 Hours + Economy "10-15 days" → 16.
  assert.equal(Math.round((co.arrivesByOf(NOW, "standard", 6, "fedex-express") - NOW) / day), 10);
  assert.equal(Math.round((co.arrivesByOf(NOW, "rush", 6, "economy") - NOW) / day), 16);
  assert.equal(co.arrivesByOf(NOW, "standard", 6, null), null);
  assert.equal(co.arrivesByText(new Date(2026, 11, 12).getTime()), "Arrives by 12 Dec");
});

test("card form: the Figma's empty messages, then the not-valid ones", () => {
  const E = catalog.CARD_ERRORS;
  assert.deepEqual(co.cardErrorsOf({ number: "", expiry: "", cvv: "" }, NOW), { number: E.numberEmpty, expiry: E.expiryEmpty, cvv: E.cvvEmpty });
  assert.deepEqual(co.cardErrorsOf({ number: "4242 4242 4242 4241", expiry: "13 / 30", cvv: "1" }, NOW), { number: E.numberBad, expiry: E.expiryBad, cvv: E.cvvBad });
  // A month already gone is not valid; this month is.
  assert.equal(co.cardErrorsOf({ number: "4242 4242 4242 4242", expiry: "10 / 26", cvv: "123" }, NOW).expiry, E.expiryBad);
  assert.deepEqual(co.cardErrorsOf({ number: "4242 4242 4242 4242", expiry: "11 / 26", cvv: "123" }, NOW), {});
});

test("card typing helpers and brand", () => {
  assert.equal(co.cardNumberText("4242424242424242"), "4242 4242 4242 4242");
  assert.equal(co.expiryText("0929"), "09 / 29");
  assert.equal(co.expiryText("0"), "0");
  assert.equal(co.luhnOk("4242424242424242"), true);
  assert.equal(co.luhnOk("4242424242424241"), false);
  assert.equal(co.cardBrandOf("4242"), "VISA");
  assert.equal(co.cardBrandOf("5555 5555 5555 4444"), "Mastercard");
  assert.equal(co.cardBrandOf("378282246310005"), "Amex");
});

test("manufacturingPayRequest: a payManufacturing transaction for the whole Total in the token", () => {
  const usdt = co.manufacturingPayRequest({ projectName: "Hub", manufacturerName: "PrecisionCircuit Co.", quoteId: "QT-1042-1", volume: 100, totalCents: 123845, coin: "USDT" });
  assert.equal(usdt.purpose, "payManufacturing");
  assert.equal(usdt.kind, "transaction");
  assert.equal(usdt.identity, "maker");
  assert.deepEqual(usdt.charge.lines, [{ coin: "USDT", amount: "1238.45" }]);
  assert.equal(usdt.summary.find((r) => r.label === "Project").value, "Hub");
  // The wallet's activity line names the project.
  assert.equal(activityTitleOf(usdt), "Paid for manufacturing · Hub");
  const idz = co.manufacturingPayRequest({ projectName: "Hub", manufacturerName: "M", quoteId: "QT-1", volume: 5, totalCents: 1000, coin: "IDZ" });
  assert.equal(idz.charge.lines[0].coin, "IDZ");
  assert.ok(Number(idz.charge.lines[0].amount) > 10);
});
