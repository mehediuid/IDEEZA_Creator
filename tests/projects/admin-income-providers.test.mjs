// Super Admin › Finance › Income Sources › Service Providers (Figma Super Admin V2 › "Service porvider
// Earning", 7540:141057; Transaction Details 7540:142470; a freelancer's History 7540:142871): the cards
// are the period's rows added up (so the fees equal Service Provider Analytics' IDEEZA fees), a
// freelancer's history is theirs alone, and the pages are drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const I = await import("../../.tmp-test/lib/admin/income.js");
const A = await import("../../.tmp-test/lib/admin/income-actions.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const MONTH = { from: "2026-12-01", to: "2026-12-31" };
const DIR = "components/admin/finance/income/";

test("SPI-1 the cards are the period's rows: complete orders, fees kept, money refunded", () => {
  const rows = I.rowsIn("providers", MONTH, TODAY).map((x) => A.shownOf(x, A.EMPTY_INCOME));
  const t = A.totalsOf(rows);
  const s = I.sumsIn("providers", MONTH, TODAY);
  assert.equal(t.success, s.success, "Total Complete Order");
  assert.equal(t.kept, s.earning, "Total IDEEZA Fees = the source's earning");
  assert.equal(t.refundedAmount, s.refundedAmount, "Total Refund");
  assert.equal(t.failed, 0, "a freelance payout never fails: Status has no Failed here");
  for (const x of rows) assert.equal(x.fee, (x.amount * I.FREELANCE_FEE_PCT) / 100, "IDEEZA's 10%");
});

test("SPI-2 archiving never changes a total; Service Providers' menu has no Refund", () => {
  const rows = I.rowsIn("providers", MONTH, TODAY);
  const store = A.withArchived(A.EMPTY_INCOME, rows[0].id, true, 1);
  const shown = rows.map((x) => A.shownOf(x, store));
  assert.deepEqual(A.totalsOf(shown), A.totalsOf(rows.map((x) => A.shownOf(x, A.EMPTY_INCOME))));
  assert.equal(A.filterTx(shown, A.NO_TX_FILTERS).length, rows.length - 1, "Activity Type opens on Active");
  assert.deepEqual(
    A.menuOf(shown[0], "providers").map((m) => m.label),
    ["View Details", "Add Note", "Download Invoice", "Unarchive"],
  );
});

test("SPI-3 a freelancer's history holds only their orders, newest first", () => {
  const h = I.providerHistoryOf(0, TODAY, TODAY, 100_000);
  assert.ok(h.length > 0);
  for (const x of h) assert.equal(x.provider, 0);
  for (let i = 1; i < h.length; i++) assert.ok(h[i - 1].at >= h[i].at);
});

test("SPI-4 the pages: routes, the menu's title, the Figma's words, the panel's parts, no brand fill", () => {
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/income-sources/service-providers/page.tsx", import.meta.url)));
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/income-sources/service-providers/history/[providerId]/page.tsx", import.meta.url)));
  const page = src(`${DIR}providers-page.tsx`);
  const history = src(`${DIR}provider-history-page.tsx`);
  const details = src(`${DIR}provider-details.tsx`);
  for (const w of [
    '"Service Providers"',
    "Search by Order ID",
    "Total Complete Order",
    "Total IDEEZA Fees",
    "Total Refund",
    '"Order Amount"',
    '"IDEEZA Fees"',
    '"Order Date"',
    "Activity Type",
    "Sample payments",
  ])
    assert.ok(page.includes(w), w);
  for (const w of ["Transaction Details", "View All Transactions", "Payment Method", "Dispute List"]) assert.ok(details.includes(w), w);
  assert.ok(history.includes("Download Invoice") && history.includes("Back to Service Providers"));
  for (const part of ["DataTable", "StatCards", "PeriodPill", "FilterMenu", "TxMenu", "ExportMenu", "PostToastProvider", "useTxInAddress"])
    assert.ok(page.includes(part), part);
  assert.ok(
    page.includes("covered={!!dialogs}") && history.includes("covered={!!dialogs}") && details.includes("covered={covered}"),
    "a Note dialog over the details gets the keyboard",
  );
  for (const s of [page, history, details]) {
    assert.ok(!/hierarchy="primary"/.test(s), "no brand fill on these pages");
    assert.ok(!/#[0-9a-fA-F]{6}\b|rgb\(|font-normal|name="User Type"/.test(s), "DS values only; no User Type filter");
  }
  assert.ok(!/RefundDialog|"refund"/.test(page + history + details), "no Refund here");
});
