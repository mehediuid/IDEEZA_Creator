// Super Admin › Finance › Analytics (Figma Super Admin V2 › Finance Analytics — States (Finance Spec),
// 16420:24636): the Select Time list, every figure adding up and agreeing with the pages that show the
// same money, the journal's entries balancing, and the page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const F = await import("../../.tmp-test/lib/admin/finance-data.js");
const I = await import("../../.tmp-test/lib/admin/income.js");
const D = await import("../../.tmp-test/lib/admin/dashboard-data.js");
const { addDays } = await import("../../.tmp-test/lib/blog/date-range.js");
const U = await import("../../.tmp-test/lib/admin/users-data.js");
const S = await import("../../.tmp-test/lib/admin/providers-data.js");
const PL = await import("../../.tmp-test/lib/create/plans.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const A = await import("../../.tmp-test/lib/admin/accounts.js");
const B = await import("../../.tmp-test/lib/admin/books.js");
const J = await import("../../.tmp-test/lib/admin/journal.js");
const L = await import("../../.tmp-test/lib/admin/ledger.js");
const M = await import("../../.tmp-test/lib/admin/market-ledger.js");
const chart = A.chartOf(A.EMPTY_ACCOUNTS);
/** The books as the pages read them, with the Journal's samples. */
const BOOKS = { postings: L.postingsOf(J.journalOf({ v: 1, entries: [] }, TODAY), chart), chart, today: TODAY };

test("FIN-1 Select Time: the Figma's list, each its days and what its change is against", () => {
  assert.deepEqual(
    F.FINANCE_PERIODS.map((p) => p.label),
    ["All dates", "Today", "This week", "Last week", "This month", "Last month", "This quarter", "Last quarter", "This year", "Last year", "Last 3 years", "Last 5 years"],
  );
  assert.equal(F.FINANCE_RANGE_LABEL, "Custom date range");
  const r = (span) => D.rangeOf({ span }, TODAY);
  assert.deepEqual(r("today"), { from: TODAY, to: TODAY });
  assert.deepEqual(r("last-week"), { from: "2026-12-07", to: "2026-12-13" });
  assert.deepEqual(r("last-month"), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(r("quarter"), { from: "2026-10-01", to: "2026-12-31" });
  assert.deepEqual(r("last-quarter"), { from: "2026-07-01", to: "2026-09-30" });
  assert.deepEqual(r("last-year"), { from: "2025-01-01", to: "2025-12-31" });
  // Reaching back before IDEEZA opened starts the day it opened.
  assert.deepEqual(r("all"), { from: D.LAUNCH, to: TODAY });
  assert.deepEqual(r("3-years"), { from: D.LAUNCH, to: TODAY });
  assert.deepEqual(r("5-years"), { from: D.LAUNCH, to: TODAY });
  assert.equal(D.comparedOf({ span: "today" }, TODAY).against, "yesterday");
  assert.deepEqual(D.comparedOf({ span: "last-quarter" }, TODAY).before, { from: "2026-04-01", to: "2026-06-30" });
  assert.deepEqual(D.comparedOf({ span: "quarter" }, TODAY).before, { from: "2026-07-01", to: "2026-09-17" }, "this quarter so far against as many days of the last");
  assert.equal(D.comparedOf({ span: "last-year" }, TODAY).against, "the year before");
  for (const span of ["all", "3-years", "5-years"]) assert.equal(D.comparableOf({ span }, TODAY), false, `${span}: nothing before launch`);
  for (const span of ["today", "week", "month", "quarter", "year", "last-month"]) assert.equal(D.comparableOf({ span }, TODAY), true, span);
  assert.equal(D.bucketsOf({ span: "all" }, TODAY).length, 24, "since launch by month");
  assert.equal(D.bucketsOf({ span: "last-week" }, TODAY).length, 7);
  assert.ok(D.isPreset("last-quarter") && !D.isPreset("range"));
});

test("FIN-2 revenue is its five sources, Income Sources' rows added up, and agrees with the Dashboard, Users and Service Provider pages", () => {
  const month = D.comparedOf({ span: "month" }, TODAY).now;
  const rev = F.revenueOf(month, TODAY);
  assert.deepEqual(Object.keys(rev.parts), ["Subscription", "AI Credit", "Premium parts", "Marketplace fee", "Freelance fee"]);
  assert.ok(Math.abs(rev.total - Object.values(rev.parts).reduce((a, b) => a + b, 0)) < 0.005);
  // Each source is its rows on Income Sources: what IDEEZA kept, to the cent.
  for (const [source, income] of Object.entries(F.INCOME_OF)) {
    const rows = I.rowsIn(income, month, TODAY);
    assert.equal(Math.round(rev.parts[source] * 100), rows.reduce((a, x) => a + x.earning, 0), source);
  }
  // The marketplace fee is 2.5% of every sale, the sales Users' sales; the freelance fee 10% of the work kept.
  const sales = I.rowsIn("marketplace", month, TODAY);
  assert.equal(sales.reduce((a, x) => a + x.amount, 0) / 100, M.salesDollarsIn(month, TODAY), "the sales are Users' sales");
  assert.ok(Math.abs(rev.parts["Marketplace fee"] - M.salesDollarsIn(month, TODAY) * 0.025) < sales.length * 0.01, "the 2.5% marketplace fee");
  // Service Provider Analytics' IDEEZA fees and Users Cashflow's IDEEZA earning, bucket by bucket.
  const flow = S.providerCashflowOf({ span: "year" }, TODAY);
  flow.buckets.forEach((b, i) => {
    const parts = F.revenueOf(b.range, TODAY).parts;
    assert.equal(parts["Freelance fee"], flow.fees[i], `${b.label}: the freelance fee`);
    assert.equal(B.ideezaEarningIn(BOOKS, b.range), Math.round((parts.Subscription + parts["AI Credit"] + parts["Premium parts"] + parts["Marketplace fee"]) * 100) / 100);
  });
  // Active Subscribers are User Analytics' paid plans today; MRR their prices.
  const plans = U.subscriptionOverview(TODAY).slices;
  const paid = plans.filter((s) => s.label !== "Free");
  assert.equal(F.subscribersOn(TODAY, TODAY), paid.reduce((a, s) => a + s.value, 0));
  const price = (tier) => (1 - F.YEARLY_SHARE) * PL.priceOf(tier, "monthly").perMonth + F.YEARLY_SHARE * PL.priceOf(tier, "yearly").perMonth;
  const mrr = paid.reduce((a, s) => a + s.value * price(s.label.toLowerCase()), 0);
  assert.ok(Math.abs(F.mrrOn(TODAY, TODAY) - mrr) < 0.01);
  const cards = B.financeCardsOf(BOOKS, { span: "month" });
  assert.equal(cards.now.gmv, Math.round(M.salesDollarsIn(month, TODAY)), "GMV is Users Cashflow's Users' sales");
  assert.equal(cards.now.revenue, rev.total);
  // The Dashboard's Total Revenue is everything earned since launch, read from here.
  assert.equal(B.revenueSinceLaunchIn(BOOKS), B.financeOf(BOOKS, { from: D.LAUNCH, to: TODAY }).revenue);
  assert.match(src("components/admin/dashboard/dashboard-page.tsx"), /revenueSinceLaunchIn\(books\)/);
  assert.match(src("components/admin/users/users-page.tsx"), /ideezaEarningIn\(books, b\.range\)/);
  // No plan count jumps on the 1st: a month's last day and the next month's first are close.
  const last = U.planCountsOn("2026-11-30", TODAY);
  const first = U.planCountsOn("2026-12-01", TODAY);
  last.forEach((n, i) => assert.ok(Math.abs(first[i] - n) <= Math.max(3, n * 0.02), `plan ${i}`));
});

test("FIN-3 costs, margins, payouts and cash add up, and every week, month and quarter makes a profit", () => {
  for (const span of ["today", "week", "month", "quarter", "year", "last-year", "all"]) {
    const c = B.financeCardsOf(BOOKS, { span });
    const now = c.now;
    const range = D.comparedOf({ span }, TODAY).now;
    const exp = B.expensesIn(BOOKS, range);
    const near = (a, b, w) => assert.ok(Math.abs(a - b) < 0.005, w);
    near(now.expense, exp.parts.reduce((a, [, v]) => a + v, 0), `${span}: expense is its parts`);
    near(now.netIncome, now.revenue - now.expense, `${span}: net income`);
    assert.equal(now.withdrawalFees, exp.parts.find(([n]) => n === "Withdrawal fees")?.[1] ?? 0);
    assert.equal(now.payouts.requested, now.payouts.cancelled + now.payouts.inProgress + now.payouts.complete, `${span}: every payout in one place`);
    assert.ok(now.grossMargin >= now.netMargin && now.netMargin > 0 && now.grossMargin <= 100);
    assert.ok(now.churn > 2 && now.churn < 3.5, `${span}: a month's churn`);
    // 2025 was the first year: Last year has nothing before it either.
    assert.equal(c.before === null, ["all", "last-year"].includes(span));
    const bars = B.profitBarsOf(BOOKS, { span });
    bars.buckets.forEach((b, i) => {
      if (b.range.from > TODAY) return;
      // The books pay the suppliers on the 1st and the staff on the last day: that day or week can cost more
      // than it earns, a month doesn't.
      if (addDays(b.range.from, 27) <= b.range.to) assert.ok(bars.profit[i] > 0, `${span} ${b.label}: profit`);
      near(bars.profit[i], bars.revenue[i] - bars.expense[i], b.label);
    });
  }
  // Withdrawals take three days: only the last three days' are on their way.
  assert.equal(F.payoutsOf({ from: "2026-11-01", to: "2026-11-30" }, TODAY).inProgress, 0);
  assert.ok(F.payoutsOf({ from: "2026-12-16", to: TODAY }, TODAY).inProgress > 0);
  // The cash in the bank: what it opened with, plus what the books took in, less what they paid out.
  const flow = B.cashflowIn(BOOKS, { from: D.LAUNCH, to: TODAY });
  assert.equal(Math.round(B.cashOn(BOOKS, TODAY) * 100), Math.round((F.OPENING_CASH + flow.in - flow.out) * 100));
  // Running totals agree with a walk from launch to the last digit.
  assert.equal(D.sinceLaunchOf("newUsers", "2026-06-30", TODAY), D.sumOf("newUsers", { from: D.LAUNCH, to: "2026-06-30" }, TODAY));
  assert.deepEqual(B.expenseSlicesOf(BOOKS, { span: "month" }).map((s) => s.value), [...B.expenseSlicesOf(BOOKS, { span: "month" }).map((s) => s.value)].sort((a, b) => b - a), "the largest cost first");
  assert.equal(D.moneyWords(-3961), "\u2212$3,961", "a minus before the dollar sign");
});

test("FIN-4 the books' entries: every day balanced, cash in every entry, payroll at month end", () => {
  const days = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];
  const entries = days.flatMap((d) => F.bookedOn(d, TODAY));
  assert.ok(entries.length >= days.length * 2, "each day books its receipts");
  for (const e of entries) {
    const t = F.entryTotalOf(e);
    assert.equal(t.debit, t.credit, `${e.type} ${e.name}: debits and credits agree`);
    assert.ok(t.debit > 0);
    assert.ok(["Receive", "Expense", "Bill"].includes(e.type));
    for (const l of e.lines) assert.ok((l.debit > 0) !== (l.credit > 0), "a line is a debit or a credit");
  }
  assert.ok(entries.filter((e) => e.type !== "Bill").every((e) => e.lines.some((l) => l.account === F.CASH)), "cash moves in every receipt and payment");
  // The same entries on every visit; a month's last day books its payroll; the 1st its running costs.
  assert.deepEqual(F.bookedOn("2026-12-17", TODAY), F.bookedOn("2026-12-17", TODAY));
  assert.ok(F.bookedOn("2026-11-30", TODAY).some((e) => e.name === "IDEEZA staff" && e.lines[0].account === "Payroll expenses"));
  assert.ok(F.bookedOn("2026-12-01", TODAY).some((e) => e.type === "Bill" && e.name === "Suppliers"));
  assert.equal(F.centsWords(200000), "$2,000.00");
});

test("FIN-5 the page: every Figma part, the panel's own pieces, its route, name and sidebar rows", () => {
  const page = src("components/admin/finance/analytics-page.tsx");
  for (const label of [
    "Total Revenue",
    "Total Expense",
    "Net Income",
    "Cash Balance",
    "MRR",
    "Churn Rate",
    "Active Subscribers",
    "GMV",
    "Gross Margin",
    "Failed Charges",
    "Net Margin",
    "Withdrawal Fees",
    "Payouts Requested",
    "Payouts Cancelled",
    "Payouts In Progress",
    "Payouts Complete",
    "MRR Growth Trend",
    "Revenue by Source",
    "Expense Breakdown",
    "Revenue vs Expense vs Net Profit",
    "Recent Journal Entry",
    "Quick Start",
  ])
    assert.ok(page.includes(`"${label}"`), label);
  for (const q of ["Add new journal", "Add new account", "Generate payroll"]) assert.ok(page.includes(q), q);
  for (const part of ["<DashboardHeader", "<Totals", "<CashflowCard", "<BarList", "<AreaChart", "<BarChart", "<JournalTable", "<ViewMenu"]) assert.ok(page.includes(part), part);
  assert.ok(!page.includes('hierarchy="primary"'), "no brand fill: an analytics page asks nothing of the admin");
  const table = src("components/admin/finance/journal-table.tsx");
  for (const h of ["Date", "Transaction Type", "Number", "Name", "Description", "Account", "Debit", "Credit"]) assert.ok(table.includes(`"${h}"`), h);
  for (const f of [page, table, src("lib/admin/finance-data.ts")]) assert.ok(!/#[0-9a-f]{3,6}\b/i.test(f), "no colours of its own");
  // The Dashboard's Cashflow card is the one card both pages draw.
  assert.ok(src("components/admin/dashboard/dashboard-page.tsx").includes('from "./cashflow"'));
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/finance").page, "Super Admin › Finance › Analytics");
  const nav = src("components/admin/nav.ts");
  const group = nav.slice(nav.indexOf('label: "Finance"'), nav.indexOf('label: "NFT Marketplace"'));
  assert.deepEqual(
    [...group.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]),
    ["Finance", "Analytics", "Journal", "Profit & Loss", "Balance Sheet", "Trial Balance", "Chart of Accounts", "Payers & Payees", "Income Sources", "Report", "Subscriptions", "Premium Parts", "Service Providers", "AI Credits", "Payroll", "Payroll", "Incr & Promotion", "Employee Salaries", "Withdraw Request"],
  );
  assert.match(group, /slug: "finance", icon: Analytics01Icon, built: true, exact: true/);
  assert.equal((group.match(/built: true/g) ?? []).length, 16, "Analytics, Journal, the three statements, Chart of Accounts, Payers & Payees, Income Sources' five pages, Payroll's three and Withdraw Request are built");
  for (const [slug, name] of [["profit-and-loss", "Profit & Loss"], ["balance-sheet", "Balance Sheet"], ["trial-balance", "Trial Balance"], ["chart-of-accounts", "Chart of Accounts"], ["payers-and-payees", "Payers & Payees"]])
    assert.equal(P.pageRefFor(`/admin/finance/${slug}`).page, `Super Admin › Finance › ${name}`);
});
