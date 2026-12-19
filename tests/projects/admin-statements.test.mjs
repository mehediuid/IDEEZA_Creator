// Super Admin › Finance › Trial Balance, Profit & Loss and Balance Sheet (Figma Super Admin V2 ›
// Trial Balance 11517:671664, Profit & Loss 16071:22252, Balance Sheet 16149:437185): every statement adds
// up in every Display choice (the Trial Balance's debits equal its credits, the Balance Sheet's assets
// equal its liabilities and equity, Profit & Loss's net is its income less its costs), the General
// Ledger behind a Balance Sheet figure ends on that figure, the downloads hold what is shown, and the
// pages are drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const A = await import("../../.tmp-test/lib/admin/accounts.js");
const J = await import("../../.tmp-test/lib/admin/journal.js");
const L = await import("../../.tmp-test/lib/admin/ledger.js");
const X = await import("../../.tmp-test/lib/admin/statement-export.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const entries = J.journalOf(J.journalStoreOf(null, TODAY), TODAY);
const store = A.accountsStoreOf(null);
const chart = A.chartOf(store);
const types = A.typesOf(store);
const postings = L.postingsOf(entries, chart);
const RANGES = [
  { from: "2025-01-01", to: TODAY },
  { from: "2026-01-01", to: TODAY },
  { from: "2026-11-01", to: "2026-11-30" },
  { from: "2025-03-15", to: "2025-04-20" },
];
const DATES = ["days", "weeks", "months", "quarters", "year"];
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

test("STM-1 the Trial Balance: debits equal credits in every column of every Display choice", () => {
  for (const range of RANGES)
    for (const by of ["none", ...DATES])
      for (const hideZero of [true, false]) {
        const tb = L.trialBalanceOf(postings, chart, by, range, { hideZero });
        assert.ok(tb.rows.length > 0, `${by} ${range.from}: rows`);
        assert.equal(tb.totals.length, tb.columns.length);
        tb.totals.forEach((t, i) => {
          assert.equal(t.debit, t.credit, `${by} ${range.from}–${range.to} column ${tb.columns[i].label}: debits equal credits`);
          assert.equal(t.debit, sum(tb.rows.map((r) => r.cells[i].debit)), "the Total is its rows");
        });
        for (const r of tb.rows) for (const c of r.cells) assert.ok(!(c.debit && c.credit), `${r.account.name}: one side only`);
        if (hideZero) for (const r of tb.rows) assert.ok(r.cells.some((c) => c.debit || c.credit), "a zero-balance account is hidden");
        if (by !== "none") assert.ok(tb.columns.length <= J.COLUMNS_MAX[by], "cut to the last columns");
      }
  // The three sectors are the whole: their rows and their totals add up to All.
  const all = L.trialBalanceOf(postings, chart, "none", RANGES[0], { hideZero: false });
  const parts = L.SECTORS.map((sector) => L.trialBalanceOf(postings, chart, "none", RANGES[0], { sector, hideZero: false }));
  assert.equal(sum(parts.map((p) => p.rows.length)), all.rows.length);
  assert.equal(sum(parts.map((p) => p.totals[0].debit)), all.totals[0].debit);
  assert.equal(sum(parts.map((p) => p.totals[0].credit)), all.totals[0].credit);
  // A month's column is the balance as of its last day.
  const months = L.trialBalanceOf(postings, chart, "months", RANGES[1], { hideZero: false });
  const nov = months.columns.findIndex((c) => c.key === "2026-11");
  const asOfNov = L.trialBalanceOf(postings, chart, "none", { from: "2026-01-01", to: "2026-11-30" }, { hideZero: false });
  assert.equal(months.totals[nov].debit, asOfNov.totals[0].debit);
});

test("STM-2 the Balance Sheet: assets equal liabilities and equity in every column, every Display and Transaction Type", () => {
  for (const range of RANGES)
    for (const by of ["none", "payee", ...DATES])
      for (const txn of ["all", ...L.TXN_KINDS]) {
        const bs = L.balanceSheetOf(postings, chart, types, by, range, txn);
        const totals = new Map(bs.sections.flatMap((s) => s.totals).map((t) => [t.id, t]));
        const assets = totals.get("total-assets");
        const claims = totals.get("total-liabilities-equity");
        bs.columns.forEach((c, i) => assert.equal(assets.cells[i], claims.cells[i], `${by} ${txn} ${range.from} ${c.label}: assets = liabilities + equity`));
        assert.equal(assets.change, claims.change, `${by} ${txn}: the changes agree too`);
        // The lines the page draws: each group's Total is its accounts.
        const lines = X.balanceSheetLinesOf(bs);
        for (const s of bs.sections)
          for (const g of s.groups) {
            const sub = lines.find((l) => l.kind === "subtotal" && l.type === g.type.name && l.section === s.label);
            const accounts = lines.filter((l) => l.kind === "account" && l.type === g.type.name && l.section === s.label);
            sub.cells.forEach((v, i) => assert.equal(v, sum(accounts.map((a) => a.cells[i])), `${g.type.name}: its Total is its accounts`));
          }
      }
  const bs = L.balanceSheetOf(postings, chart, types, "none", RANGES[0]);
  const lines = X.balanceSheetLinesOf(bs);
  assert.deepEqual(
    lines.filter((l) => l.kind === "total").map((l) => l.label),
    ["Total Assets", "Total Liabilities", "Total Liabilities & Equity"],
    "a lone Equity group's Total is the section's (no Total Equity twice)",
  );
  assert.ok(lines.some((l) => l.label === L.CURRENT_NET_INCOME && l.drill === false), "the year's net income has no ledger");
});

test("STM-3 a Balance Sheet figure's General Ledger ends on the figure", () => {
  const check = (bs, keepOf, rangeOf) => {
    for (const l of X.balanceSheetLinesOf(bs).filter((l) => l.kind === "account" && l.drill)) {
      const account = chart.find((a) => a.name === l.account);
      l.cells.forEach((figure, i) => {
        const ledger = L.ledgerOf(postings.filter(keepOf(i)), account, rangeOf(i));
        assert.equal(ledger.closing, figure, `${l.account} column ${i}: the ledger ends on the figure`);
        assert.equal(ledger.opening + (A.debitNormal(account.kind) ? ledger.debit - ledger.credit : ledger.credit - ledger.debit), ledger.closing);
      });
    }
  };
  const range = RANGES[1];
  check(L.balanceSheetOf(postings, chart, types, "none", range), () => () => true, () => range);
  const months = L.balanceSheetOf(postings, chart, types, "months", range);
  check(months, () => () => true, (i) => ({ from: months.columns[i].from, to: months.columns[i].to }));
  const payee = L.balanceSheetOf(postings, chart, types, "payee", range);
  check(payee, (i) => (p) => p.payer === payee.columns[i].key, () => range);
  const bank = L.balanceSheetOf(postings, chart, types, "none", range, "bank");
  check(bank, () => (p) => p.txn === "bank", () => range);
});

test("STM-4 Profit & Loss: net income is income less costs, the Total column is its columns, every Display choice", () => {
  for (const range of RANGES)
    for (const by of ["none", "payee", "employee", ...DATES]) {
      const pl = L.profitAndLossOf(postings, chart, by, range);
      const net = pl.rows.find((r) => r.kind === "net");
      const lines = pl.rows.filter((r) => r.kind === "line");
      assert.equal(net.total, sum(lines.map((r) => r.total)), `${by} ${range.from}: Net Income = income − costs`);
      for (const r of pl.rows.filter((r) => r.kind !== "section")) assert.equal(r.total, sum(r.cells), `${by}: ${r.label}'s Total is its columns`);
      const gross = pl.rows.find((r) => r.id === "gross-profit");
      const income = pl.rows.find((r) => r.id === "total-income");
      const costs = pl.rows.filter((r) => r.kind === "line" && r.account?.kind === "Cost of revenue");
      assert.equal(gross.total, income.total + sum(costs.map((r) => r.total)), "Gross Profit = Total Income − Cost of Service");
      if (by === "payee" || by === "employee" || by === "none") {
        const whole = L.profitAndLossOf(postings, chart, "none", range);
        assert.equal(net.total, whole.rows.find((r) => r.kind === "net").total, `${by}: the columns add up to the period`);
      }
    }
  // The four Transaction Types add up to All.
  const range = RANGES[0];
  const netOf = (txn) => L.profitAndLossOf(postings, chart, "none", range, txn).rows.find((r) => r.kind === "net").total;
  assert.equal(sum(L.TXN_KINDS.map(netOf)), netOf("all"));
  // Costs are below zero, so they are written in brackets.
  const pl = L.profitAndLossOf(postings, chart, "none", range);
  assert.ok(pl.rows.filter((r) => r.kind === "line" && r.account?.kind === "Expense").every((r) => r.total <= 0));
  assert.deepEqual(
    pl.rows.filter((r) => r.kind === "section").map((r) => r.label),
    ["INCOME", "Less: Cost of Service", "OPERATING EXPENSES", "NON-OPERATING REVENUE & EXPENSES"],
  );
});

test("STM-5 money words and file names", () => {
  assert.equal(X.bracketWords(123456), "$1,234.56");
  assert.equal(X.bracketWords(-123456), "($1,234.56)");
  assert.equal(X.bracketWords(0), "-");
  assert.equal(X.changeWords(500000), "+$5,000.00");
  assert.equal(X.changeWords(-200000), "\u2212$2,000.00");
  assert.equal(X.changeWords(0), "-");
  assert.equal(X.sideWords(-5), "$0.05", "a side has no sign");
  assert.equal(X.statementNameOf("trial-balance", "none", TODAY, "csv"), "ideeza-trial-balance-2026-12-18.csv");
  assert.equal(X.statementNameOf("balance-sheet", "months", TODAY, "pdf"), "ideeza-balance-sheet-by-month-2026-12-18.pdf");
  assert.equal(X.statementNameOf("profit-and-loss", "payee", TODAY, "xlsx"), "ideeza-profit-and-loss-by-payer-or-payee-2026-12-18.xlsx");
});

test("STM-6 the downloads hold exactly what is shown", () => {
  const range = RANGES[1];
  const lines = (csv) => csv.trimEnd().split("\r\n");
  const tb = L.trialBalanceOf(postings, chart, "none", range, { hideZero: true });
  const tbCsv = X.statementFileOf({ kind: "trial-balance", data: tb }, "csv", TODAY, "t").body;
  assert.equal(lines(tbCsv)[0], "Code,Accounts Title,Debit,Credit");
  assert.equal(lines(tbCsv).length, 1 + tb.rows.length + 1, "heads, a row per account shown, Total");
  assert.match(lines(tbCsv).at(-1), /^,Total,/);
  const tbm = L.trialBalanceOf(postings, chart, "months", range, { hideZero: true });
  const tbmHead = X.trialBalanceTableOf(tbm)[0];
  assert.equal(tbmHead.length, 2 + tbm.columns.length * 2);
  assert.equal(tbmHead[2], `${tbm.columns[0].label} Debit`);

  const pl = L.profitAndLossOf(postings, chart, "none", range);
  const plCsv = X.statementFileOf({ kind: "profit-and-loss", data: pl }, "csv", TODAY, "t").body;
  assert.equal(lines(plCsv)[0], "Category,Amount");
  assert.equal(lines(plCsv).length, 1 + pl.rows.length);
  const plq = L.profitAndLossOf(postings, chart, "quarters", range);
  assert.deepEqual(X.profitAndLossTableOf(plq)[0], ["Category", ...plq.columns.map((c) => c.label), "Total"]);

  const bs = L.balanceSheetOf(postings, chart, types, "none", range);
  const bsRows = X.balanceSheetTableOf(bs);
  assert.deepEqual(bsRows[0], ["Section", "Account Type", "Account", "Amount (USD)", "Profit/Loss (Cumulative)"]);
  assert.equal(bsRows.length, 1 + X.balanceSheetLinesOf(bs).filter((l) => l.kind !== "group").length, "every account, folded or not, and every Total");

  for (const s of [
    { kind: "trial-balance", data: tbm },
    { kind: "profit-and-loss", data: L.profitAndLossOf(postings, chart, "days", range) },
    { kind: "balance-sheet", data: L.balanceSheetOf(postings, chart, types, "weeks", range) },
    { kind: "balance-sheet", data: bs },
  ]) {
    const pdf = X.statementFileOf(s, "pdf", TODAY, "IDEEZA statement");
    assert.equal(new TextDecoder().decode(pdf.body.slice(0, 5)), "%PDF-");
    assert.equal(pdf.mime, "application/pdf");
    const xlsx = X.statementFileOf(s, "xlsx", TODAY, "t", new Date(2026, 11, 18));
    assert.equal(xlsx.body[0], 0x50, "a zip");
    assert.equal(xlsx.body[1], 0x4b);
  }
});

test("STM-7 the pages: the Figma's words and parts, the panel's own look", () => {
  const dir = "components/admin/finance/statements/";
  const parts = src(`${dir}statement-parts.tsx`);
  const tb = src(`${dir}trial-balance-page.tsx`);
  const pl = src(`${dir}profit-and-loss-page.tsx`);
  const bs = src(`${dir}balance-sheet-page.tsx`);
  const gl = src(`${dir}general-ledger-dialog.tsx`);
  for (const [slug, title] of [
    ["trial-balance", "Trial Balance"],
    ["profit-and-loss", "Profit & Loss"],
    ["balance-sheet", "Balance Sheet"],
  ]) {
    const page = `app/(admin)/admin/finance/${slug}/page.tsx`;
    assert.ok(existsSync(new URL(`../../src/${page}`, import.meta.url)), page);
    assert.ok(src(page).includes(`"${title} · IDEEZA Super Admin"`), `${title}'s tab title`);
  }
  // One header row: the period pill with the Finance list, Display with Clear and its "1", Download.
  for (const w of ["<PageHeader", "<PeriodPill", "FINANCE_PERIODS", "FINANCE_RANGE_LABEL", "Select how you want to display columns", '"Clear"', "Transaction date: ", "statementFileOf", "Download04Icon"]) assert.ok(parts.includes(w), w);
  assert.ok(/aria-hidden>1</.test(parts), "the Display chip's count");
  assert.ok(parts.includes('"relative overflow-x-auto') || /relative overflow-x-auto/.test(parts), "the scroll box is relative, so nothing inside scrolls the page");
  assert.ok(parts.includes("sticky left-0"), "the first column stays put");
  // Each page's own words and filters.
  for (const w of ["Accounts Title", "Debit", "Credit", "Total", "Balance Sector", "Hide zero-balance accounts", "<Toggle", "SECTOR_WORD", '"months", "quarters", "weeks", "year"']) assert.ok(tb.includes(w), `Trial Balance: ${w}`);
  for (const w of ["Category", "Amount", "Total", "Transaction Type", "All Transactions", '"payee", "employee", "days", "months", "quarters", "weeks", "year"', "text-text-brand", "bracketWords"]) assert.ok(pl.includes(w), `Profit & Loss: ${w}`);
  for (const w of ["Amount (USD)", "Profit/Loss", "(Cumulative)", "Fold all", "Open all", "aria-expanded", "-rotate-90", "General Ledger", "<TxnFilter", "changeWords"]) assert.ok(bs.includes(w), `Balance Sheet: ${w}`);
  for (const w of ["General Ledger — ", "From the Balance Sheet · ", "adds up to the rows below.", '"Date", "No", "Type", "Memo", "Debit", "Credit", "Running"', "Opening", "Closing balance", "Σ Debit ", "broughtForward &&", "journalHref(", "<ModalFrame", "sheet", "<Pager", "Close"]) assert.ok(gl.includes(w), `General Ledger: ${w}`);
  // Typos fixed, no hand-made look.
  for (const f of [parts, tb, pl, bs, gl, src("lib/admin/statement-export.ts")]) {
    assert.ok(!/XLCX|No any|Summery|Agu 20/.test(f), "the Figma's typos are fixed");
    assert.ok(!/#[0-9a-f]{3,6}\b/i.test(f), "no colours of its own");
    assert.ok(!/rgba?\(|gradient|font-normal|backdrop-blur/.test(f), "no raw colour, gradient, glass or font-normal");
  }
  // Nothing to show keeps the controls: the header is drawn before the empty line.
  for (const f of [tb, pl, bs]) assert.ok(f.indexOf("<StatementHeader") < f.indexOf("<NothingHere"), "the controls stay when there is nothing");
});
