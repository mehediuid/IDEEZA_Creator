// Super Admin › Finance › Income Sources (Figma Super Admin V2 › "IDEEZA Earning", 7540:130579): every
// payment row made from its day, the rows adding up to what the books and Finance pages show, the
// admin's notes, archives and refunds (a refund posts a balanced Journal expense), each page's menu,
// the filters, the files, the sidebar rows and the page names.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const I = await import("../../.tmp-test/lib/admin/income.js");
const A = await import("../../.tmp-test/lib/admin/income-actions.js");
const F = await import("../../.tmp-test/lib/admin/finance-data.js");
const J = await import("../../.tmp-test/lib/admin/journal.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const MONTH = { from: "2026-11-01", to: "2026-11-30" };

test("INC-1 each source's rows: whole cents, their own ids, and the day's sums are the rows added up", () => {
  for (const s of I.INCOME_SOURCES) {
    for (const d of ["2025-03-14", "2026-06-01", "2026-11-30", TODAY]) {
      const rows = I.rowsOn(s, d, TODAY);
      const sums = I.daySumsOf(s, d, TODAY);
      assert.equal(sums.rows, rows.length, `${s} ${d} rows`);
      assert.equal(new Set(rows.map((x) => x.id)).size, rows.length, `${s} ${d} ids`);
      let earning = 0;
      for (const x of rows) {
        assert.equal(x.source, s);
        assert.equal(x.day, d);
        assert.ok(Number.isInteger(x.amount) && x.amount > 0, `${x.id} amount`);
        assert.ok(Number.isInteger(x.earning) && x.earning >= 0, `${x.id} earning`);
        if (x.status !== "success") assert.equal(x.earning, 0, `${x.id} a failed or refunded payment earns nothing`);
        if (x.status === "failed") assert.ok(I.FAIL_REASONS.includes(x.failReason), `${x.id} says why it failed`);
        earning += x.earning;
        assert.equal(I.rowById(x.id, TODAY)?.id, x.id, `${x.id} found by its id`);
      }
      assert.equal(sums.earning, earning, `${s} ${d} earning`);
    }
  }
  assert.equal(I.rowsOn("subscription", "2027-01-01", TODAY).length, 0, "nothing after today");
});

test("INC-2 the books read the rows: each Finance source is its rows' earning, to the cent", () => {
  const rev = F.revenueOf(MONTH, TODAY).parts;
  const want = { Subscription: "subscription", "AI Credit": "credits", "Premium parts": "parts", "Marketplace fee": "marketplace", "Freelance fee": "providers" };
  for (const [name, source] of Object.entries(want)) assert.equal(Math.round(rev[name] * 100), I.sumsIn(source, MONTH, TODAY).earning, name);
  // Each payment keeps what IDEEZA earns: a freelance order 10%, a marketplace sale 2.5%.
  for (const x of I.rowsIn("providers", MONTH, TODAY).filter((x) => x.status === "success")) assert.equal(x.earning, x.fee);
  for (const x of I.rowsIn("marketplace", MONTH, TODAY)) assert.equal(x.fee, Math.round((x.amount * I.MARKET_FEE_BPS) / 10000));
});

test("INC-3 a refund posts a balanced Journal expense: refunds given, paid from the bank, to the person", () => {
  const x = I.rowsOn("subscription", "2026-12-10", TODAY).find((r) => r.status === "success");
  assert.ok(x, "a payment that went through");
  const e = A.refundEntryOf(x, ["Charged twice for the same subscription", "Other"], "Asked by email", TODAY, Date.parse("2026-12-18T10:00:00Z"));
  assert.equal(e.state, "posted");
  assert.equal(e.type, "Expense");
  const shown = J.journalOf({ v: 1, entries: [e] }, TODAY).find((en) => en.id === e.id);
  assert.ok(shown, "the Journal lists it");
  const debit = shown.lines.reduce((a, l) => a + l.debit, 0);
  const credit = shown.lines.reduce((a, l) => a + l.credit, 0);
  assert.equal(debit, credit, "it balances");
  assert.equal(debit, x.amount, "for the whole amount (the Journal keeps cents)");
  assert.ok(shown.lines.some((l) => l.account === "Discounts / refunds given" && l.debit > 0));
  assert.ok(shown.lines.some((l) => l.account === F.CASH && l.credit > 0));
  assert.match(shown.memo, /Asked by email/, "Other's own words in the memo");
  assert.equal(A.refundProblemOf([], ""), "Tick at least one reason.");
  assert.equal(A.refundProblemOf(["Other"], "  "), "Write the reason for Other.");
  assert.equal(A.refundProblemOf(["Policy-based refund"], ""), null);
});

test("INC-4 the admin's record: a refund makes it Refunded and keeps nothing; notes and archives", () => {
  const x = I.rowsOn("parts", "2026-12-10", TODAY).find((r) => r.status === "success");
  let s = A.EMPTY_INCOME;
  s = A.withNote(s, x.id, "  Called them  ", 1);
  s = A.withArchived(s, x.id, true, 2);
  s = A.withRefund(s, x.id, { reasons: ["Policy-based refund"], other: "", at: 3, entry: "je_1" });
  const shown = A.shownOf(x, s);
  assert.equal(shown.shown, "refunded");
  assert.equal(shown.kept, 0);
  assert.equal(shown.note, "Called them");
  assert.equal(shown.archived, true);
  // Kept as JSON and read back; what can't be read is left out.
  const back = A.incomeStoreOf(JSON.parse(JSON.stringify({ ...s, notes: { ...s.notes, bad: { text: 3 } } })));
  assert.deepEqual(back, s);
  assert.deepEqual(A.incomeStoreOf({ v: 2 }), A.EMPTY_INCOME);
  assert.equal(A.isEmptyIncome(A.withNote(A.withNote(A.EMPTY_INCOME, x.id, "a", 1), x.id, "", 2)), true, "an empty note removes it");
});

test("INC-5 each page's menu, as its Figma: Refund only on a payment that went through", () => {
  const ok = (source) => A.shownOf(I.rowsOn(source, "2026-12-10", TODAY).find((r) => r.status === "success"), A.EMPTY_INCOME);
  const items = (x, page) => A.menuOf(x, page).map((m) => m.label);
  assert.deepEqual(items(ok("subscription"), "subscription"), ["View Details", "Add Note", "Download Invoice", "Archive", "Refund"]);
  assert.deepEqual(items(ok("parts"), "parts"), ["View Details", "Add Note", "Download Invoice", "Refund"]);
  assert.deepEqual(items(ok("providers"), "providers"), ["View Details", "Add Note", "Download Invoice", "Archive"]);
  assert.deepEqual(items(ok("credits"), "credits"), ["View Details", "Add Note", "Download Invoice"]);
  assert.deepEqual(items(ok("subscription"), "report"), ["View Details", "Add Note", "Download Invoice", "Archive"], "the Report never refunds");
  let failed = null;
  for (let i = 1; !failed && i < 60; i++) failed = I.rowsOn("subscription", `2026-10-${String((i % 28) + 1).padStart(2, "0")}`, TODAY).find((r) => r.status === "failed");
  const f = A.menuOf(A.shownOf(failed, A.EMPTY_INCOME), "subscription");
  assert.ok(f.find((m) => m.action === "refund").held, "nothing to refund on a failed payment");
  assert.ok(f.find((m) => m.action === "invoice").held, "no invoice for a failed payment");
  const archived = A.shownOf(ok("providers"), A.withArchived(A.EMPTY_INCOME, ok("providers").id, true, 1));
  assert.ok(items(archived, "providers").includes("Unarchive"));
});

test("INC-6 filters: archived rows only under Archived; status, plan, search", () => {
  const rows = I.rowsIn("subscription", MONTH, TODAY);
  const first = rows[0];
  const store = A.withArchived(A.EMPTY_INCOME, first.id, true, 1);
  const shown = rows.map((x) => A.shownOf(x, store));
  const active = A.filterTx(shown, A.NO_TX_FILTERS);
  assert.equal(active.length, rows.length - 1);
  assert.deepEqual(A.filterTx(shown, { ...A.NO_TX_FILTERS, activity: "archived" }).map((x) => x.id), [first.id]);
  for (const x of A.filterTx(shown, { ...A.NO_TX_FILTERS, status: "failed" })) assert.equal(x.shown, "failed");
  for (const x of A.filterTx(shown, { ...A.NO_TX_FILTERS, plan: "builder", cycle: "yearly" })) assert.ok(x.tier === "builder" && x.cycle === "yearly");
  const name = I.personOf(rows[3].person).name;
  assert.ok(A.filterTx(shown, { ...A.NO_TX_FILTERS, q: name.toLowerCase() }).some((x) => x.id === rows[3].id));
  const t = A.totalsOf(active);
  assert.equal(t.success + t.failed + t.refunded, t.count);
});

test("INC-7 files: CSV and XLSX hold every row, a PDF says when it holds the first part; an invoice", () => {
  const rows = I.rowsIn("credits", MONTH, TODAY).map((x) => A.shownOf(x, A.EMPTY_INCOME));
  const csv = new TextDecoder().decode(A.exportFileOf(rows, "credits", "csv", MONTH, TODAY));
  assert.equal(csv.trim().split(/\r?\n/).length, rows.length + 1, "a line per row and a head");
  assert.ok(csv.startsWith(A.EXPORT_HEADS.credits.join(",")));
  const pdf = A.exportFileOf(rows.slice(0, 3), "credits", "pdf", MONTH, TODAY);
  assert.equal(new TextDecoder().decode(pdf.slice(0, 5)), "%PDF-");
  const inv = A.invoiceOf(rows.find((x) => x.shown === "success"));
  assert.equal(new TextDecoder().decode(inv.slice(0, 5)), "%PDF-");
  assert.match(A.exportNameOf("credits", TODAY, "xlsx"), /^ideeza-ai-credits-2026-12-18\.xlsx$/);
});

test("INC-8 the sidebar's Income Sources rows and the pages' names", () => {
  const nav = src("components/admin/nav.ts");
  for (const label of ["Report", "Subscriptions", "Premium Parts", "Service Providers", "AI Credits"]) assert.match(nav, new RegExp(`label: "${label}"`));
  assert.match(src("components/admin/admin-sidebar.tsx"), /function NavSubGroup/);
  assert.equal(P.pageRefFor("/admin/finance/income-sources").page, "Super Admin › Finance › Income Sources › Report");
  assert.equal(P.pageRefFor("/admin/finance/income-sources/ai-credits").page, "Super Admin › Finance › Income Sources › AI Credits");
  assert.equal(P.pageRefFor("/admin/finance/income-sources/premium-parts/history/42").route, "/admin/finance/income-sources/premium-parts/history/[id]");
});
