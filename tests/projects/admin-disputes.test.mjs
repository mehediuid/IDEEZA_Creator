// Super Admin › Service Provider › Dispute List (Figma Super Admin V2 › Dispute List, 1821:488438):
// the sample cases as the creator side runs them (manufacturing cases written by the Dispute Center's
// own turns, on delivered orders from Users › Orders; freelance cases opened by a creator or a
// freelancer for the reasons they can pick), where each stands, what the admin does (a message, In
// progress, Resolved with where the money goes, Open again), the Figma's filters, Users › Orders
// agreeing, and the pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const D = await import("../../.tmp-test/lib/admin/disputes.js");
const O = await import("../../.tmp-test/lib/admin/orders.js");
const F = await import("../../.tmp-test/lib/freelance/people.js");
const FEED = await import("../../.tmp-test/lib/feed.js");
const MD = await import("../../.tmp-test/lib/manufacturing/dispute.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const rowsOf = (store = D.EMPTY_DISPUTES, today = TODAY) => D.disputesOf(store, today);
const byId = (rows, id) => rows.find((c) => c.id === id);
const storeWith = (id, events) => D.disputesStoreOf({ v: 1, events: { [id]: events } });

test("DSP-1 the sample cases are the creator side's: its people, its reasons, its Dispute Center", () => {
  const rows = rowsOf();
  assert.equal(rows.length, 24);
  assert.equal(new Set(rows.map((c) => c.id)).size, rows.length, "one number each");
  // Numbered after the creator side's own case (CASE-567648), oldest first.
  const byOpened = [...rows].sort((a, b) => a.openedAt - b.openedAt);
  byOpened.forEach((c, i) => assert.equal(c.id, `CASE-${567650 + i}`));
  const orders = new Map(O.ordersOf(O.EMPTY_ORDERS, TODAY).map((o) => [o.id, o]));
  for (const c of rows) {
    assert.ok(D.ALL_REASONS.includes(c.reason), `${c.id}: a reason someone can pick (${c.reason})`);
    assert.equal(c.reasonType, D.REASON_TYPE_OF[c.reason]);
    assert.ok(FEED.CREATORS.some((x) => x.id === c.user.id && x.name === c.user.name), "a sample creator");
    assert.ok(c.amountCents > 0);
    for (const m of c.messages) assert.ok(!/\{you\}|\{You\}/.test(`${m.text} ${(m.points ?? []).join(" ")} ${m.outro ?? ""}`), "names filled in");
    if (c.kind === "manufacturing") {
      const o = orders.get(c.contract.orderId);
      assert.ok(o, `${c.id}: an order on Users › Orders`);
      assert.equal(o.user.id, c.user.id);
      assert.equal(o.provider.id, c.provider.id);
      assert.equal(c.provider.kind, "manufacturer");
      assert.ok(c.openedAt > Date.parse(o.dueOn), "opened after it was delivered");
      assert.ok(c.amountCents <= o.budgetCents, "never more than the order cost");
      assert.equal(c.openedBy, "user", "a creator opens a manufacturing case");
      assert.ok(D.REASON_TYPE_OF[c.reason] && ["Defective units", "Doesn't match the specification", "Damaged in shipping", "Wrong quantity", "Not delivered", "Late delivery", "Other"].includes(c.reason));
      // IDEEZA's first note is the Dispute Center's own.
      assert.match(c.messages[1].text, new RegExp(`I'm ${MD.MEDIATOR.name} from the IDEEZA Dispute Center`));
      assert.ok(c.round >= 1 && c.round <= D.DISPUTE_ROUNDS);
    } else {
      const f = F.FREELANCERS.find((x) => x.id === c.provider.id);
      assert.ok(f, "a sample freelancer");
      assert.equal(c.provider.email, f.email);
      assert.match(c.contract.id, /^CTR-\d+$/);
      assert.equal(c.contract.orderId, null);
      if (c.openedBy === "provider") assert.ok([...D.FREELANCER_DISPUTE_REASONS, ...D.REFUND_ANSWER_REASONS].includes(c.reason), "the Freelancer Panel's reasons");
      if (c.minutes) assert.equal(c.amountCents, Math.round((c.minutes / 60) * f.rate), "hours at their rate");
    }
  }
  assert.ok(rows.some((c) => c.openedBy === "provider") && rows.some((c) => c.openedBy === "user"), "both sides open cases");
  for (const t of D.REASON_TYPES) assert.ok(rows.some((c) => c.reasonType === t), `a case of ${t}`);
});

test("DSP-2 where each case stands follows its conversation", () => {
  const rows = rowsOf();
  for (const s of D.STATUSES) assert.ok(rows.some((c) => c.status === s), `a case that is ${s}`);
  for (const c of rows) {
    const last = c.messages[c.messages.length - 1];
    if (c.status === "new") assert.ok(!c.messages.some((m) => m.from === "ideeza"), "nobody at IDEEZA has answered");
    if (c.status === "got_reply") assert.notEqual(last.from, "ideeza");
    if (c.status === "pending") assert.equal(last.from, "ideeza");
    if (c.status === "resolved") assert.ok(c.resolution && /The case is closed|is refunded to|agreed/.test(last.text));
    assert.ok(D.statusNoteOf(c, TODAY));
  }
  // The admin's move first, the newest within each.
  const order = rows.map((c) => D.STATUSES.indexOf(c.status));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  // Manufacturing: the court is In progress; the lawyer waits on both; refunded / released are Resolved.
  const mfg = rows.filter((c) => c.kind === "manufacturing");
  const court = mfg.find((c) => c.court);
  assert.equal(court.status, "in_progress");
  assert.equal(D.statusNoteOf(court, TODAY), "In an international court");
  assert.ok(mfg.some((c) => c.status === "pending" && c.waitingFor === "both" && c.round === D.DISPUTE_ROUNDS), "the lawyer's fee waits on both");
  assert.ok(mfg.some((c) => c.resolution?.outcome.kind === "refund") && mfg.some((c) => c.resolution?.outcome.kind === "release"));
  // A new freelance case says when IDEEZA must answer (7 business days, weekends skipped).
  assert.equal(D.answerByOf(new Date("2026-12-12T09:40:00").getTime()), "2026-12-22");
  assert.equal(D.answerByOf(new Date("2026-12-09T14:45:00").getTime()), "2026-12-18");
});

test("DSP-3 what the admin does: a message, In progress, Resolved, Open again — and Undo", () => {
  const id = byId(rowsOf(), "CASE-567663") ? "CASE-567663" : rowsOf().find((c) => c.status === "got_reply").id;
  const before = byId(rowsOf(), id);
  assert.equal(before.status, "got_reply");
  const at = Date.parse("2026-12-17T10:00:00");
  // A message goes to both sides: the case waits on both.
  let c = byId(rowsOf(storeWith(id, [{ kind: "message", id: "m1", at, text: "Please send the 5 A test." }])), id);
  assert.equal(c.status, "pending");
  assert.equal(c.waitingFor, "both");
  assert.equal(c.messages.at(-1).by, D.ADMIN_NAME);
  // In progress, until someone writes again.
  c = byId(rowsOf(storeWith(id, [{ kind: "progress", at }])), id);
  assert.equal(c.status, "in_progress");
  assert.deepEqual(D.movesOf(c), ["open", "resolve"]);
  // Resolved with a split: IDEEZA says where the money went, and the box closes.
  const ev = [{ kind: "resolve", at, outcome: { kind: "split", refundCents: 15000 } }];
  c = byId(rowsOf(storeWith(id, ev)), id);
  assert.equal(c.status, "resolved");
  assert.deepEqual(D.movesOf(c), ["open"]);
  assert.match(c.messages.at(-1).text, /\$150 is refunded to Naim and \$450 is paid to Kael\. The case is closed\./);
  assert.equal(D.statusNoteOf(c, TODAY), "$150 refunded");
  // Open again: IDEEZA tells both, and the case waits on both.
  c = byId(rowsOf(storeWith(id, [...ev, { kind: "open", at: at + 1000 }])), id);
  assert.equal(c.status, "pending");
  assert.match(c.messages.at(-1).text, /opened this case again/);
  // Undo is the record as it was: nothing left.
  assert.deepEqual(byId(rowsOf(storeWith(id, [])), id), before);
  // A split can't be the whole amount, or nothing.
  assert.equal(D.outcomeProblem(before, { kind: "split", refundCents: 60000 }), "Type an amount between $0 and $600.");
  assert.equal(D.outcomeProblem(before, { kind: "split", refundCents: null }), "Type the amount to refund, like 120 or 120.50.");
  assert.equal(D.outcomeProblem(before, { kind: null, refundCents: null }), "Pick where the money goes.");
  assert.equal(D.outcomeProblem(before, { kind: "refund", refundCents: null }), null);
  assert.equal(D.messageProblem("   "), "Write your message first.");
  // The stored record drops what it can't read, and cases that don't exist.
  const read = D.disputesStoreOf({ v: 1, events: { [id]: [{ kind: "resolve", at, outcome: { kind: "nope" } }, { kind: "message", at, id: "x", text: "" }, { kind: "progress", at }], "CASE-1": [{ kind: "progress", at }] } });
  assert.deepEqual(read, { v: 1, events: { [id]: [{ kind: "progress", at }] } });
  assert.deepEqual(D.disputesStoreOf("junk"), D.EMPTY_DISPUTES);
});

test("DSP-4 the Figma's search and filters", () => {
  const rows = rowsOf();
  const f = (x) => D.filterDisputes(rows, { ...D.NO_DISPUTE_FILTERS, ...x });
  assert.equal(f({ q: "#CASE-567660" }).length, 1, "a case number, with or without #");
  assert.ok(f({ q: "ORD-103122" }).every((c) => c.contract.id === "ORD-103122"));
  assert.ok(f({ q: "kael" }).every((c) => c.provider.name === "Kael Morrison"));
  for (const side of D.SIDES) assert.ok(f({ side }).length && f({ side }).every((c) => c.openedBy === side));
  for (const status of D.STATUSES) assert.ok(f({ status }).every((c) => c.status === status));
  for (const reasonType of D.REASON_TYPES) assert.ok(f({ reasonType }).every((c) => c.reasonType === reasonType));
  const range = { from: "2026-12-01", to: "2026-12-10" };
  assert.ok(f({ range }).length > 0);
  assert.ok(f({ range }).every((c) => new Date(c.openedAt) >= new Date("2026-12-01T00:00:00") && new Date(c.openedAt) < new Date("2026-12-11T00:00:00")));
  assert.equal(D.isFiltered(D.NO_DISPUTE_FILTERS), false);
});

test("DSP-5 Users › Orders agrees: an open case makes a delivered order Disputed, a resolved one Completed", () => {
  const rows = rowsOf();
  const cases = D.casesByOrder(rows);
  const orders = O.ordersOf(O.EMPTY_ORDERS, TODAY, cases);
  for (const c of rows.filter((x) => x.kind === "manufacturing")) {
    const o = orders.find((x) => x.id === c.contract.orderId);
    assert.equal(o.status, c.status === "resolved" ? "completed" : "disputed", c.id);
    assert.deepEqual(o.dispute, { caseId: c.id, open: c.status !== "resolved" });
    if (o.status === "disputed") assert.equal(O.statusNoteOf(o), `Case ${c.id}`);
  }
  // Resolving one there takes its order back to Completed.
  const open = rows.find((c) => c.kind === "manufacturing" && c.status !== "resolved");
  const after = rowsOf(storeWith(open.id, [{ kind: "resolve", at: Date.parse("2026-12-17T09:00:00"), outcome: { kind: "release", refundCents: 0 } }]));
  assert.equal(O.ordersOf(O.EMPTY_ORDERS, TODAY, D.casesByOrder(after)).find((o) => o.id === open.contract.orderId).status, "completed");
  // Without cases the order page reads as before.
  assert.ok(!O.ordersOf(O.EMPTY_ORDERS, TODAY).some((o) => o.status === "disputed"));
  assert.ok(O.ORDER_STATUSES.includes("disputed"));
});

test("DSP-6 the pages: the Figma's columns, filters and menus in the panel's own parts", () => {
  const list = src("components/admin/disputes/disputes-page.tsx");
  const page = src("components/admin/disputes/dispute-page.tsx");
  const parts = src("components/admin/disputes/dispute-parts.tsx");
  assert.deepEqual([...list.matchAll(/label: "([^"]+)",\s*cell/g)].map((m) => m[1]), ["Dispute ID", "Contract ID", "Opened by", "Reason type", "Attachment", "Date & time", "Status"]);
  assert.deepEqual([...list.matchAll(/name="([^"]+)"/g)].map((m) => m[1]), ["User type", "Status", "Reason type"]);
  assert.match(list, /<DateRangeFilter/);
  assert.match(list, /placeholder="Search by dispute ID"/);
  assert.ok(!/hierarchy="primary"/.test(list), "the list has no main action of its own (the Figma has none)");
  assert.equal(page.match(/hierarchy="primary"/g)?.length, 1, "Send is the case page's one main action");
  assert.match(parts, /label: "View details"[\s\S]*label: "Change status"/);
  assert.match(parts, /title="Want to change the status\?"/);
  assert.match(parts, /label="Update status"/);
  assert.match(page, /Panel title="Dispute details"/);
  assert.match(page, /Panel title="Dispute information"/);
  for (const f of [list, page, parts]) {
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(f.replace(/#[^"\n]*"\s*\+/g, "")), "no colours of its own");
    assert.ok(!/<table|<select/.test(f), "the kit's table and the DS select");
  }
  // The routes, their names in a report, and the sidebar.
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/service-provider/disputes/page.tsx", import.meta.url)));
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/service-provider/disputes/[caseId]/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/service-provider/disputes").page, "Super Admin › Service Provider › Dispute List");
  assert.equal(P.pageRefFor("/admin/service-provider/disputes/CASE-567650").page, "Super Admin › Service Provider › Dispute details");
  assert.match(src("components/admin/nav.ts"), /slug: "service-provider\/disputes", icon: JusticeScale01Icon, built: true/);
});
