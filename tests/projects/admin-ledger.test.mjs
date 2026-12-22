// Super Admin › Finance: the chart of accounts and the books under the statements (lib/admin/accounts.ts,
// lib/admin/ledger.ts). The chart's record reads its older form, codes stay unique, IDEEZA's own accounts
// keep their names and the ones the books use stay on; the books balance on every day, the year closes
// into Retained earnings, the Balance Sheet's cash is Finance Analytics' Cash Balance, and an account's
// ledger ends on its balance.
import { test } from "node:test";
import assert from "node:assert/strict";

const A = await import("../../.tmp-test/lib/admin/accounts.js");
const J = await import("../../.tmp-test/lib/admin/journal.js");
const L = await import("../../.tmp-test/lib/admin/ledger.js");
const F = await import("../../.tmp-test/lib/admin/finance-data.js");

const TODAY = "2026-12-18";
const entries = J.journalOf(J.journalStoreOf(null, TODAY), TODAY);
const store = A.accountsStoreOf(null);
const chart = A.chartOf(store);
const types = A.typesOf(store);
const postings = L.postingsOf(entries, chart);
const ALL = { from: "2025-01-01", to: TODAY };

test("LED-1 the chart: unique names and codes, a type and Detail Type on the same side, the books' accounts kept on", () => {
  assert.equal(new Set(chart.map((a) => a.name)).size, chart.length);
  assert.equal(new Set(chart.map((a) => a.code)).size, chart.length);
  for (const a of chart) {
    const type = types.find((t) => t.id === a.type);
    assert.ok(type, `${a.name} has a type`);
    assert.equal(A.classOfType(type), A.CLASS_OF_KIND[a.kind], `${a.name}: its type is on its side of the books`);
    assert.equal(A.kindOfDetail(a.detail), a.kind);
  }
  for (const e of entries) for (const l of e.lines) assert.ok(chart.some((a) => a.name === l.account), `${l.account} is in the chart`);
  for (const name of [F.CASH, "Subscription revenue", "AI services", "Payroll expenses", A.OPENING_EQUITY]) assert.ok(A.KEEP_ENABLED[name], `${name} can't be disabled`);
  const s = A.accountsStoreOf({ edits: { [F.CASH]: { enabled: false }, "Other expense": { enabled: false, code: "1000" } } });
  assert.equal(A.chartOf(s).find((a) => a.name === F.CASH).enabled, true, "the bank stays on");
  const other = A.chartOf(s).find((a) => a.name === "Other expense");
  assert.equal(other.enabled, false);
  assert.notEqual(other.code, "1000", "a code another account uses is dropped");
});

test("LED-2 the record reads its older form and the forms' checks", () => {
  const old = A.accountsStoreOf([{ name: "Petty Cash", kind: "Bank", description: "Small cash" }, { name: F.CASH, kind: "Bank" }]);
  assert.equal(old.added.length, 1, "an older added account is read, one that names IDEEZA's own is dropped");
  const petty = old.added[0];
  assert.equal(petty.detail, "Cash and Cash Equivalents");
  assert.equal(petty.type, "current-assets");
  assert.ok(A.CODE_PATTERN.test(petty.code) && !chart.some((a) => a.code === petty.code), "it gets a free code");
  assert.equal(A.nextCodeOf("Bank", chart), "1010");
  const ctx = { chart, types, today: TODAY };
  const blank = A.accountErrorsOf(A.emptyAccountForm(TODAY), ctx);
  for (const k of ["name", "type", "detail", "description"]) assert.equal(blank[k], A.REQUIRED, k);
  const ok = { ...A.emptyAccountForm(TODAY), name: "ETH Wallet", type: "current-assets", detail: "Cryptocurrency", description: "Our ETH", openingBalance: "7,500.00" };
  assert.deepEqual(A.accountErrorsOf(ok, ctx), {});
  const made = A.accountOfForm(ok, chart);
  assert.equal(made.kind, "Bank");
  assert.deepEqual(made.opening, { cents: 750000, day: TODAY });
  assert.ok(A.accountErrorsOf({ ...ok, detail: "Loans" }, ctx).detail, "a Detail Type must fit the type");
  assert.ok(A.accountErrorsOf({ ...ok, code: "1000" }, ctx).code, "a code in use");
  const cash = chart.find((a) => a.name === F.CASH);
  const edit = A.editFormOf(cash);
  assert.ok(A.accountErrorsOf({ ...edit, name: "Bank" }, { ...ctx, editing: cash }).name, "IDEEZA's own keep their names");
  assert.ok(A.accountErrorsOf({ ...edit, type: "income" }, { ...ctx, editing: cash }).type, "an account keeps its side");
  assert.equal(A.typeErrorsOf(A.EMPTY_TYPE_FORM, types).name, A.REQUIRED);
  assert.ok(A.typeErrorsOf({ name: "current assets", detail: "Inventory", description: "" }, types).name, "type names are unique");
  const withPetty = A.withAccount(store, made);
  assert.equal(A.chartOf(withPetty).length, chart.length + 1);
  assert.equal(A.withAccount(store, { ...cash, description: cash.description }).edits[F.CASH], undefined, "no change, no edit kept");
});

