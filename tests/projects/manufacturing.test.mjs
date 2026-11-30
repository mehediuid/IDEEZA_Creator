// Send to Manufacture (plan PtdgLH9oLasNaaMdcNmaQP, owner 2026-11-29 "Sob recommended"): the one
// price model, the one quantity, fit, the request → quotes → checkout → order path with the sample
// manufacturers' planned moves, cancel / refund / dispute, the Manufacturing page, menus,
// addresses, ids, the sample work and the stored record.
import { test } from "node:test";
import assert from "node:assert/strict";

const money = await import("../../.tmp-test/lib/manufacturing/money.js");
const catalog = await import("../../.tmp-test/lib/manufacturing/catalog.js");
const price = await import("../../.tmp-test/lib/manufacturing/price.js");
const fit = await import("../../.tmp-test/lib/manufacturing/fit.js");
const rules = await import("../../.tmp-test/lib/manufacturing/rules.js");
const sim = await import("../../.tmp-test/lib/manufacturing/sim.js");
const ids = await import("../../.tmp-test/lib/manufacturing/ids.js");
const { manufacturerOf, MANUFACTURERS, matchesFilters } = await import("../../.tmp-test/lib/manufacturing/manufacturers.js");
const { seedData, SAMPLE_IDS } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const { decodeManufacturing } = await import("../../.tmp-test/lib/manufacturing/store.js");
const fromProject = await import("../../.tmp-test/lib/manufacturing/from-project.js");

const NOW = new Date(2026, 10, 29, 10, 0).getTime();
const S = 1000;
const DAY = 24 * 60 * 60 * 1000;
const ok = (r) => {
  assert.equal(r.ok, true, r.ok ? "" : r.reason);
  return r.data;
};
const no = (r, re) => {
  assert.equal(r.ok, false);
  if (re) assert.match(r.reason, re);
};

/** A small own-project draft: one 2-layer board with assembly, one 3D part. */
function draft(over = {}) {
  const detected = { layers: 2, widthMm: 50, heightMm: 40 };
  return {
    id: "d1",
    projectId: "proj_1",
    projectName: "Desk Lamp",
    image: null,
    createdAt: NOW,
    updatedAt: NOW,
    quantity: 10,
    include: { pcb: true, "3d": true },
    parts: [
      {
        id: "b1",
        kind: "pcb",
        productId: "primary",
        productName: "Desk Lamp",
        name: "Desk Lamp PCB",
        image: null,
        detected,
        bom: [
          { ref: "U1", name: "ESP32-C3", qty: 1 },
          { ref: "J1", name: "USB-C", qty: 1 },
          { ref: "R1", name: "10k", qty: 4 },
        ],
        placement: [],
        pcb: { ...catalog.defaultPcbSpec(detected), assembly: catalog.defaultAssembly() },
      },
      { id: "p1", kind: "3d", productId: "primary", productName: "Desk Lamp", name: "Desk Lamp enclosure", image: null, sizeMm: { l: 80, w: 60, h: 30 }, modelUrl: null, print: catalog.defaultPrintSpec() },
    ],
    files: [
      { name: "desk-lamp-board-files.zip", size: 130000, kind: "board" },
      { name: "desk-lamp-parts-list.csv", size: 200, kind: "bom" },
    ],
    copy: null,
    ...over,
  };
}
const empty = (over = {}) => ({ version: 1, seeded: 1, drafts: [draft()], requests: [], quotes: [], orders: [], addresses: [], ...over });
const allServices = (on = true) => ({ fabrication: on, sourcing: on, assembly: on, printing: on, stencil: false, testing: on });
const requestInput = (over = {}) => ({
  draftId: "d1",
  services: allServices(),
  assemblyProcess: "SMT",
  sides: "Single-side",
  volumes: [10, 50],
  targetCents: 50000,
  timeline: { from: NOW + DAY, to: NOW + 20 * DAY },
  requirement: "",
  manufacturerIds: ["precision-circuit", "pearl-river", "isar"],
  ...over,
});
const withAddress = (data) => ok(rules.addAddress(data, { country: "United States", city: "Manchester", line: "4517 Washington Ave, Manchester, KY 39495" }));

test("money: whole dollars without .00, two decimals, a true minus, dates", () => {
  assert.equal(money.usd(124845), "$1,248.45");
  assert.equal(money.usd(100000), "$1,000");
  assert.equal(money.usd(-8000), "−$80");
  assert.equal(money.usd2(1830), "$18.30");
  assert.equal(money.usd2(0), "$0.00");
  assert.equal(money.signedUsd(10000, true), "+$100");
  assert.equal(money.centsOf("1,200"), 120000);
  assert.equal(money.centsOf("12.5"), 1250);
  assert.equal(money.centsOf("abc"), null);
  assert.equal(money.typedOf(4250), "42.50");
  const t = new Date(2026, 9, 22, 3, 32).getTime();
  assert.equal(money.dateTimeText(t), "22 Oct 2026, 3:32 AM");
  assert.equal(money.dayMonth(new Date(2026, 5, 20).getTime()), "Jun 20");
});

