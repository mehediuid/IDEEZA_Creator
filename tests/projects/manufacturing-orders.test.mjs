// Send to Manufacture, the order screens (plan G04–G15, H01–H06, I06): the scope as accepted, each
// item's spec line and its share of the accepted quote, the PCB and 3D Details as accepted (F33),
// where a cancel / refund / dispute / delivery stands, the Dispute Center's files, and the bell's
// manufacturing notices (sample history reads as read).
import { test } from "node:test";
import assert from "node:assert/strict";

const view = await import("../../.tmp-test/lib/manufacturing/orders-view.js");
const rules = await import("../../.tmp-test/lib/manufacturing/rules.js");
const { seedData, SAMPLE_IDS } = await import("../../.tmp-test/lib/manufacturing/seed.js");
const { manufacturingNotices } = await import("../../.tmp-test/lib/notifications/sources.js");

const NOW = new Date(2026, 10, 29, 10, 0).getTime();
const DAY = 24 * 60 * 60 * 1000;
const data = seedData(NOW);
const order = (key) => rules.orderOf(data, SAMPLE_IDS.orders[key]);

test("scope: the accepted services, assembly with its process and sides", () => {
  const o = order("inProgress");
  const scope = view.scopeOf(o);
  assert.equal(scope[0], "Fabrication");
  assert.ok(scope.includes("Assembly (SMT, single-side)"), scope.join(" | "));
  assert.ok(!view.scopeOf({ ...o, services: { ...o.services, assembly: false } }).some((s) => s.startsWith("Assembly")));
});

test("spec lines name a board's layers, size and finish, a 3D part's technology and material", () => {
  const o = order("accepted");
  const [pcb, shell] = view.orderPartsOf(o);
  assert.equal(pcb.kind, "pcb");
  assert.equal(view.partSpecLine(pcb), "2-layer · 70 × 50 mm · Lead-free HASL");
  assert.match(view.partSpecLine(shell), /^MJF · PA12 Nylon \(Grey\) · .* · 75 × 55 × 30 mm$/);
});

test("each item's share of the quote adds up to the quote's base, the Summary's first line", () => {
  for (const key of ["accepted", "delivered", "shipped"]) {
    const o = order(key);
    const base = o.summary[0].cents;
    const prices = view.partPricesOf(o, base);
    const parts = view.orderPartsOf(o);
    const sum = view.groupCentsOf(prices, parts, "pcb") + view.groupCentsOf(prices, parts, "3d");
    assert.equal(sum, base, key);
    for (const p of parts) assert.equal(prices.get(p.id).unitCents, Math.round(prices.get(p.id).totalCents / o.volume));
  }
});

test("group titles say item or items (F41)", () => {
  assert.equal(view.groupTitle("pcb", 3), "PCB Items (3 items)");
  assert.equal(view.groupTitle("3d", 1), "3D Module (1 item)");
});

test("PCB Details: each value under its own label (F33), Assembly and Stencil when on, no third party", () => {
  const o = order("delivered");
  const board = view.orderPartsOf(o).find((p) => p.kind === "pcb");
  const sections = view.pcbDetailsOf(o, board, { name: "band-board-files.zip", size: 1, kind: "board" });
  const rows = new Map(sections[0].rows);
  assert.equal(rows.get("Gerber file"), "band-board-files.zip");
  assert.equal(rows.get("PCB Qty"), String(o.volume));
  assert.equal(rows.get("Surface Finish"), "ENIG");
  assert.equal(rows.get("PCB Thickness"), board.pcb.thickness);
  assert.equal(rows.get("Layers"), "4");
  assert.equal(rows.get("PCB Assembly"), "On");
  assert.deepEqual(sections.map((s) => s.title), [null, "Assembly", "Stencil"]);
  assert.ok(!JSON.stringify(sections).includes("JLC"));
  // No file that lines up: no Gerber row.
  assert.ok(!new Map(view.pcbDetailsOf(o, board, null)[0].rows).has("Gerber file"));
});

test("3D Details as accepted", () => {
  const o = order("accepted");
  const shell = view.orderPartsOf(o).find((p) => p.kind === "3d");
  const rows = new Map(view.printDetailsOf(o, shell, null));
  assert.equal(rows.get("3D Technology"), "MJF (Nylon)");
  assert.equal(rows.get("Qty"), String(o.volume));
  assert.equal(rows.get("Dimensions"), "75 × 55 × 30 mm");
  assert.ok(rows.has("Product Desc"));
});

test("a part's file is the i-th of its kind only when the counts line up", () => {
  const parts = [{ id: "a", kind: "pcb" }, { id: "b", kind: "pcb" }];
  const files = [
    { name: "a.zip", kind: "board", size: 1 },
    { name: "b.zip", kind: "board", size: 1 },
  ];
  assert.equal(view.fileOfPart(parts, files, parts[1]).name, "b.zip");
  assert.equal(view.fileOfPart(parts, files.slice(0, 1), parts[1]), null);
});