test("LED-3 the books balance every day and the year closes into Retained earnings", () => {
  for (const day of ["2025-01-01", "2025-06-30", "2025-12-31", "2026-01-01", TODAY]) {
    const tb = L.trialBalanceOf(postings, chart, "none", { from: "2025-01-01", to: day });
    assert.equal(tb.totals[0].debit, tb.totals[0].credit, `as of ${day}`);
  }
  const months = L.trialBalanceOf(postings, chart, "months", ALL);
  months.totals.forEach((t, i) => assert.equal(t.debit, t.credit, months.columns[i].label));
  const pl2025 = L.profitAndLossOf(postings, chart, "none", { from: "2025-01-01", to: "2025-12-31" });
  const net2025 = pl2025.rows.at(-1).total;
  const tb = L.trialBalanceOf(postings, chart, "none", ALL);
  const re = tb.rows.find((r) => r.account.name === A.RETAINED_EARNINGS);
  assert.equal(re.cells[0].credit, net2025, "2025's profit sits in Retained earnings in 2026");
  assert.ok(tb.rows.every((r) => !(A.CLASS_OF_KIND[r.account.kind] === "income" && r.cells[0].debit)), "income on its own side");
});

test("LED-4 the Balance Sheet balances, its cash is Finance Analytics' Cash Balance, and a ledger ends on its balance", () => {
  for (const by of ["none", "months", "quarters", "payee", "employee"]) {
    const bs = L.balanceSheetOf(postings, chart, types, by, { from: "2026-01-01", to: TODAY });
    const assets = bs.sections[0].totals[0];
    const le = bs.sections[1].totals.at(-1);
    assert.deepEqual(assets.cells, le.cells, by);
    assert.equal(assets.change, le.change, by);
  }
  const bs = L.balanceSheetOf(postings, chart, types, "none", ALL);
  const cash = bs.sections[0].groups.flatMap((g) => g.rows).find((r) => r.label === F.CASH);
  const handMade = postings.filter((p) => p.account === F.CASH && p.entry && p.entry.source === "manual").reduce((x, p) => x + p.debit - p.credit, 0);
  assert.equal(cash.cells[0] - handMade, Math.round(F.cashOn(TODAY, TODAY) * 100), "the books' cash, before hand-made entries");
  const ledger = L.ledgerOf(postings, chart.find((a) => a.name === F.CASH), { from: "2026-12-01", to: TODAY });
  assert.equal(ledger.closing, L.balancesOn(postings, chart, TODAY).get(F.CASH));
  assert.equal(ledger.closing - ledger.opening, ledger.debit - ledger.credit);
  assert.ok(ledger.rows.every((r, i) => i === 0 || r.day >= ledger.rows[i - 1].day), "oldest first");
  const pl = L.profitAndLossOf(postings, chart, "months", { from: "2026-01-01", to: TODAY });
  const net = pl.rows.at(-1);
  assert.equal(net.total, net.cells.reduce((x, y) => x + y, 0));
  const tb = L.trialBalanceOf(postings, chart, "none", ALL);
  const profit = tb.rows.filter((r) => ["income", "expense"].includes(A.CLASS_OF_KIND[r.account.kind])).reduce((x, r) => x + r.cells[0].credit - r.cells[0].debit, 0);
  assert.equal(net.total, profit, "this year's Profit & Loss is the Trial Balance's income less costs");
});

test("LED-5 openings: an added account's and a payer's are set against Opening Balance Equity", () => {
  const eth = A.accountOfForm({ ...A.emptyAccountForm("2026-06-01"), name: "ETH Wallet", type: "current-assets", detail: "Cryptocurrency", description: "x", openingBalance: "100" }, chart);
  const chart2 = A.chartOf(A.withAccount(store, eth));
  const p2 = L.postingsOf(entries, chart2, [{ name: "Acme Studio", kind: "payer", cents: 5000, day: "2026-05-01" }]);
  const bal = L.balancesOn(p2, chart2, TODAY);
  assert.equal(bal.get("ETH Wallet"), 10000);
  assert.equal(bal.get(A.OPENING_EQUITY), 15000);
  assert.equal(bal.get(A.ACCOUNTS_RECEIVABLE), 5000);
  const tb = L.trialBalanceOf(p2, chart2, "none", ALL);
  assert.equal(tb.totals[0].debit, tb.totals[0].credit);
  assert.equal(L.txnKindOf({ lines: [{ account: "ETH Wallet", counterparty: "" }] }, new Map(chart2.map((a) => [a.name, a]))), "crypto");
  assert.equal(L.txnKindOf({ lines: [{ account: "Depreciation", counterparty: "" }] }, new Map(chart2.map((a) => [a.name, a]))), "internal");
});
