// Super Admin › Finance › Chart of Accounts (Figma Super Admin V2 › Chart of Accounts, 11432:30605): the
// list's search and filters, codes suggested and unique, accounts the books need kept enabled and named,
// an Edit that keeps an account on its side of the books, a ledger whose running balance and Total agree
// with the list's Balance, and the page drawn from the panel's own parts in the Figma's words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const A = await import("../../.tmp-test/lib/admin/accounts.js");
const J = await import("../../.tmp-test/lib/admin/journal.js");
const L = await import("../../.tmp-test/lib/admin/ledger.js");
const F = await import("../../.tmp-test/lib/admin/finance-data.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const store = A.accountsStoreOf(null);
const chart = A.chartOf(store);
const types = A.typesOf(store);

test("CHART-1 search and filters keep the chart's order by code", () => {
  const codes = chart.map((a) => Number(a.code));
  assert.deepEqual(
    codes,
    [...codes].sort((a, b) => a - b),
  );
  assert.equal(A.filterChart(chart, A.NO_CHART_FILTERS).length, chart.length);
  assert.ok(!A.chartFiltered(A.NO_CHART_FILTERS));
  // Search: a name, a code, a Detail Type.
  assert.deepEqual(
    A.filterChart(chart, { ...A.NO_CHART_FILTERS, q: "1000" }).map((a) => a.name),
    [F.CASH],
  );
  assert.ok(A.filterChart(chart, { ...A.NO_CHART_FILTERS, q: "receivable" }).every((a) => /receivable/i.test(a.name) || /receivable/i.test(a.detail)));
  assert.ok(A.filterChart(chart, { ...A.NO_CHART_FILTERS, q: "operating expenses" }).length > 3, "a Detail Type finds its accounts");
  // Account Type and Status.
  const fixed = A.filterChart(chart, { ...A.NO_CHART_FILTERS, type: "non-current-assets" });
  assert.ok(fixed.length >= 3 && fixed.every((a) => a.type === "non-current-assets"));
  const off = { ...store, edits: { ...store.edits, "Allowance for Bad Debt": { enabled: false } } };
  const offChart = A.chartOf(off);
  assert.deepEqual(
    A.filterChart(offChart, { ...A.NO_CHART_FILTERS, status: "disabled" }).map((a) => a.name),
    ["Allowance for Bad Debt"],
  );
  assert.equal(A.CHART_STATUS_WORD[A.statusOfAccount(offChart.find((a) => a.name === "Allowance for Bad Debt"))], "Disabled");
  // Date Range reads the Opening Date.
  const added = A.accountOfForm({ ...A.emptyAccountForm(TODAY), name: "Petty Cash", detail: "Cash and Cash Equivalents", type: "current-assets", description: "Notes and coins." }, chart);
  const withPetty = A.chartOf(A.withAccount(store, added));
  assert.deepEqual(
    A.filterChart(withPetty, { ...A.NO_CHART_FILTERS, range: { from: TODAY, to: TODAY } }).map((a) => a.name),
    ["Petty Cash"],
  );
});

test("CHART-2 a code is suggested from the Detail Type, free, and an empty one takes the next free code", () => {
  const used = new Set(chart.map((a) => a.code));
  const cash = A.suggestedCodeOf("Cash and Cash Equivalents", chart);
  assert.ok(cash && !used.has(cash) && cash.startsWith("1"), cash);
  const expense = A.suggestedCodeOf("Operating expenses", chart);
  assert.ok(expense && !used.has(expense) && expense.startsWith("6"), expense);
  assert.equal(A.suggestedCodeOf(null, chart), null);
  const form = { ...A.emptyAccountForm(TODAY), name: "Petty Cash", detail: "Cash and Cash Equivalents", type: "current-assets", description: "Notes and coins." };
  assert.deepEqual(A.accountErrorsOf(form, { chart, types, today: TODAY }), {});
  const a = A.accountOfForm(form, chart);
  assert.equal(a.code, cash);
  assert.equal(a.enabled, true, "Is Enabled is on to begin with");
  // A code in use is caught by its account's name; the Figma's required fields say its one sentence.
  const clash = A.accountErrorsOf({ ...form, code: "1000" }, { chart, types, today: TODAY });
  assert.match(clash.code, new RegExp(F.CASH.replace(/[()]/g, "\\$&")));
  const blank = A.accountErrorsOf(A.emptyAccountForm(TODAY), { chart, types, today: TODAY });
  for (const k of ["name", "type", "detail", "description"]) assert.equal(blank[k], A.REQUIRED, k);
  assert.equal(A.REQUIRED, "This field is required");
});

test("CHART-3 IDEEZA's own accounts keep their names, the books' accounts stay enabled, an edit keeps its side", () => {
  const cash = chart.find((a) => a.name === F.CASH);
  assert.ok(A.KEEP_ENABLED[F.CASH]);
  assert.ok(A.lockedNameWhy(cash));
  assert.equal(A.accountErrorsOf({ ...A.editFormOf(cash), enabled: false }, { chart, types, today: TODAY, editing: cash }).enabled, A.KEEP_ENABLED[F.CASH]);
  assert.equal(A.chartOf(A.withAccount(store, { ...cash, enabled: false })).find((a) => a.name === F.CASH).enabled, true, "the record never disables it");
  // An added account no entry names can be renamed; once used, it can't.
  const petty = A.accountOfForm({ ...A.emptyAccountForm(TODAY), name: "Petty Cash", detail: "Cash and Cash Equivalents", type: "current-assets", description: "x" }, chart);
  assert.equal(A.lockedNameWhy(petty, new Set()), null);
  assert.ok(A.lockedNameWhy(petty, new Set(["Petty Cash"])));
  // Edit offers only the types on its side of the books.
  const side = A.typesForAccount(cash, types).map((t) => t.id);
  assert.ok(side.includes("current-assets") && side.includes("non-current-assets"));
  assert.ok(!side.includes("expenses") && !side.includes("equity"));
  // A type in use.
  assert.ok(A.typeInUse("current-assets", chart));
  assert.ok(!A.typeInUse("fixed-asset", chart));
  assert.equal(A.typeNameOf("current-assets", types), "Current Assets");
});

test("CHART-4 a ledger's running balance ends on the list's Balance; with a range, its opening plus the range is the closing", () => {
  const entries = J.journalOf(J.journalStoreOf(null, TODAY), TODAY);
  const postings = L.postingsOf(entries, chart);
  const balances = L.balancesOn(postings, chart, TODAY);
  for (const name of [F.CASH, "Office Equipment", "Subscription revenue", "Accumulated Depreciation on PPE"]) {
    const account = chart.find((a) => a.name === name);
    const all = L.ledgerOf(postings, account, { from: "0000-01-01", to: TODAY });
    assert.equal(all.opening, 0, `${name}: nothing before every date`);
    assert.equal(all.closing, balances.get(name), `${name}: the ledger ends on the list's Balance`);
    if (all.rows.length) assert.equal(all.rows.at(-1).balance, all.closing);
    for (const r of all.rows) assert.ok(r.amount > 0 && (r.side === "Debit") === r.debit > 0);
    const part = L.ledgerOf(postings, account, { from: "2026-06-01", to: "2026-06-30" });
    const moved = part.rows.reduce((s, r) => s + (A.debitNormal(account.kind) ? r.debit - r.credit : r.credit - r.debit), 0);
    assert.equal(part.opening + moved, part.closing, `${name}: opening + June = closing`);
  }
  // The bank is a contra-free asset with thousands of lines; Accumulated Depreciation shows below zero.
  const dep = chart.find((a) => a.name === "Accumulated Depreciation on PPE");
  assert.ok(balances.get(dep.name) <= 0);
  assert.ok(L.ledgerOf(postings, chart.find((a) => a.name === F.CASH), { from: "0000-01-01", to: TODAY }).rows.length > 1000);
});

test("CHART-5 the page, its dialogs and its ledger are the panel's parts in the Figma's words", () => {
  const route = "app/(admin)/admin/finance/chart-of-accounts/page.tsx";
  assert.ok(existsSync(new URL(`../../src/${route}`, import.meta.url)));
  assert.match(src(route), /Chart of Accounts · IDEEZA Super Admin/);
  const page = src("components/admin/finance/accounts/accounts-page.tsx");
  const dialogs = src("components/admin/finance/accounts/account-dialogs.tsx");
  const ledger = src("components/admin/finance/accounts/ledger-summary.tsx");
  const view = src("components/admin/finance/accounts/ledger-view.ts");
  const exp = src("components/admin/finance/accounts/accounts-export.ts");
  for (const w of ['"Chart of Accounts"', "Sample accounts", "Search...", '"Account Type"', '"Status"', "Create New", "Ledger Summary", '"Edit"', "Make Disable", "Make Enable", "Code", "Detail Type", "Balance"])
    assert.ok(page.includes(w), `page: ${w}`);
  for (const part of ["DataTable", "Pager", "usePaged", "FilterMenu", "DateRangeFilter", "PageHeader", "Skeleton", "StateCard", "usePostToast", "Badge", "KEEP_ENABLED", "balancesOn"]) assert.ok(page.includes(part), `page uses ${part}`);
  for (const w of ["Create New Account", "Account Name *", "Account Type *", "Detail Type *", "Description Detail *", "Opening Balance", "Opening Date", "Is Enabled", "Add New Account Type", "Edit Account Type", "Account Type Name *", "Add Now", "Edit Account", "Description Detail (Optional)", "Update", "Enter the description details here", "Select Account Type", "Enter Balance"])
    assert.ok(dialogs.includes(w), `dialogs: ${w}`);
  for (const part of ["ModalFrame", "PickField", "SelectMenu", "Toggle", "TextInput", "Textarea", "LockedField", "accountErrorsOf", "typeErrorsOf", "suggestedCodeOf", "aria-disabled", "sheet"]) assert.ok(dialogs.includes(part), `dialogs use ${part}`);
  for (const w of ["Chart of Accounts › ", " › Ledger Summary", "Transaction Date", "Transaction ID", "Transaction Type", "Payer Name", "Total Amount", "journalHref", "DateRangeFilter", "ledgerOf", "Pager", "relative overflow-x-auto", "sticky left-0"])
    assert.ok(ledger.includes(w), `ledger: ${w}`);
  assert.ok(view.includes('"Split"'), "Split names a line shared by several accounts");
  assert.ok(exp.includes('"Opening balance"') && exp.includes('"Total Amount"'));
  for (const s of [page, dialogs, ledger, view, exp]) {
    assert.ok(!/XLCX|Summery|No any|Details Type/.test(s), "the Figma's typos are fixed");
    assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(s), "no hand-made colours");
    assert.ok(!/font-normal|font-bold/.test(s), "DS weights only");
    assert.ok(!/\b(sm|lg|2xl):/.test(s), "breakpoints md and xl only");
  }
  // One brand fill on the page: Create New.
  assert.equal((page.match(/hierarchy="primary"/g) ?? []).length, 1);
  // Finance Analytics' Quick Start opens Create New Account here.
  assert.match(src("components/admin/finance/analytics-page.tsx"), /id: "account", label: "Add new account", href: adminHref\("finance\/chart-of-accounts\?add=1"\), built: true/);
});