test("catalog: Figma lists with the fixes (F7, F12, F16, F17, F41, D10)", () => {
  assert.deepEqual(catalog.LAYERS, [1, 2, 4, 6]);
  assert.ok(catalog.PCB_COLORS.every((c) => !c.off && c.swatch.startsWith("var(--color-")));
  assert.ok(catalog.PCB_COLORS.some((c) => c.value === "Purple"));
  const sla = catalog.MATERIALS_BY_TECH["SLA (Resin)"];
  assert.equal(new Set(sla).size, sla.length);
  assert.equal(sla.filter((m) => m === "X Resin").length, 1);
  assert.ok(!JSON.stringify(catalog).includes("JLC"));
  for (const t of catalog.TECHNOLOGIES) assert.ok(catalog.materialsOf(t.value).length > 0, t.value);
  for (const c of catalog.PRODUCT_DESC) assert.equal(new Set(c.items.map((i) => i.item)).size, c.items.length, c.category);
  assert.equal(catalog.SERVICES.find((s) => s.id === "fabrication").subtitle, "Bare board manufacturing");
  assert.equal(catalog.SERVICES.find((s) => s.id === "sourcing").subtitle, "Manufacturer buys the components");
  assert.ok(catalog.DELIVERY_FORMATS.some((c) => c.value === "Panel by Manufacturer"));
  assert.equal(catalog.THICKNESSES.find((t) => t.value === "0.6mm").off.length > 0, true);
  assert.equal(catalog.COMPARE_ROWS.length, 14);
  assert.equal(catalog.PRODUCTION_STEPS.length, 7);
  assert.equal(catalog.couponOf("ideeza10").cents, 1000);
  assert.equal(catalog.couponOf("IDEEZA30"), null); // U22: renamed to say its value
  assert.equal(catalog.couponOf("NEWUSER50"), null);
  assert.equal(catalog.COUPON_INVALID, "Sorry, this voucher is not valid.");
  assert.ok(Number(catalog.TEST_CARD.expiry.slice(3)) >= 27);
  const spec = catalog.defaultPcbSpec({ layers: 3, widthMm: 50.2, heightMm: 56.17 });
  assert.equal(spec.layers, 2);
  assert.equal(spec.color, "Green");
  assert.equal(rules.pcbSpecProblem(spec), null);
  assert.equal(rules.printSpecProblem(catalog.defaultPrintSpec()), null);
});

test("price: the estimate reacts to every choice and to the quantity; Per Unit × qty = Calculated Price", () => {
  const d = draft();
  const b = d.parts[0];
  const lines = price.pcbChargeLines(b.pcb, 10, b.bom);
  assert.equal(price.chargeTotalCents(lines), price.pcbUnitCents(b.pcb, 10, b.bom) * 10);
  assert.ok(lines.some((l) => l.label === "Components" && l.grouped));
  assert.equal(price.pcbaGroupLabel(b.pcb), "Economic PCBA Price");
  // Assembly off: no PCBA group (F13).
  const bare = { ...b.pcb, assembly: null };
  assert.ok(!price.pcbChargeLines(bare, 10).some((l) => l.grouped));
  // Every priced choice moves the number.
  const base = price.pcbUnitCents(bare, 10);
  for (const change of [{ layers: 4 }, { surfaceFinish: "ENIG" }, { outerCopper: "2 oz" }, { viaCovering: "Epoxy Filled & Capped" }, { color: "Red" }, { goldFingers: true }, { widthMm: 100 }, { baseMaterial: "Rogers" }]) {
    assert.ok(price.pcbUnitCents({ ...bare, ...change }, 10) > base, JSON.stringify(change));
  }
  // A stencil adds its line (F13).
  const withStencil = { ...bare, stencil: catalog.defaultStencil() };
  assert.ok(price.pcbChargeLines(withStencil, 10).some((l) => l.label === "Stencil" && l.cents > 0));
  assert.ok(price.pcbUnitCents(withStencil, 10) > base);
  // Per unit falls with quantity.
  assert.ok(price.pcbUnitCents(bare, 500) < price.pcbUnitCents(bare, 5));
  // 3D: Material + Surface Finish = Calculated Price.
  const p = d.parts[1];
  const pl = price.printChargeLines(p.print, p.sizeMm, 10);
  assert.deepEqual(pl.map((l) => l.label), ["Material", "Surface Finish"]);
  assert.equal(price.chargeTotalCents(pl), price.printUnitCents(p.print, p.sizeMm, 10) * 10);
  assert.ok(price.printUnitCents({ ...p.print, surfaceFinish: false }, p.sizeMm, 10) < price.printUnitCents(p.print, p.sizeMm, 10));
  assert.ok(price.printUnitCents({ ...p.print, technology: "SLM (Metal)", material: "316L Stainless Steel" }, p.sizeMm, 10) > price.printUnitCents(p.print, p.sizeMm, 10));
  // Grand Total = Per Unit × quantity; a group left out leaves the cost (B06).
  assert.equal(price.groupTotalCents(d, "pcb"), price.partUnitCents(b, 10) * 10);
  assert.equal(price.draftEstimateCents(d), price.groupTotalCents(d, "pcb") + price.groupTotalCents(d, "3d"));
  assert.equal(price.draftEstimateCents({ ...d, include: { pcb: true, "3d": false } }), price.groupTotalCents(d, "pcb"));
});

test("price: the Order Summary adds up; Expedite only when 24 Hours is picked; the coupon lowers the Total", () => {
  const p = { volume: 100, baseCents: 100000, missingCreditCents: 8000, substituteCents: 10000, counterCents: 0 };
  const services = allServices();
  const s = price.summaryOf({ price: p, services, buildTime: "rush", shipping: { name: "FedEx Express", cents: 2800 }, coupon: null });
  assert.equal(s.lines[0].label, "PCB fabrication + assembly + 3D printing + testing (100 pcs)");
  // 1000 − 80 + 100 + 20 + 28 = 1068; tax 8.75 % = 93.45
  assert.equal(s.taxCents, Math.round(106800 * 0.0875));
  assert.equal(s.totalCents, s.lines.reduce((a, l) => a + l.cents, 0));
  assert.equal(s.totalCents, 106800 + s.taxCents);
  assert.ok(s.lines.some((l) => l.label === "Expedite" && l.cents === 2000));
  assert.ok(s.lines.some((l) => l.label === "Shipping (FedEx Express)"));
  const standard = price.summaryOf({ price: p, services, buildTime: "standard", shipping: { name: "FedEx Express", cents: 2800 }, coupon: null });
  assert.ok(!standard.lines.some((l) => l.label === "Expedite"));
  const coupon = price.summaryOf({ price: p, services, buildTime: "standard", shipping: { name: "FedEx Express", cents: 2800 }, coupon: { code: "IDEEZA10", cents: 1000 } });
  assert.equal(coupon.totalCents, standard.totalCents - 1000);
  assert.equal(coupon.lines.at(-1).label, "Coupon Applied");
  // No method picked yet: no shipping line.
  assert.ok(!price.summaryOf({ price: p, services, buildTime: "standard", shipping: null, coupon: null }).lines.some((l) => l.label.startsWith("Shipping")));
  assert.equal(price.quoteTotalCents(p), 102000);
  assert.equal(price.coinAmountOf(124845, "USDT"), 1248.45);
  assert.ok(price.coinAmountOf(124845, "IDZ") > 1248.45);
});