test("where a request stands: cancel, refund, dispute, delivery to confirm", () => {
  const cancel = order("cancelRequested");
  assert.match(view.standOf(cancel, rules.orderStatusOf(cancel, NOW), "Formosa", null).text, /^You asked to cancel on .* \(Wrong file\)/);
  const refund = order("refundRequested");
  assert.match(view.standOf(refund, "refund_requested", "Deccan", null).text, /refund on .*Waiting for Deccan's answer\./);
  const disputed = order("disputed");
  const d = view.standOf(disputed, "disputed", "Penang", null);
  assert.equal(d.tone, "error");
  assert.match(d.text, /IDEEZA holds the money/);
  const delivered = order("delivered");
  const at = rules.deliveredAtOf(delivered, NOW);
  const line = view.standOf(delivered, "delivered", "PrecisionCircuit Co.", at);
  assert.match(line.text, /Confirm Delivery to release \$[\d,.]+ to PrecisionCircuit Co\./);
  assert.equal(view.releaseAtOf(at), at + 14 * DAY);
  // U24: an Accepted order says until when it can be cancelled, and for how much.
  const acc = order("accepted");
  assert.match(view.standOf(acc, "accepted", "x", null).text, /^You can cancel until production starts \(est\. \d+ \w+\)\. You get the full \$[\d,.]+ back\.$/);
  // U30: a Completed order says when and to whom it was paid.
  const done = order("completed");
  assert.match(view.standOf(done, "completed", "Pearl River", rules.deliveredAtOf(done, NOW)).text, /^Completed \d+ \w+ · \$[\d,.]+ paid to Pearl River$/);
  // On time at NOW (pass the clock: standOf defaults to the real time, and a real date can make it late).
  assert.equal(view.standOf(order("shipped"), "shipped", "x", null, NOW), null);
});

test("the Dispute Center: case number, every file of the thread, kinds", () => {
  const o = order("disputed");
  assert.equal(view.caseNumberOf(o.dispute.caseId), "567648");
  const files = view.disputeFilesOf(o.dispute.messages);
  assert.deepEqual(
    files.map((f) => f.name),
    ["board-pads-closeup.jpg", "accepted-spec.png"],
  );
  assert.equal(view.extOf("report.docx"), "DOCX");
  assert.equal(view.extOf("noext"), "FILE");
  assert.ok(view.isImageFile({ name: "a.jpg", type: "" }));
  assert.ok(!view.isImageFile({ name: "a.csv", type: "text/csv" }));
});

test("bell: manufacturing notices are Manufacturing product notices; what was planted reads as read", () => {
  const list = rules.noticesOf(data, NOW + 2 * DAY);
  assert.ok(list.length > 0);
  const notices = manufacturingNotices(list, data.seeded);
  assert.ok(notices.every((n) => n.id.startsWith("mfg:") && n.kind === "product" && n.tag === "Manufacturing"));
  const old = notices.filter((n) => n.at <= data.seeded);
  const fresh = notices.filter((n) => n.at > data.seeded);
  assert.ok(old.length > 0 && old.every((n) => n.read === true));
  assert.ok(fresh.length > 0 && fresh.every((n) => n.read === undefined), "news after planting stays unread");
  assert.ok(notices.some((n) => n.title === "Production Started"));
  // A record never planted lists nothing as read by planting.
  assert.ok(manufacturingNotices(list, 0).every((n) => n.read === undefined));
});

test("an order's dates and money (U20, U21): the checkout's Arrives by, where the money is", () => {
  const o = order("accepted");
  const co = { ...o, paid: { ...o.paid, at: NOW }, buildTime: "standard", leadDays: 6, shipping: { ...o.shipping, methodId: "dhl-standard" } };
  assert.equal(Math.round((view.orderArrivesByOf(co) - NOW) / DAY), 13);
  assert.match(view.paymentLineOf(o, "accepted", "Formosa", null), /^Held by IDEEZA · released when you confirm delivery or on \d+ \w+$/);
  const done = order("completed");
  assert.match(view.paymentLineOf(done, "completed", "Pearl River", rules.deliveredAtOf(done, NOW)), /^Released to Pearl River on \d+ \w+$/);
  assert.match(view.paymentLineOf(order("disputed"), "disputed", "x", null), /until the dispute is decided/);
  assert.match(view.cancelRuleOf(o), /^You can cancel until production starts/);
});

test("bell (U27, U23): quotes received, shipped, cancel, refund, dispute, released, confirm-by", () => {
  const titles = new Set(rules.noticesOf(data, NOW + 2 * DAY).map((n) => n.title));
  for (const t of ["Quote Received", "Shipped", "Order Cancelled", "Refund Approved", "Refund Refused", "Dispute Opened", "Payment Released"]) assert.ok(titles.has(t), t);
  // The reminder lands 3 days before the money goes by itself.
  const d = order("delivered");
  const at = rules.deliveredAtOf(d, NOW);
  const before = rules.noticesOf(data, view.confirmByOf(at) - 1000).some((n) => n.id === `confirm-by:${d.id}`);
  const after = rules.noticesOf(data, view.confirmByOf(at) + 1000).find((n) => n.id === `confirm-by:${d.id}`);
  assert.equal(before, false);
  assert.match(after.body, /^Confirm or report a problem by \d+ \w+\./);
  // Ids stay unique.
  const ids = rules.noticesOf(data, NOW + 2 * DAY).map((n) => n.id);
  assert.equal(new Set(ids).size, ids.length);
});
