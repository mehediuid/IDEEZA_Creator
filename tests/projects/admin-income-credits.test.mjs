// Super Admin › Finance › Income Sources › AI Credits (Figma Super Admin V2 › IDEEZA Earning › Ai Credits,
// 13463:92984): the purchases follow the creator side's packs and plan discounts, a buyer's history holds the
// purchase, the line under the toolbar is the rows' own sum, and the page and its Purchase Details are drawn
// from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const I = await import("../../.tmp-test/lib/admin/income.js");
const X = await import("../../.tmp-test/lib/admin/income-actions.js");
const C = await import("../../.tmp-test/lib/create/credit-pricing.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const MONTH = { from: "2026-12-01", to: "2026-12-31" };
const rows = I.rowsIn("credits", MONTH, TODAY).map((x) => X.shownOf(x, X.EMPTY_INCOME));

test("AIC-1 every purchase is a pack at its price or a custom amount, less the buyer's plan discount", () => {
  assert.ok(rows.length > 0, "the month has purchases");
  for (const x of rows) {
    assert.ok(I.CREDIT_PLANS.includes(x.pack));
    const pack = C.CREDIT_PACKS.find((p) => p.name === x.pack);
    if (pack) {
      assert.equal(x.credits, pack.base + pack.bonus);
      assert.equal(x.list, Math.round(pack.price * 100));
    } else assert.equal(x.list, Math.round(x.credits * C.CUSTOM_RATE * 100));
    assert.ok(x.amount <= x.list, "a plan only takes off");
    assert.equal(x.earning, x.status === "success" ? x.amount : 0);
    assert.ok(x.status === "success" || x.status === "failed", "AI Credits has no refunds");
  }
});

test("AIC-2 the Plan and Status filters, and the line's sum equals the rows", () => {
  const pro = X.filterTx(rows, { ...X.NO_TX_FILTERS, plan: "Pro" });
  assert.ok(pro.every((x) => x.pack === "Pro"));
  const failed = X.filterTx(rows, { ...X.NO_TX_FILTERS, status: "failed" });
  assert.ok(failed.every((x) => x.shown === "failed"));
  const t = X.totalsOf(rows);
  assert.equal(t.kept, I.sumsIn("credits", MONTH, TODAY).earning, "the period's rows add up to the books' AI credit sales");
});

test("AIC-3 a buyer's Purchase History holds the purchase, newest first", () => {
  const x = rows[0];
  const h = I.purchasesOf("credits", x.person, TODAY, TODAY, 100);
  assert.ok(h.some((y) => y.id === x.id));
  for (let i = 1; i < h.length; i++) assert.ok(h[i - 1].at >= h[i].at);
  assert.ok(h.every((y) => y.person === x.person));
});

test("AIC-4 the page: the Figma's toolbar, columns and menu in the panel's parts", () => {
  const page = src("components/admin/finance/income/credits-page.tsx");
  for (const w of [
    "User Name",
    "Credits",
    "Credit Plan",
    "Amount",
    "Ideeza Plan",
    "Payment Method",
    "Purchase Date",
    "Status",
    "Sample payments",
    "Clear filters",
  ])
    assert.ok(page.includes(w), w);
  for (const part of [
    "DataTable",
    "Pager",
    "usePaged",
    "PeriodPill",
    "FINANCE_PERIODS",
    'usePeriodInAddress("month")',
    "FilterMenu",
    "ExportMenu",
    "TxMenu",
    "useTxActions",
    "useTxInAddress",
    "TxDetails",
    "PostToastProvider",
    "StateCard",
    "Skeleton",
  ])
    assert.ok(page.includes(part), part);
  assert.ok(page.includes('page="credits"'));
  assert.ok(src("app/(admin)/admin/finance/income-sources/ai-credits/page.tsx").includes("CreditsPage"));
});

test("AIC-5 Purchase Details: the Figma's facts, the buyer's history with invoices, no brand fill", () => {
  const d = src("components/admin/finance/income/credit-details.tsx");
  for (const w of [
    "Purchase Details",
    "Credit Plan",
    "Credit Expire",
    "Payment Method",
    "Transaction ID",
    "Note",
    "Purchase History",
    "Download Invoice",
    "Ideeza Plan",
  ])
    assert.ok(d.includes(w), w);
  for (const part of ["ModalFrame", "purchasesOf", "menuOf", "ExportMenu", "InvoiceButton", 'DetailsProps<"credits">']) assert.ok(d.includes(part), part);
  for (const f of [d, src("components/admin/finance/income/credits-page.tsx")]) {
    assert.ok(!/hierarchy="primary"/.test(f), "no brand fill on this page");
    assert.ok(!/font-normal|#[0-9a-f]{6}\b|rgb\(/i.test(f), "DS values only");
  }
});