test("one quantity (D8) and a bought copy's cap (A14)", () => {
  let data = empty();
  data = ok(rules.setQuantity(data, "d1", 25, NOW));
  assert.equal(rules.draftOf(data, "d1").quantity, 25);
  no(rules.setQuantity(data, "d1", 0, NOW), /whole number/);
  no(rules.setQuantity(data, "d1", 2.5, NOW), /whole number/);
  const copy = { copyKey: "p7:7", label: "Copy #7 of 50 · Business use", allowance: 40, href: "/projects/purchased/p7" };
  data = empty({ drafts: [draft({ copy, quantity: 5 })] });
  no(rules.setQuantity(data, "d1", 41, NOW), /can make 40 more units/);
  ok(rules.setQuantity(data, "d1", 40, NOW));
  // PCB Qty saved with the spec is the same number.
  const spec = rules.draftOf(data, "d1").parts[0].pcb;
  data = ok(rules.savePcbSpec(data, "d1", "b1", { ...spec, surfaceFinish: "ENIG" }, 12, NOW));
  assert.equal(rules.draftOf(data, "d1").quantity, 12);
  no(rules.savePcbSpec(data, "d1", "b1", spec, 99, NOW), /40 more units/);
  no(rules.savePcbSpec(data, "d1", "b1", { ...spec, thickness: "0.6mm" }, null, NOW), /isn't offered/);
  no(rules.savePrintSpec(data, "d1", "p1", { ...catalog.defaultPrintSpec(), productDesc: { other: "  " } }, null, NOW), /Describe the Product Desc/);
  no(rules.savePrintSpec(data, "d1", "p1", { ...catalog.defaultPrintSpec(), technology: "FDM (Plastic)" }, null, NOW), /material/);
  no(rules.savePcbSpec(data, "d1", "b1", { ...spec, stencil: { ...catalog.defaultStencil(), size: { kind: "custom", widthMm: 0, heightMm: 0 } } }, null, NOW), /custom stencil size/);
  // The row's Assembly switch and the form's are one setting (B07).
  data = ok(rules.setAssembly(data, "d1", "b1", false, NOW));
  assert.equal(rules.draftOf(data, "d1").parts[0].pcb.assembly, null);
  no(rules.setAssembly(data, "d1", "p1", true, NOW), /board/);
});

test("fit: meets, partial and can't build, each saying what fails (D03, D04, X7)", () => {
  const d = draft();
  const four = { ...d, parts: d.parts.map((p) => (p.kind === "pcb" ? { ...p, pcb: { ...p.pcb, layers: 4, surfaceFinish: "ENIG" } } : p)) };
  assert.deepEqual(fit.fitOf(manufacturerOf("precision-circuit"), four.parts, four.include, allServices()), { level: "meets", fails: [] });
  const mekong = fit.fitOf(manufacturerOf("mekong"), four.parts, four.include);
  assert.equal(mekong.level, "cant");
  assert.deepEqual(mekong.fails, ["Needs 4 layers, makes up to 2"]);
  assert.equal(fit.fitOf(manufacturerOf("formosa"), d.parts, d.include).level, "cant"); // no 3D printing
  assert.equal(fit.fitOf(manufacturerOf("formosa"), d.parts, { pcb: true, "3d": false }).level, "meets");
  const deccan = fit.fitOf(manufacturerOf("deccan"), four.parts, four.include);
  assert.equal(deccan.level, "partial");
  assert.ok(deccan.fails.includes("No ENIG finish"));
  const isar = fit.fitOf(manufacturerOf("isar"), d.parts, d.include, allServices());
  assert.equal(isar.level, "partial");
  assert.ok(isar.fails.includes("No PCB assembly"));
  assert.ok(fit.fitOf(manufacturerOf("penang"), d.parts, d.include, allServices()).fails.includes("No testing"));
  const chips = fit.chipsOf(manufacturerOf("mekong"), four.parts);
  assert.deepEqual(chips[0], { label: "≤ 2 layers", ok: false });
  assert.ok(chips.some((c) => c.label === "ENIG" && c.ok));
  assert.ok(MANUFACTURERS.length >= 8);
  assert.ok(matchesFilters(manufacturerOf("isar"), { regions: ["Europe"] }));
  assert.ok(!matchesFilters(manufacturerOf("isar"), { capabilities: ["PCB Assembly"] }));
  assert.ok(matchesFilters(manufacturerOf("precision-circuit"), { query: "precision", maxLeadDays: 7 }));
});

test("drafts: one unsent draft per project; remove + Undo; READY TO SEND", () => {
  let data = empty({ drafts: [] });
  const r1 = rules.createDraft(data, draft(), NOW);
  data = ok(r1);
  assert.equal(r1.id, "d1");
  const r2 = rules.createDraft(data, draft({ id: "d2" }), NOW);
  assert.equal(r2.id, "d1");
  assert.equal(ok(r2).drafts.length, 1);
  const removed = rules.draftOf(data, "d1");
  data = ok(rules.removeDraft(data, "d1"));
  assert.equal(data.drafts.length, 0);
  data = ok(rules.restoreDraft(data, removed, 0));
  assert.equal(data.drafts[0].id, "d1");
  const lines = rules.readyToSendOf(rules.draftOf(data, "d1"), []);
  assert.deepEqual(lines.map((l) => l.ok), [true, true, false]);
  assert.equal(lines[0].label, "2 files attached");
  assert.equal(lines[1].label, "Board spec complete");
  assert.equal(rules.readyToSendOf(rules.draftOf(data, "d1"), ["a", "b", "c"])[2].label, "3 recipients selected");
  const broken = draft({ parts: draft().parts.map((p) => (p.kind === "3d" ? { ...p, print: { ...p.print, productDesc: { other: "" } } } : p)) });
  const bad = rules.readyToSendOf(broken, ["a"])[1];
  assert.equal(bad.ok, false);
  assert.equal(bad.href, "/manufacturing/drafts/d1/3d/p1");
  data = ok(rules.setInclude(data, "d1", "3d", false, NOW));
  assert.equal(rules.draftOf(data, "d1").include["3d"], false);
});

test("from a project: a board + an enclosure per built product, files, nothing built refused", () => {
  const parts = [
    { name: "ESP32-C3", role: "Wi-Fi and control", category: "Microcontroller" },
    { name: "BME280", role: "temperature", category: "Sensor" },
    { name: "USB-C port", role: "power in", category: "Connector & mech" },
  ];
  const items = (kinds) => ["3d", "pcb", "code", "assembly", "wiring", "parts"].map((kind) => ({ kind, status: kinds.includes(kind) ? "ready" : "pending", progress: 100 }));
  const bp = { id: "primary", name: "Weather Node", title: "Weather Node", parts, items: items(["3d", "pcb", "code"]), conceptImageUrl: "/x.png" };
  const r = fromProject.draftFromProject({ id: "proj_w", name: "Weather Node", image: null }, [{ id: "row1", name: "Weather Node", job: { id: "b1", modelGlbUrl: "/models/sample.glb" }, bp }], NOW);
  assert.equal(r.ok, true, r.reason);
  const d = r.draft;
  assert.deepEqual(d.parts.map((p) => p.name), ["Weather Node PCB", "Weather Node enclosure"]);
  const pcb = d.parts[0];
  assert.ok(pcb.detected.widthMm > 0 && pcb.detected.layers >= 1);
  assert.equal(pcb.pcb.layers, catalog.layersOf(pcb.detected.layers));
  assert.ok(pcb.bom.length >= 3);
  assert.equal(d.parts[1].modelUrl, null); // the bundled sample mesh isn't this product's model
  assert.ok(d.files.some((f) => f.kind === "board") && d.files.some((f) => f.kind === "firmware"));
  assert.equal(d.quantity, 5);
  const none = fromProject.draftFromProject({ id: "p", name: "P", image: null }, [{ name: "P", job: { id: "b" }, bp: { ...bp, items: items([]) } }], NOW);
  assert.deepEqual(none, { ok: false, reason: "Build the project first: there's nothing to manufacture yet." });
  const copy = fromProject.draftFromCopy({ copyKey: "k", label: "Copy #1 of 1 · Personal use", allowance: 1, href: "/x" }, { id: "p", name: "P", image: null }, [{ name: "P", job: { id: "b" }, bp }], NOW);
  assert.equal(copy.draft.quantity, 1);
  assert.equal(fromProject.draftFromCopy({ copyKey: "k", label: "L", allowance: 0, href: "/x" }, { id: "p", name: "P", image: null }, [], NOW).ok, false);
});

test("request → quotes answer on the timer → review parts → pay → order", () => {
  let data = withAddress(empty());
  no(rules.sendRequest(data, requestInput({ manufacturerIds: [] }), NOW), /at least one manufacturer/);
  no(rules.sendRequest(data, requestInput({ manufacturerIds: ["formosa"] }), NOW), /can't build this/);
  const sent = rules.sendRequest(data, requestInput(), NOW);
  data = ok(sent);
  assert.equal(sent.requestId, "RFQ-1042");
  const qs = rules.quotesOfDraft(data, "d1", NOW);
  assert.deepEqual(qs.map((q) => q.id), ["QT-1042-1", "QT-1042-2", "QT-1042-3"]);
  assert.ok(qs.every((q) => q.status === "pending"));
  assert.deepEqual(qs.map((q) => q.plan.at - NOW), [5 * S, 10 * S, 15 * S]);
  assert.equal(qs[0].substitutes.length, 2); // the first quoting one asked for assembly + sourcing
  assert.equal(qs[1].substitutes.length, 0);
  assert.equal(rules.hubOf(data, NOW).counts.quotes, 1);
  assert.equal(rules.hubOf(data, NOW).counts.draft, 0);
  assert.equal(sim.nextEventAt(data, NOW), NOW + 5 * S);

  data = sim.settle(data, NOW + 5 * S).data;
  let q1 = rules.quoteOf(data, "QT-1042-1");
  assert.equal(q1.status, "received");
  assert.equal(q1.prices.length, 2);
  assert.equal(q1.validUntil, NOW + 5 * S + 30 * DAY); // valid 30 days (UX study, owner-approved)
  assert.ok(q1.prices[0].substituteCents > 0 && q1.prices[0].missingCreditCents > 0);
  assert.equal(q1.partsReviewed, false);
  assert.equal(rules.quoteOf(data, "QT-1042-2").status, "pending");
  data = sim.settle(data, NOW + 15 * S).data;
  assert.equal(rules.quoteOf(data, "QT-1042-2").status, "received");
  // U14: Isar makes no assembly, a service: it quotes without it (What's Included: Not Included).
  const isar = rules.quoteOf(data, "QT-1042-3");
  assert.equal(isar.status, "received");
  assert.ok(!isar.included.includes("assembly"));
  assert.equal(
    rules.lowestQuoteCents(data, "d1", NOW + 16 * S),
    Math.min(rules.quoteCentsOf(q1), rules.quoteCentsOf(rules.quoteOf(data, "QT-1042-2")), rules.quoteCentsOf(isar)),
  );

  const at = NOW + 20 * S;
  const pay = {
    quoteId: "QT-1042-1",
    volume: 10,
    buildTime: "standard",
    shippingMethodId: "dhl-standard",
    couponCode: null,
    shipToId: data.addresses[0].id,
    billTo: null,
    method: "card",
    card: "5436",
  };
  assert.equal(rules.payProblem(data, pay, at), "Review the suggested parts first.");
  data = ok(rules.approveParts(data, "QT-1042-1", at));
  assert.equal(rules.payProblem(data, { ...pay, volume: 7 }, at), "Pick one of the quoted volumes.");
  assert.equal(rules.payProblem(data, { ...pay, shippingMethodId: null }, at), "Pick a shipping method.");
  assert.equal(rules.payProblem(data, { ...pay, method: "crypto", coin: "USDT" }, at), "Connect a wallet first.");
  assert.match(rules.payProblem(data, { ...pay, method: "crypto", coin: "USDT", walletConnected: true, walletBalance: 1 }, at), /this needs/);
  assert.equal(rules.payProblem(data, pay, at), null);
  const summary = rules.checkoutSummaryOf(data, pay);
  const paid = rules.payOrder(data, pay, at);
  data = ok(paid);
  assert.equal(paid.orderId, "ORD-102394");
  const order = rules.orderOf(data, "ORD-102394");
  assert.equal(order.totalCents, summary.totalCents);
  assert.equal(rules.orderStatusOf(order, at), "accepted");
  assert.equal(rules.quoteOf(data, "QT-1042-1").status, "accepted");
  assert.equal(rules.quoteOf(data, "QT-1042-1").orderId, "ORD-102394");
  assert.equal(rules.quoteOf(data, "QT-1042-2").status, "not_chosen");
  assert.equal(rules.quoteOf(data, "QT-1042-3").status, "not_chosen"); // Isar quoted too (U14)
  const hub = rules.hubOf(data, at);
  assert.deepEqual(hub.counts, { draft: 0, quotes: 0, active: 1, history: 0 });
  assert.equal(hub.rows.active[0].costCents, order.totalCents);
  assert.ok(rules.activityOf(data, "d1").some((a) => a.text === "You accepted PrecisionCircuit Co.'s quote (Order ID ORD-102394)"));

  // U28: the sample manufacturer asks one question at the 2nd step; production waits for the answer.
  assert.equal(rules.orderStatusOf(rules.orderOf(data, "ORD-102394"), at + 30 * S), "needs_answer");
  assert.equal(rules.currentStepOf(rules.orderOf(data, "ORD-102394"), at + 999 * S), 1);
  assert.ok(rules.noticesOf(data, at + 30 * S).some((n) => n.id === "question:ORD-102394"));
  no(rules.answerOrderQuestion(data, "ORD-102394", " ", at + 30 * S), /answer/);
  data = ok(rules.answerOrderQuestion(data, "ORD-102394", "Yes, an equivalent part is fine.", at + 30 * S));

  // The steps drive the status (G10); tracking once shipped (G11).
  const st = (t) => rules.orderStatusOf(rules.orderOf(sim.settle(data, t).data, "ORD-102394"), t);
  assert.equal(st(at + 30 * S), "in_progress");
  assert.equal(st(at + 149 * S), "in_progress");
  assert.equal(st(at + 150 * S), "shipped");
  const shipped = sim.settle(data, at + 150 * S).data;
  assert.ok(rules.trackingOf(rules.orderOf(shipped, "ORD-102394"), at + 150 * S).number.length > 6);
  assert.equal(rules.trackingOf(rules.orderOf(data, "ORD-102394"), at), null);
  assert.equal(st(at + 180 * S), "delivered");
  const steps = rules.stepsOf(rules.orderOf(data, "ORD-102394"), at + 60 * S);
  assert.deepEqual(steps.map((s) => s.state), ["done", "done", "current", "upcoming", "upcoming", "upcoming", "upcoming"]);
  assert.equal(steps[3].at, null);
  assert.equal(st(at + 180 * S + 14 * DAY), "completed"); // nobody confirmed: released after 14 days

  let later = sim.settle(data, at + 181 * S).data;
  no(rules.reviewOrder(data, "ORD-102394", { stars: 5, text: "", anonymous: false }, at), /once it's delivered/);
  later = ok(rules.confirmDelivery(later, "ORD-102394", at + 200 * S));
  assert.equal(rules.orderStatusOf(rules.orderOf(later, "ORD-102394"), at + 200 * S), "completed");
  assert.equal(rules.hubOf(later, at + 200 * S).counts.history, 1);
  later = ok(rules.reviewOrder(later, "ORD-102394", { stars: 4, text: "Good", anonymous: true }, at + 201 * S));
  no(rules.reviewOrder(later, "ORD-102394", { stars: 4, text: "", anonymous: true }, at + 202 * S), /reviewed/);
  // Re-Order makes a new draft with the same spec (G14).
  const re = rules.reorder(later, "ORD-102394", at + 203 * S);
  later = ok(re);
  const copy = rules.draftOf(later, re.id);
  assert.equal(copy.quantity, 10);
  assert.deepEqual(copy.parts.map((p) => p.id), ["b1", "p1"]);
  assert.equal(rules.hubOf(later, at + 203 * S).counts.draft, 1);
});

test("cancel, refund ≤ half (refunded), refund > half (disputed), dispute replies", () => {
  let data = withAddress(empty());
  data = ok(rules.sendRequest(data, requestInput({ manufacturerIds: ["precision-circuit"], services: { ...allServices(), sourcing: false } }), NOW));
  data = sim.settle(data, NOW + 5 * S).data;
  const pay = { quoteId: "QT-1042-1", volume: 10, buildTime: "rush", shippingMethodId: "fedex-express", couponCode: "IDEEZA10", shipToId: data.addresses[0].id, billTo: null, method: "paypal" };
  const t = NOW + 10 * S;
  const base = ok(rules.answerOrderQuestion(ok(rules.payOrder(data, pay, t)), "ORD-102394", "Yes", t + 30 * S));
  const o = rules.orderOf(base, "ORD-102394");
  assert.ok(o.summary.some((l) => l.label === "Expedite"));
  assert.equal(o.coupon.cents, 1000);

  // Cancel: Accepted only; agreed 6 s later.
  no(rules.requestCancel(base, "ORD-102394", { reason: "Others", text: "" }, t), /Describe/);
  let c = ok(rules.requestCancel(base, "ORD-102394", { reason: "Wrong file", text: "" }, t + S));
  assert.equal(rules.orderStatusOf(rules.orderOf(c, "ORD-102394"), t + 2 * S), "cancel_requested");
  c = sim.settle(c, t + 7 * S).data;
  assert.equal(rules.orderStatusOf(rules.orderOf(c, "ORD-102394"), t + 7 * S), "cancelled");
  assert.equal(rules.orderStatusOf(rules.orderOf(c, "ORD-102394"), t + 999 * S), "cancelled");
  assert.equal(rules.hubOf(c, t + 7 * S).counts.history, 1);

  // Refund while In Progress: capped at what was paid (F37).
  const t2 = t + 40 * S;
  no(rules.requestCancel(base, "ORD-102394", { reason: "Wrong file", text: "" }, t2), /hasn't started/);
  no(rules.requestRefund(base, "ORD-102394", { reason: "Defective units", cents: o.totalCents + 1, text: "" }, t2), /up to/);
  let r = ok(rules.requestRefund(base, "ORD-102394", { reason: "Defective units", cents: Math.floor(o.totalCents / 2), text: "" }, t2));
  assert.equal(rules.orderStatusOf(rules.orderOf(r, "ORD-102394"), t2 + S), "refund_requested");
  r = sim.settle(r, t2 + 10 * S).data;
  assert.equal(rules.orderStatusOf(rules.orderOf(r, "ORD-102394"), t2 + 10 * S), "refunded");

  let dsp = ok(rules.requestRefund(base, "ORD-102394", { reason: "Other", cents: o.totalCents, text: "Wrong boards" }, t2));
  dsp = sim.settle(dsp, t2 + 60 * S).data;
  const disputed = rules.orderOf(dsp, "ORD-102394");
  assert.equal(rules.orderStatusOf(disputed, t2 + 60 * S), "disputed");
  assert.equal(disputed.dispute.caseId, "CASE-567648");
  // The claim, IDEEZA to both, the manufacturer disagrees, IDEEZA asks you (owner 2026-11-30).
  assert.deepEqual(disputed.dispute.messages.map((m) => m.author), ["you", "ideeza", "manufacturer", "ideeza"]);
  assert.equal(disputed.dispute.stage, "you");
  assert.deepEqual(rules.menuOf("disputed").map((m) => m.label), ["View Details", "Message Manufacturer", "Manage Dispute"]);
  no(rules.answerDispute(dsp, "ORD-102394", { decision: "disagree", text: "", files: [] }, t2 + 61 * S), /Describe/);
  no(rules.answerDispute(dsp, "ORD-102394", { decision: "disagree", text: "See photo", files: [{ name: "x.pdf", size: 1, type: "application/pdf" }] }, t2 + 61 * S), /only jpg/);
  dsp = ok(rules.answerDispute(dsp, "ORD-102394", { decision: "disagree", text: "See photo", files: [{ name: "x.jpg", size: 1, type: "image/jpeg" }] }, t2 + 61 * S));
  assert.equal(rules.orderOf(dsp, "ORD-102394").dispute.messages.at(-2).author, "you");
  // Production stops once a refund is asked.
  assert.equal(rules.currentStepOf(rules.orderOf(dsp, "ORD-102394"), t2 + 999 * S), rules.currentStepOf(o, t2));
});

test("quotes: expiry, revise, withdraw, reject, re-request", () => {
  let data = withAddress(empty());
  data = ok(rules.sendRequest(data, requestInput({ manufacturerIds: ["precision-circuit", "pearl-river"] }), NOW));
  no(rules.rejectQuote(data, "QT-1042-1", NOW), /received/);
  data = ok(rules.withdrawQuote(data, "QT-1042-2", NOW + S));
  assert.equal(rules.quoteOf(data, "QT-1042-2").status, "withdrawn");
  data = sim.settle(data, NOW + 30 * S).data;
  assert.equal(rules.quoteOf(data, "QT-1042-2").status, "withdrawn"); // its planned answer never lands
  no(rules.withdrawQuote(data, "QT-1042-1", NOW + 30 * S), /already answered/);
  const before = rules.quoteCentsOf(rules.quoteOf(data, "QT-1042-1"));
  no(rules.askRevision(data, "QT-1042-1", " ", NOW + 31 * S), /Write/);
  data = ok(rules.askRevision(data, "QT-1042-1", "Lower please", NOW + 31 * S));
  assert.equal(sim.nextEventAt(data, NOW + 31 * S), NOW + 39 * S);
  data = sim.settle(data, NOW + 39 * S).data;
  const revised = rules.quoteOf(data, "QT-1042-1");
  assert.equal(revised.revision, 1);
  // 5 % lower, kept to a whole cent per unit so unit price × quantity is the total (F38).
  const vol = revised.prices[0].volume;
  assert.equal(rules.quoteCentsOf(revised), before - Math.round((before * 0.05) / vol) * vol);
  assert.equal(revised.validUntil, NOW + 39 * S + 30 * DAY);
  // Expired after Valid until (E17).
  const late = revised.validUntil;
  assert.equal(rules.quoteStatusOf(revised, late), "expired");
  data = sim.settle(data, late).data;
  assert.equal(rules.quoteOf(data, "QT-1042-1").status, "expired");
  assert.ok(rules.noticesOf(data, late).some((n) => n.title === "Quote Request Expired"));
  assert.equal(rules.payProblem(data, { quoteId: "QT-1042-1", volume: 10, buildTime: "standard", shippingMethodId: "dhl-standard", couponCode: null, shipToId: data.addresses[0].id, billTo: null, method: "card" }, late), "This quote has expired. Re-Request it to get a fresh one.");
  data = ok(rules.reRequest(data, "QT-1042-1", late));
  assert.equal(rules.quoteOf(data, "QT-1042-1").status, "pending");
  data = sim.settle(data, late + 5 * S).data;
  assert.equal(rules.quoteOf(data, "QT-1042-1").status, "received");
  data = ok(rules.rejectQuote(data, "QT-1042-1", late + 6 * S));
  assert.equal(rules.quoteOf(data, "QT-1042-1").status, "rejected");
  const words = rules.activityOf(data, "d1").map((a) => a.text);
  for (const w of ["sent again", "sent a revised quote", "expired", "You withdrew", "You rejected", "You asked"]) assert.ok(words.some((x) => x.includes(w)), w);
  // Delete from Quotes withdraws everything; a project with an order stays.
  const gone = ok(rules.deleteFromQuotes(data, "d1"));
  assert.equal(gone.quotes.length, 0);
  assert.equal(gone.drafts.length, 0);
});

test("menus by status (G02, G03) and labels", () => {
  const labels = (s, o) => rules.menuOf(s, o).map((m) => m.label);
  assert.deepEqual(labels("accepted"), ["View Details", "Message Manufacturer", "Change address", "Cancel Order"]);
  assert.deepEqual(labels("in_progress"), ["View Details", "Message Manufacturer", "Change address", "Request Refund"]);
  assert.deepEqual(labels("needs_answer"), ["View Details", "Answer", "Message Manufacturer", "Change address"]);
  assert.deepEqual(labels("shipped"), ["View Details", "Message Manufacturer", "Track Shipment"]);
  assert.deepEqual(labels("shipped", { late: true }), ["View Details", "Message Manufacturer", "Track Shipment", "Request Refund"]);
  assert.deepEqual(labels("delivered"), ["View Details", "Message Manufacturer", "Confirm Delivery", "Leave a review", "Request Refund"]);
  assert.deepEqual(labels("refund_requested"), ["View Details", "Message Manufacturer"]);
  assert.deepEqual(labels("completed"), ["View Details", "Re-Order", "Leave a review"]);
  assert.deepEqual(labels("completed", { manufacturer: "Pearl River Manufacturing" }), ["View Details", "Re-order from Pearl River Manufacturing", "Leave a review"]);
  assert.ok(rules.menuOf("accepted", { addressAsked: true })[2].off);
  assert.equal(rules.menuOf("completed", { reviewed: true })[2].off, "You've reviewed this order.");
  // U30: a cancelled order never asks for feedback on a delivery that won't come.
  assert.deepEqual(labels("cancelled"), ["View Details", "Re-Order"]);
  assert.ok(rules.menuOf("refunded", { delivered: false })[2].off);
  assert.equal(rules.ORDER_STATUS_LABEL.refund_requested, "Refund Requested");
  assert.equal(rules.ORDER_STATUS_TONE.accepted, "brand");
  assert.equal(rules.ORDER_STATUS_TONE.disputed, "error");
  assert.equal(rules.QUOTE_STATUS_LABEL.received, "Quote Received");
  assert.equal(rules.QUOTE_STATUS_TONE.pending, "warning");
  assert.equal(rules.countText(2), "02");
});

test("addresses: first is default, set default, delete moves the default", () => {
  let data = empty();
  no(rules.addAddress(data, { country: "", city: "x", line: "y" }), /country/);
  const a = rules.addAddress(data, { country: "US", city: "Manchester", line: "4517 Washington Ave" });
  data = ok(a);
  assert.equal(rules.defaultAddressOf(data).id, a.id);
  const b = rules.addAddress(data, { country: "BD", city: "Dhaka", line: "House 12", isDefault: true });
  data = ok(b);
  assert.equal(rules.defaultAddressOf(data).id, b.id);
  assert.equal(data.addresses.filter((x) => x.isDefault).length, 1);
  data = ok(rules.setDefaultAddress(data, a.id));
  assert.equal(rules.defaultAddressOf(data).id, a.id);
  data = ok(rules.editAddress(data, b.id, { country: "BD", city: "Dhaka", line: "House 14" }));
  assert.equal(rules.addressOf(data, b.id).line, "House 14");
  data = ok(rules.deleteAddress(data, a.id));
  assert.equal(rules.defaultAddressOf(data).id, b.id);
  assert.equal(rules.addressText({ line: "4517 Washington Ave, Manchester, KY 39495", city: "Manchester", country: "United States" }), "4517 Washington Ave, Manchester, KY 39495, United States");
});

test("ids: RFQ, QT, ORD and CASE forms", () => {
  assert.equal(ids.nextRequestId({ requests: [] }), "RFQ-1042");
  assert.equal(ids.nextRequestId({ requests: [{ id: "RFQ-1042" }] }), "RFQ-1043");
  assert.equal(ids.quoteIdOf("RFQ-1042", 0), "QT-1042-1");
  assert.equal(ids.nextOrderId({ orders: [] }), "ORD-102394");
  assert.equal(ids.nextCaseId({ orders: [] }), "CASE-567648");
});

test("the sample work: every status, every quote state, no races on the first visit", () => {
  const data = seedData(NOW);
  const statuses = new Set(data.orders.map((o) => rules.orderStatusOf(o, NOW)));
  for (const s of ["accepted", "needs_answer", "shipped", "delivered", "refund_requested", "disputed", "cancel_requested", "completed", "refunded", "cancelled"]) assert.ok(statuses.has(s), s);
  for (const [want, id] of Object.entries(SAMPLE_IDS.orders)) assert.ok(rules.orderOf(data, id), `${want} ${id}`);
  const quotes = rules.quotesOfDraft(data, SAMPLE_IDS.quotesDraft, NOW);
  assert.deepEqual(quotes.map((q) => q.status), ["received", "received", "declined", "expired", "pending"]);
  assert.equal(quotes[0].substitutes.length, 2);
  assert.equal(quotes[0].partsReviewed, false);
  assert.equal(rules.quoteOf(data, SAMPLE_IDS.quotes.accepted).status, "accepted");
  assert.equal(rules.quoteOf(data, SAMPLE_IDS.quotes.notChosen).status, "not_chosen");
  assert.ok(data.drafts.every((d) => d.sample) && data.orders.every((o) => o.sample));
  assert.equal(rules.draftOf(data, SAMPLE_IDS.drafts.drone).parts.length, 6);
  assert.equal(rules.draftOf(data, SAMPLE_IDS.drafts.copy).copy.allowance, 40);
  assert.equal(data.addresses.find((a) => a.isDefault).line, "4517 Washington Ave, Manchester, KY 39495");
  assert.equal(rules.orderOf(data, SAMPLE_IDS.orders.disputed).dispute.messages.length, 4);
  assert.ok(rules.orderOf(data, SAMPLE_IDS.orders.completed).review);
  const hub = rules.hubOf(data, NOW);
  assert.deepEqual(hub.counts, { draft: 2, quotes: 1, active: 7, history: 3 });
  for (const tab of Object.keys(hub.rows)) assert.equal(hub.rows[tab].length, hub.counts[tab]);
  // Nothing lands on the first visit, and the next planned move is at least an hour away.
  assert.equal(sim.settle(data, NOW).changed, false);
  assert.ok(sim.nextEventAt(data, NOW) - NOW >= 60 * 60 * 1000);
  // The ids a user makes next continue after the sample work.
  assert.equal(ids.nextRequestId(data), "RFQ-1043");
  assert.equal(ids.nextOrderId(data), "ORD-102394");
  // Every order's summary adds up to its total.
  for (const o of data.orders) assert.equal(o.summary.reduce((a, l) => a + l.cents, 0), o.totalCents, o.id);
  const notices = rules.noticesOf(data, NOW);
  for (const title of ["Parts Review Required", "Quote Declined", "Quote Request Expired", "Order Confirmed", "Production Started", "Delivered"]) assert.ok(notices.some((n) => n.title === title), title);
  assert.ok(notices.every((n) => !n.body.includes("..")));
});

test("decode keeps good rows and drops junk", () => {
  const data = seedData(NOW);
  const back = decodeManufacturing(JSON.stringify(data));
  assert.deepEqual(back, data);
  assert.equal(decodeManufacturing("not json"), null);
  assert.equal(decodeManufacturing(JSON.stringify({ version: 2 })), null);
  const junk = decodeManufacturing(
    JSON.stringify({ ...data, drafts: [...data.drafts, { nope: 1 }, { id: "x" }], quotes: [...data.quotes, 5, { id: "q" }], orders: [{ id: "o", stepAt: [1] }], addresses: [{ id: "a" }] }),
  );
  assert.equal(junk.drafts.length, data.drafts.length);
  assert.equal(junk.quotes.length, data.quotes.length);
  assert.equal(junk.orders.length, 0);
  assert.equal(junk.addresses.length, 0);
});

test("a quote's unit price times its quantity is exactly its total, revised or not (F38)", async () => {
  const price = await import("../../.tmp-test/lib/manufacturing/price.js");
  const { seedData } = await import("../../.tmp-test/lib/manufacturing/seed.js");
  const data = seedData(Date.UTC(2026, 10, 29, 9, 0));
  assert.ok(data.quotes.length > 0);
  for (const q of data.quotes) {
    for (const p of q.prices) {
      const total = price.quoteTotalCents(p);
      assert.equal(total % p.volume, 0, `${q.id} at ${p.volume} pcs: ${total} isn't a whole cent per unit`);
    }
  }
  assert.equal(price.wholeUnits(230850, 100), 230900);
  assert.equal(price.wholeUnits(47889, 5), 47890);
});

test("U3: parts are charged only when the manufacturer buys them; the request's sourcing tick agrees", () => {
  const d = draft();
  const b = d.parts[0];
  assert.equal(b.pcb.assembly.partsSelection, "By Manufacturer");
  const bought = price.pcbChargeLines(b.pcb, 10, b.bom).find((l) => l.label === "Components");
  assert.ok(bought.cents > 0 && !bought.note);
  const byYou = { ...b.pcb, assembly: { ...b.pcb.assembly, partsSelection: "By Customer" } };
  const sent = price.pcbChargeLines(byYou, 10, b.bom).find((l) => l.label === "Components");
  assert.equal(sent.cents, null);
  assert.equal(sent.note, "You send the parts");
  assert.equal(price.servicesOf(d.parts, d.include).sourcing, true);
  const parts = [{ ...b, pcb: byYou }, ...d.parts.slice(1)];
  const services = price.servicesOf(parts, d.include);
  assert.equal(services.sourcing, false);
  assert.equal(services.assembly, true);
  assert.equal(rules.partsForServices(parts, services)[0].pcb.assembly.partsSelection, "By Customer");
});

test("U10: markReviewed keeps each part once and refuses a part that isn't there", () => {
  const data = { ...rules.EMPTY_DATA, drafts: [draft()] };
  const id = data.drafts[0].id;
  const part = data.drafts[0].parts[0].id;
  const once = rules.markReviewed(data, id, part, 1);
  assert.ok(once.ok);
  const twice = rules.markReviewed(once.data, id, part, 2);
  assert.deepEqual(rules.draftOf(twice.data, id).reviewed, [part]);
  assert.equal(rules.markReviewed(data, id, "nope", 1).ok, false);
});

test("U7: a Business use copy starts lead-free; isBusinessCopy reads the copy's use", () => {
  assert.equal(fromProject.isBusinessCopy({ label: "Copy #7 of 50 · Business use" }), true);
  assert.equal(fromProject.isBusinessCopy({ label: "Copy #1 of 50 · Personal use" }), false);
  assert.equal(fromProject.isBusinessCopy(null), false);
});
