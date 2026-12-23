// Super Admin › Finance › Income Sources › Premium Parts (Figma "Premium parts earning", 7540:137507):
// the period's cards are its rows added up, a buyer's history holds only their purchases and opens by id,
// Refund only on a payment that went through, and the pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const I = await import("../../.tmp-test/lib/admin/income.js");
const A = await import("../../.tmp-test/lib/admin/income-actions.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const MONTH = { from: "2026-12-01", to: "2026-12-31" };
const store = A.incomeStoreOf(null);

test("PARTS-1 the cards are the period's rows added up", () => {
  const rows = I.rowsIn("parts", MONTH, TODAY).map((x) => A.shownOf(x, store));
  assert.ok(rows.length > 0);
  const t = A.totalsOf(rows);
  const sums = I.sumsIn("parts", MONTH, TODAY);
  assert.equal(t.success, sums.success, "Total Part & Agile Module Sales = the payments that went through");
  assert.equal(t.kept, sums.earning, "Total Sales Amount = what IDEEZA kept");
  for (const x of rows) {
    assert.equal(
      x.amount,
      x.items.reduce((a, i) => a + i.price, 0),
      "Total price = its items",
    );
    assert.ok(I.ELEMENT_TYPES.includes(x.element));
  }
});

test("PARTS-2 a buyer's history holds only their purchases, newest first, and each opens by its id", () => {
  const someone = I.rowsIn("parts", MONTH, TODAY)[0].person;
  const h = I.purchasesOf("parts", someone, TODAY, TODAY, 500);
  assert.ok(h.length >= 1);
  for (let i = 0; i < h.length; i++) {
    assert.equal(h[i].person, someone);
    if (i) assert.ok(h[i - 1].at >= h[i].at);
    assert.deepEqual(I.rowById(h[i].id, TODAY), h[i]);
  }
});

test("PARTS-3 the row menu: Refund only on a payment that went through, no Archive", () => {
  const rows = I.rowsIn("parts", { from: "2026-10-01", to: TODAY }, TODAY).map((x) => A.shownOf(x, store));
  for (const status of ["success", "failed", "refunded"]) {
    const x = rows.find((r) => r.shown === status);
    assert.ok(x, status);
    const m = A.menuOf(x, "parts");
    assert.deepEqual(
      m.map((i) => i.action).filter((a) => a !== "refund"),
      ["details", "note", "invoice"],
    );
    const refund = m.find((i) => i.action === "refund");
    if (status === "success") assert.equal(refund?.held, null);
    if (status === "failed") assert.ok(refund?.held, "a failed payment has nothing to give back");
    if (status === "refunded") assert.equal(refund, undefined);
  }
});

test("PARTS-4 the pages are drawn from the panel's parts, in the Figma's words", () => {
  const page = src("components/admin/finance/income/parts-page.tsx");
  const history = src("components/admin/finance/income/parts-history-page.tsx");
  const details = src("components/admin/finance/income/part-details.tsx");
  for (const w of [
    "Total Part & Agile Module Sales",
    "Total Sales Amount",
    "Search by part name",
    "Element type",
    "User Name",
    "Project Name",
    "Payment Method",
    "Sample payments",
  ])
    assert.ok(page.includes(w), w);
  for (const w of [
    "DataTable",
    "StatCards",
    "PeriodPill",
    "FINANCE_PERIODS",
    "FilterMenu",
    "ExportMenu",
    "TxMenu",
    "useTxActions",
    "useTxInAddress",
    "PostToastProvider",
    'usePeriodInAddress("month")',
  ])
    assert.ok(page.includes(w), w);
  for (const w of ["Transaction Details", "View All Transactions", "Total Price", "ExportMenu", "menuOf"]) assert.ok(details.includes(w), w);
  for (const w of ["Breadcrumb", "Premium Parts", "Download Invoice", "Back to Premium Parts", "StateCard"]) assert.ok(history.includes(w), w);
  for (const s of [page, history, details]) {
    assert.ok(!/#[0-9a-f]{3,6}\b|rgb\(|font-normal|gradient|hierarchy="primary"/i.test(s), "no hand-made colours, no brand fill, no font-normal");
    assert.ok(!/\b(sm|lg|2xl):[a-z]/.test(s), "breakpoints md and xl only");
  }
  assert.ok(!/XLCX|Ammount|Part&/.test(page + history + details), "the Figma's typos fixed");
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/income-sources/premium-parts/page.tsx", import.meta.url)));
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/income-sources/premium-parts/history/[personId]/page.tsx", import.meta.url)));
});
