// Super Admin › Finance › Income Sources › Subscriptions (Figma "Subscription earning", 7540:133427):
// the four totals are Finance Analytics' own and agree with the rows, a subscriber's history holds the
// payment opened, and the page and its details dialog are drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const I = await import("../../.tmp-test/lib/admin/income.js");
const F = await import("../../.tmp-test/lib/admin/finance-data.js");
const D = await import("../../.tmp-test/lib/admin/dashboard-data.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const PAGE = src("components/admin/finance/income/subscriptions-page.tsx");
const DETAILS = src("components/admin/finance/income/subscription-details.tsx");
const ROUTE = src("app/(admin)/admin/finance/income-sources/subscriptions/page.tsx");

test("SUB-1 Failed Payments is the period's failed plan payments counted, as Finance Analytics says", () => {
  const cards = F.platformCardsOf({ span: "month" }, TODAY);
  const range = D.comparedOf({ span: "month" }, TODAY).now;
  const rows = I.rowsIn("subscription", range, TODAY);
  assert.ok(rows.length > 0, "the month has plan payments");
  assert.equal(cards.now.failedCharges, rows.filter((x) => x.status === "failed").length);
  for (const x of rows) {
    assert.equal(x.source, "subscription");
    assert.equal(x.amount, x.list - (x.coupon?.saving ?? 0), "the amount is the price less the coupon");
  }
});

test("SUB-2 a subscriber's history holds the payment opened, newest first", () => {
  const x = I.rowsOn("subscription", "2026-12-01", TODAY)[0] ?? I.rowsIn("subscription", { from: "2026-11-01", to: TODAY }, TODAY)[0];
  assert.ok(x, "there is a payment to open");
  const h = I.subscriptionHistoryOf(x.slot, x.k, TODAY, TODAY);
  assert.ok(
    h.some((y) => y.id === x.id),
    "the history has it",
  );
  for (let i = 1; i < h.length; i++) assert.ok(h[i - 1].day >= h[i].day, "newest first");
  assert.ok(
    h.every((y) => y.person === x.person),
    "one subscriber",
  );
});

test("SUB-3 the page: the Figma's words, Finance Analytics' totals, the panel's parts, no hand-made colours", () => {
  assert.match(ROUTE, /Subscriptions · IDEEZA Super Admin/);
  assert.match(ROUTE, /7540:133427/);
  for (const w of [
    "Monthly Recurring Revenue (MRR)",
    "Total Active Subscribers",
    "Churn Rate",
    "Failed Payments",
    "Sample payments",
    "Activity Type",
    "Duration",
    "Clear filters",
  ])
    assert.ok(PAGE.includes(w), `the page says ${w}`);
  for (const head of ["User Name", "Txn ID", "Plan", "Duration", "Amount", "Payment Method", "Coupon", "Purchase Date", "Status"])
    assert.ok(PAGE.includes(`label: "${head}"`), `column ${head}`);
  assert.match(PAGE, /platformCardsOf/);
  assert.match(PAGE, /usePeriodInAddress\("month"\)/);
  assert.match(PAGE, /<DataTable/);
  assert.match(PAGE, /useTxActions/);
  assert.match(PAGE, /PostToastProvider/);
  assert.match(PAGE, /<StateCard/);
  assert.match(PAGE, /<Skeleton/);
  assert.doesNotMatch(PAGE, /hierarchy="primary"/, "no brand fill on this page");
  for (const s of [PAGE, DETAILS]) {
    assert.doesNotMatch(s, /#[0-9a-fA-F]{3,6}\b/, "no hand-made colours");
    assert.doesNotMatch(s, /font-normal/);
    assert.doesNotMatch(s, /XLCX/);
  }
});

test("SUB-4 the details dialog: the Figma's sections, the history download and the invoice tooltip", () => {
  for (const w of [
    "Subscription Details",
    "Current Subscription",
    "Subscription History",
    "Auto Renewal",
    "Next Billing Date",
    "Postal Code",
    "Download Invoice",
    "off by coupon",
  ])
    assert.ok(DETAILS.includes(w), `the dialog says ${w}`);
  assert.match(DETAILS, /export function SubscriptionDetails/);
  assert.match(DETAILS, /subscriptionHistoryOf/);
  assert.match(DETAILS, /<ExportMenu/);
  assert.match(DETAILS, /sheet/);
  assert.doesNotMatch(DETAILS, /hierarchy="primary"/, "the foot is quiet");
  assert.doesNotMatch(DETAILS, /\$\{WIDE\}/, "class names written out whole");
});
