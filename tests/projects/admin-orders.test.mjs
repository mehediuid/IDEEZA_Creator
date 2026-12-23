// Super Admin › Users › Orders (Figma Super Admin V2 › Orders, 1248:21445): sample orders that hold
// together (a manufacturer that can make what is ordered, the budget = one × the quantity, newest first,
// the status from the day it arrives), what the admin can do (flag an order being made, resume one on
// hold, closed after 30 days), the search and menus, and the pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const O = await import("../../.tmp-test/lib/admin/orders.js");
const M = await import("../../.tmp-test/lib/manufacturing/manufacturers.js");
const U = await import("../../.tmp-test/lib/admin/user-management.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const rowsOf = (store = O.EMPTY_ORDERS, today = TODAY) => O.ordersOf(store, today);
const byId = (rows, id) => rows.find((o) => o.id === id);
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

test("ORD-1 the sample orders hold together", () => {
  const rows = rowsOf();
  assert.equal(rows.length, 40);
  assert.equal(new Set(rows.map((o) => o.id)).size, rows.length, "one row each");
  const people = new Set(U.usersOf(U.EMPTY_STORE, TODAY).map((u) => u.id));
  for (const o of rows) {
    assert.ok(o.placedOn <= TODAY, `${o.id} placed by today`);
    assert.equal(o.budgetCents, o.unitCents * o.quantity, `${o.id}: the budget is one × the quantity`);
    assert.ok(o.types.length > 0 && o.types.every((t) => O.ORDER_TYPES.includes(t)));
    assert.ok(people.has(o.user.id), `${o.id}: ordered by someone User Management lists`);
    assert.ok(o.user.email.endsWith("@example.com"));
    // The manufacturer can make what is ordered, and takes at least its minimum.
    const m = M.MANUFACTURERS.find((x) => x.id === o.provider.id);
    assert.ok(m, o.id);
    assert.ok(o.quantity >= m.moq, `${o.id}: at least ${m.moq}`);
    if (o.types.includes("code")) assert.ok(m.services.includes("assembly"), `${o.id}: assembled boards to flash the code on`);
    if (o.types.includes("3d")) assert.ok(m.techs.length > 0, `${o.id}: a 3D printer for the case`);
    // The parts are what the order makes: board parts with a PCB, printed parts with 3D.
    assert.equal(O.partsOf(o, "pcb").length > 0, o.types.includes("pcb"), `${o.id} PCB parts`);
    assert.equal(O.partsOf(o, "3d").length > 0, o.types.includes("3d"), `${o.id} 3D parts`);
    assert.ok(!O.partsOf(o, "pcb").some((p) => /screw|printed|battery holder|propeller/i.test(p.name)), `${o.id}: only what goes on the board`);
  }
  // Newest first.
  const placed = rows.map((o) => o.placedOn);
  assert.deepEqual(placed, [...placed].sort().reverse());
  // Every state the Figma's frames need, and the two the hold adds.
  const count = (s) => rows.filter((o) => o.status === s).length;
  assert.ok(count("in_progress") >= 5 && count("completed") >= 5);
  assert.equal(count("held"), 1);
  assert.equal(count("closed"), 1);
  // A sample hold was put on while the order was being made.
  for (const o of rows.filter((x) => x.hold)) {
    assert.ok(o.placedOn <= o.hold.on, `${o.id} placed before its hold`);
    assert.ok(days(o.placedOn, o.dueOn) >= 11, `${o.id} not yet arrived when it was held`);
  }
  // The same every visit.
  assert.deepEqual(rowsOf(), rows);
});

test("ORD-2 the status follows the day it arrives", () => {
  for (const o of rowsOf().filter((x) => !x.hold)) {
    assert.equal(o.status, o.dueOn < TODAY ? "completed" : "in_progress", o.id);
  }
  // Later, an order being made today has arrived.
  const going = rowsOf().find((o) => o.status === "in_progress");
  assert.equal(byId(rowsOf(O.EMPTY_ORDERS, "2027-02-11"), going.id).status, "completed");
});

test("ORD-3 flag an order being made: on hold, closed for good 30 days later unless resumed", () => {
  const rows = rowsOf();
  const o = rows.find((x) => x.status === "in_progress");
  assert.deepEqual(O.actionsOf(o), ["details", "flag"]);
  // A flag needs a reason, and Other needs its words.
  assert.equal(O.flagFor(o, [], "", TODAY), null);
  assert.equal(O.flagFor(o, ["other"], "  ", TODAY), null);
  const flag = O.flagFor(o, ["billing", "other"], "Paid with a stolen card.", TODAY);
  assert.deepEqual(flag, { status: "held", heldOn: TODAY, reasons: ["billing", "other"], other: "Paid with a stolen card.", pausedDays: 0 });
  assert.deepEqual(O.reasonsWords(flag.reasons, flag.other), ["Billing issues", "Paid with a stolen card"]);
  const store = { v: 1, changes: { [o.id]: flag } };
  const held = byId(rowsOf(store), o.id);
  assert.equal(held.status, "held");
  assert.equal(held.hold.closesOn, "2027-01-22");
  assert.equal(O.statusNoteOf(held), "Closes on 22 Jan 2027");
  assert.deepEqual(O.actionsOf(held), ["details", "resume"]);
  // While it is held, it arrives later by every day so far.
  assert.equal(days(o.dueOn, byId(rowsOf(store, "2026-12-30"), o.id).dueOn), 7);
  // Resumed a week later: it goes on, 7 days later than it was due.
  const later = byId(rowsOf(store, "2026-12-30"), o.id);
  const resume = O.resumeFor(later, "2026-12-30");
  assert.deepEqual(resume, { status: "active", pausedDays: 7 });
  const back = byId(rowsOf({ v: 1, changes: { [o.id]: resume } }, "2026-12-30"), o.id);
  assert.equal(back.status, "in_progress");
  assert.equal(days(o.dueOn, back.dueOn), 7);
  // Left 30 days, it is closed for good and only read.
  const closed = byId(rowsOf(store, "2027-01-22"), o.id);
  assert.equal(closed.status, "closed");
  assert.deepEqual(O.actionsOf(closed), ["details"]);
  assert.equal(O.resumeFor(closed, "2027-01-22"), null);
  // A completed order has nothing left to hold.
  const done = rows.find((x) => x.status === "completed");
  assert.deepEqual(O.actionsOf(done), ["details"]);
  assert.equal(O.flagFor(done, ["terms"], "", TODAY), null);
  // A stored record that isn't one reads as nothing done.
  assert.deepEqual(O.ordersStoreOf({ changes: { x: { status: "held", heldOn: "soon", reasons: ["terms"] }, y: { status: "held", heldOn: TODAY, reasons: ["nope"] } } }), O.EMPTY_ORDERS);
  assert.deepEqual(O.ordersStoreOf(null), O.EMPTY_ORDERS);
});

test("ORD-4 search, the Type and Status menus, and Budget as a sort", () => {
  const rows = rowsOf();
  const first = rows[0];
  assert.ok(O.filterOrders(rows, { ...O.NO_ORDER_FILTERS, q: first.user.name.toUpperCase() }).every((o) => o.user.name === first.user.name));
  assert.deepEqual(O.filterOrders(rows, { ...O.NO_ORDER_FILTERS, q: first.id.toLowerCase() }).map((o) => o.id), [first.id]);
  assert.ok(O.filterOrders(rows, { ...O.NO_ORDER_FILTERS, q: first.provider.name }).length > 0);
  for (const t of O.ORDER_TYPES) {
    const shown = O.filterOrders(rows, { ...O.NO_ORDER_FILTERS, type: t });
    assert.ok(shown.length > 0 && shown.every((o) => o.types.includes(t)), t);
  }
  for (const s of O.ORDER_STATUSES) assert.ok(O.filterOrders(rows, { ...O.NO_ORDER_FILTERS, status: s }).every((o) => o.status === s), s);
  const up = O.filterOrders(rows, { ...O.NO_ORDER_FILTERS, sort: "budget-up" }).map((o) => o.budgetCents);
  assert.deepEqual(up, [...up].sort((a, b) => a - b));
  const down = O.filterOrders(rows, { ...O.NO_ORDER_FILTERS, sort: "budget-down" }).map((o) => o.budgetCents);
  assert.deepEqual(down, [...down].sort((a, b) => b - a));
  assert.equal(O.filterOrders(rows, O.NO_ORDER_FILTERS).length, rows.length);
  assert.equal(O.isFiltered({ ...O.NO_ORDER_FILTERS, sort: "budget-down" }), false, "a sort hides nothing");
});

test("ORD-5 the pages are the Figma's, drawn with the panel's own parts", () => {
  const list = src("components/admin/orders/orders-page.tsx");
  const page = src("components/admin/orders/order-page.tsx");
  const parts = src("components/admin/orders/order-parts.tsx");
  const all = list + page + parts;
  for (const words of ['title="Orders"', '"User"', '"Order"', '"Service provider"', '"Budget"', '"Quantity"', '"Status"', "No orders yet", "Show all orders"]) {
    assert.ok(list.includes(words), words);
  }
  for (const words of ['"Order details"', '"Order"', '"Product overview"', "Parts in this order", '"Ordered by"', '"Manufacturer"', '"Type included"', "Flag or report order", "Resume order"]) {
    assert.ok(page.includes(words), words);
  }
  for (const words of ["View details", "Flag or report order", "Resume order", "Yes, put it on hold"]) assert.ok(parts.includes(words), words);
  // The panel's parts: Job Posts' table with the ⋮ menu, the creator side's Type Included icons and part
  // tiles, the Freelance Panel card, the Messages report dialog's tick rows, DS dialogs, banners and states.
  assert.match(list, /<DataTable<AdminOrder>[\s\S]*menuOf=/);
  assert.match(list, /<Pager /);
  assert.match(list, /<TypeIcons /);
  assert.match(list, /<StateCard/);
  assert.match(page, /<Panel title="Order">/);
  assert.match(page, /<Breadcrumb trail/);
  assert.match(page, /<PartThumb /);
  assert.match(parts, /<CheckRow /);
  assert.match(parts, /<ConfirmDialog/);
  assert.match(parts, /<ModalFrame/);
  assert.ok(!/<table|#[0-9a-f]{3,6}\b|rgba?\(/i.test(all), "no table, colour or shadow of its own");
  assert.ok(!/hierarchy="primary"/.test(list + page), "no brand fill on the pages: the admin places no orders");
  // The sidebar opens it, and a report names the list and an order.
  assert.match(src("components/admin/nav.ts"), /slug: "users\/orders", icon: ShoppingCart01Icon, built: true/);
});

test("ORD-6 a report names Users › Orders and the order", async () => {
  const P = await import("../../.tmp-test/lib/support/page-context.js");
  assert.equal(P.pageRefFor("/admin/users/orders").page, "Super Admin › Users › Orders");
  assert.equal(P.pageRefFor("/admin/users/orders/ORD-103140").page, "Super Admin › Users › Orders › ORD-103140");
  assert.equal(P.pageRefFor("/admin/users/orders/ORD-103140").route, "/admin/users/orders/[orderId]");
});
