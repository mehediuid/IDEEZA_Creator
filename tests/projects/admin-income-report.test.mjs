// Super Admin › Finance › Income Sources › Report (Figma Super Admin V2 › "IDEEZA Earning" 7540:130579,
// section "Analythics" 7540:131176): the totals are the books' figures and add up to Finance Analytics'
// revenue, a row's Earning Amount is what it earned, the list holds only payments that went through, and
// the page and its Marketplace Fee Details are drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const I = await import("../../.tmp-test/lib/admin/income.js");
const F = await import("../../.tmp-test/lib/admin/finance-data.js");
const D = await import("../../.tmp-test/lib/admin/dashboard-data.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-19";
const PAGE = src("components/admin/finance/income/report-page.tsx");
const MARKET = src("components/admin/finance/income/market-details.tsx");
const ROUTE = src("app/(admin)/admin/finance/income-sources/page.tsx");

test("REP-1 Total Earning is its five source cards added up and equals Finance › Analytics' revenue", () => {
  assert.equal(I.INCOME_SOURCES.length, 5, "every source has a card");
  for (const span of ["month", "last-month", "year", "all", "today"]) {
    const { now } = D.comparedOf({ span }, TODAY);
    const total = I.INCOME_SOURCES.map((s) => I.sumsIn(s, now, TODAY).earning).reduce((a, c) => a + c, 0);
    assert.equal(Math.round(F.revenueOf(now, TODAY).total * 100), total, `${span}: the Report's total is Finance Analytics' revenue`);
  }
});

test("REP-2 a payment that went through earned its whole price, or the fee on freelance work and a sale", () => {
  const r = { from: "2026-12-01", to: TODAY };
  for (const s of I.INCOME_SOURCES)
    for (const x of I.rowsIn(s, r, TODAY)) {
      const earned = s === "providers" || s === "marketplace" ? x.fee : x.amount;
      if (x.status === "success") assert.equal(x.earning, earned, `${x.id} earned what the Report shows`);
      else assert.equal(x.earning, 0, `${x.id} (${x.status}) earned nothing`);
    }
  assert.match(PAGE, /earnedOf = \(x: ShownTx\) => \(x\.source === "providers" \|\| x\.source === "marketplace" \? x\.fee : x\.amount\)/);
});

test("REP-3 the chart's points add up to the period's earning", () => {
  const period = { span: "month" };
  const { now } = D.comparedOf(period, TODAY);
  for (const s of I.INCOME_SOURCES) {
    let cents = 0;
    for (const b of D.pointsOf(period, TODAY))
      if (b.range.from <= TODAY) cents += I.sumsIn(s, { from: b.range.from, to: b.range.to < TODAY ? b.range.to : TODAY }, TODAY).earning;
    assert.equal(cents, I.sumsIn(s, now, TODAY).earning, `${s}: the month's daily points add up to its card`);
  }
});

test("REP-4 the page: one period, the cards, the chart, the list of paid payments, the details", () => {
  assert.match(ROUTE, /Income Sources · IDEEZA Super Admin/);
  assert.match(ROUTE, /7540:131176/);
  assert.match(PAGE, /usePeriodInAddress\("month"\)/);
  assert.match(PAGE, /choices=\{FINANCE_PERIODS\}\s+rangeLabel=\{FINANCE_RANGE_LABEL\}\s+named\s+tall/);
  assert.match(PAGE, /Sample payments/);
  assert.match(PAGE, /PostToastProvider/);
  assert.match(PAGE, /Total Earning/);
  assert.match(PAGE, /EARNING_WORD\[s\]/);
  assert.match(PAGE, /Earnings over time/);
  assert.match(PAGE, /aria-expanded=\{open\}/, "the chart folds");
  assert.match(PAGE, /x\.shown !== "failed"/, "failed payments aren't listed");
  assert.match(PAGE, /page="report"/);
  assert.match(PAGE, /useTxInAddress/);
  assert.match(PAGE, /<TxDetails[\s\S]*?covered=\{!!dialogs\}/);
  assert.match(PAGE, /exportFileOf\(shown, "report"/);
  for (const name of ["Source type", "Status", "Activity Type"]) assert.match(PAGE, new RegExp(`name="${name}"`));
  assert.match(PAGE, /<StateCard/);
  assert.match(PAGE, /<Skeleton/);
  assert.match(PAGE, /Clear filters/);
  assert.match(PAGE, /DataTable<ShownTx>/);
});

test("REP-5 DS values only, no brand fill, and the Marketplace Fee Details", () => {
  for (const s of [PAGE, MARKET]) {
    assert.doesNotMatch(s, /#[0-9a-fA-F]{3,8}\b/, "no hand-typed colours");
    assert.doesNotMatch(s, /font-normal/);
    assert.doesNotMatch(s, /hierarchy="primary"/, "no brand fill on this page");
    assert.doesNotMatch(s, /\b(sm|lg|2xl):[a-z]/, "breakpoints are md and xl only");
  }
  assert.match(PAGE, /SERIES\[0\][\s\S]*SERIES\[3\][\s\S]*SERIES\[4\]/, "the series colours in a fixed order, the fifth from the shared list");
  assert.match(MARKET, /DetailsProps<"marketplace">/);
  assert.match(MARKET, /covered=\{covered\}/);
  assert.match(MARKET, /Marketplace Fee Details/);
  assert.match(MARKET, /personOf\(x\.seller\)/);
  assert.match(MARKET, /MARKET_FEE_BPS/);
  assert.match(MARKET, /menuOf\(x, page\)/);
  assert.match(MARKET, /onAction\(m\.action\)/);
});
