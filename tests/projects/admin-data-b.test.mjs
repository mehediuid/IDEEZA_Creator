// Super Admin › Finance and Investor: the same fact reads the same on every page (the data check of
// 2026-12-23, findings B1–B20). Money on Finance Analytics, the Dashboard and User Analytics is added up from
// the books (lib/admin/books.ts), so what the admin posts, refunds, pays or changes moves every page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const load = (n) => import(`../../.tmp-test/lib/admin/${n}.js`);
const [A, B, D, F, FU, I, IA, IC, ICO, ID, J, L, P, PA, PR, PS, PY, T, TD, W, M] = await Promise.all(
  ["accounts", "books", "dashboard-data", "finance-data", "funding", "income", "income-actions", "investor-contacts", "ico", "investor-documents", "journal", "ledger", "private-sale", "payroll-actions", "payroll", "investors-data", "payers", "tokens", "token-dashboard", "withdrawals", "market-ledger"].map(load),
);
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const ALL = { from: D.LAUNCH, to: TODAY };
const chart = A.chartOf(A.EMPTY_ACCOUNTS);
const types = A.typesOf(A.EMPTY_ACCOUNTS);
const samples = J.journalStoreOf(null, TODAY);
const booksOf = (store = samples, today = TODAY, generated, world, funding) => ({
  postings: L.postingsOf(J.journalOf(store, today, generated, world, funding), chart),
  chart,
  today,
});
const books = booksOf();
const pl = (b, r) => {
  const rows = L.profitAndLossOf(b.postings, chart, "none", r).rows;
  return rows.at(-1).total;
};
const balance = (b, name, day = TODAY) => L.balancesOn(b.postings, chart, day).get(name);
const cents = (d) => Math.round(d * 100);
const posted = (form, day) => J.savedEntry(form, "post", Date.parse(`${day}T10:00:00`), null);

test("B1 every period's net income is Profit & Loss's, and its parts add up", () => {
  for (const span of F.FINANCE_PERIODS.map((p) => p.span)) {
    const { now } = D.comparedOf({ span }, TODAY);
    const f = B.financeOf(books, now);
    assert.equal(cents(f.netIncome), pl(books, now), span);
    const e = B.expensesIn(books, now);
    assert.equal(cents(f.expense), e.parts.reduce((a, [, v]) => a + cents(v), 0), `${span}: the breakdown is the expense`);
    const rev = B.revenueIn(books, now);
    assert.equal(cents(rev.total), Object.values(rev.parts).reduce((a, v) => a + cents(v), 0), `${span}: the sources are the revenue`);
    const bars = B.profitBarsOf(books, { span });
    bars.buckets.forEach((_, i) => assert.equal(cents(bars.profit[i]), cents(bars.revenue[i]) - cents(bars.expense[i])));
  }
  for (const m of ["2026-09", "2026-10", "2026-11"]) assert.ok(pl(books, { from: `${m}-01`, to: PR.monthEndOf(m) }) > 0, `${m} makes a profit`);
});

test("B2 an entry posted by hand and a refund move revenue, cash and Total Revenue together", () => {
  const month = { from: "2026-12-01", to: TODAY };
  const receive = J.emptyForm("receive");
  Object.assign(receive, { deposit: F.CASH, date: "2026-12-20", lines: [{ from: "Acme", account: "Subscription revenue", description: "Yearly plan", method: "Cash", ref: "", amount: "10,000.00" }] });
  const more = booksOf({ v: 1, entries: [...samples.entries, posted(receive, "2026-12-20")] });
  assert.equal(cents(B.revenueIn(more, month).total) - cents(B.revenueIn(books, month).total), 1_000_000);
  assert.equal(cents(B.revenueSinceLaunchIn(more)) - cents(B.revenueSinceLaunchIn(books)), 1_000_000);
  assert.equal(cents(B.ideezaEarningIn(more, month)) - cents(B.ideezaEarningIn(books, month)), 1_000_000);
  assert.equal(cents(B.cashOn(more, TODAY)) - cents(B.cashOn(books, TODAY)), 1_000_000);

  const sale = I.rowsOn("parts", "2026-12-10", TODAY).find((x) => x.status === "success");
  const refund = IA.refundEntryOf(sale, ["Other"], "", TODAY, Date.parse(`${TODAY}T10:00:00`));
  const less = booksOf({ v: 1, entries: [...samples.entries, refund] });
  assert.equal(cents(B.revenueIn(books, month).parts["Premium parts"]) - cents(B.revenueIn(less, month).parts["Premium parts"]), sale.amount, "taken off its own source");
  assert.equal(cents(B.cashOn(less, TODAY)), balance(less, F.CASH), "the Balance Sheet's cash");
});

test("B3 a generated payroll costs its payslips once: owed, then cleared as each is paid", () => {
  const today = "2026-12-23";
  let s = PA.withGenerated(PA.EMPTY_PAYROLL, "2026-12", Date.parse("2026-12-21T10:00:00"));
  const slips = PA.monthSlipsOf(s, "2026-12", today);
  const gross = slips.reduce((a, x) => a + x.gross, 0);
  const made = (store, entries = []) => booksOf({ v: 1, entries }, today, PA.generatedMonthsOf(store), PA.worldOf(store));
  const r = { from: "2026-12-01", to: today };
  const cost = (b) => cents(B.expensesIn(b, r).parts.find(([n]) => n === "Payroll expenses")?.[1] ?? 0);
  assert.equal(cost(made(s)), gross);
  assert.equal(balance(made(s), F.SALARIES_PAYABLE), gross);
  const at = Date.parse("2026-12-22T10:00:00");
  const entry = PA.payEntryOf(slips[0], "2026-12-22", F.CASH, at);
  s = PA.withSlipPaid(s, "2026-12", slips[0].employee, { on: "2026-12-22", account: F.CASH, entry: entry.id, at, slip: slips[0] });
  const paid = made(s, [entry]);
  assert.equal(cost(paid), gross, "paying doesn't cost it again");
  assert.equal(balance(paid, F.SALARIES_PAYABLE), gross - slips[0].gross);
  assert.equal(balance(made(s), F.CASH) - balance(paid, F.CASH), slips[0].gross);
  // One kept from before, booked as a cost, reads the same.
  const old = { ...entry, form: { ...entry.form, lines: [{ ...entry.form.lines[0], category: "Payroll expenses" }] } };
  assert.equal(cost(made(s, [old])), gross);
});

test("B4 Cashflow's net is what the cash balance moved by, in every period", () => {
  for (const span of ["week", "month", "last-month", "quarter", "year", "last-year", "all"]) {
    const { now } = D.comparedOf({ span }, TODAY);
    const from = now.from < D.LAUNCH ? D.LAUNCH : now.from;
    const start = from === D.LAUNCH ? F.OPENING_CASH : B.cashOn(books, PREV(from));
    const flow = B.cashflowBarsOf(books, { span });
    assert.equal(cents(flow.total.in - flow.total.out), cents(B.cashOn(books, now.to) - start), span);
    assert.equal(cents(flow.moneyIn.reduce((a, v) => a + v, 0)), cents(flow.total.in), `${span}: its bars add up`);
  }
  assert.equal(cents(B.cashOn(books, TODAY)), balance(books, F.CASH));
});
function PREV(d) {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() - 1);
  return x.toISOString().slice(0, 10);
}

test("B5 money raised is in the books: Share capital is Total Raised, Token sale proceeds Fund Raising", () => {
  assert.equal(Math.round(balance(books, A.SHARE_CAPITAL) / 100), PS.investorTotalsOf(TODAY).raised.value);
  const now = T.momentOn(TODAY, 23, 59) + 59_999;
  const f = TD.fundRaisingOf(ALL, { ico: ICO.icoStoreOf(null), sales: P.sampleSalesOf(TODAY), now, today: TODAY });
  const tokens = f.ico + f.ieo + f.campaign + f.privateSale;
  assert.ok(Math.abs(balance(books, A.TOKEN_PROCEEDS) / 100 - tokens) <= 5, `${balance(books, A.TOKEN_PROCEEDS) / 100} vs ${tokens}`);
  const bs = L.balanceSheetOf(books.postings, chart, types, "none", ALL);
  assert.deepEqual(bs.sections[0].totals[0].cells, bs.sections[1].totals.at(-1).cells, "still balanced");
  const names = new Set(PY.payersOf(PY.payersStoreOf(null), TODAY).map((p) => p.name));
  for (const n of ["Investors", "Token buyers"]) assert.ok(names.has(n), n);
});

test("B8 an investor added, renamed or deleted on Contact counts on every Investor page and in the books", () => {
  const [gone, renamed] = IC.sampleRecordsOf(TODAY);
  const added = { ...gone, id: "inv-new-1001", name: "New Fund", email: "new@example.com", holders: [{ ...gone.holders[0], round: "series-a", amount: 1_000_000, on: "2026-12-22" }] };
  const store = { v: 1, added: [added], edited: { [renamed.id]: { ...renamed, name: "Renamed Person" } }, deleted: [gone.id] };
  const book = IC.investorBookOf(store, TODAY);
  const was = PS.investorTotalsOf(TODAY);
  const is = PS.investorTotalsOf(TODAY, book);
  const off = gone.holders.reduce((a, h) => a + h.amount, 0);
  assert.equal(is.raised.value, was.raised.value + 1_000_000 - off);
  assert.equal(is.total, was.total);
  assert.equal(is.total, is.active + is.inactive);
  const recent = PS.recentInvestorsOf({ span: "month" }, TODAY, "newest", 6, book).map((r) => r.name);
  assert.ok(recent.includes("New Fund") && recent.includes("Renamed Person") && !recent.includes(gone.name) && !recent.includes(renamed.name));
  const breakdown = PS.investmentBreakdownOf({ span: "all" }, TODAY, book);
  assert.equal(breakdown.value, is.raised.value);
  const funding = FU.fundingOf(TODAY, { investors: book, ico: ICO.icoStoreOf(null), sales: [], campaigns: [], now: T.momentOn(TODAY, 23, 59) });
  assert.equal(Math.round(balance(booksOf(samples, TODAY, undefined, undefined, funding), A.SHARE_CAPITAL) / 100), is.raised.value);
  const sends = ID.investorSendsOf({ v: 1, sent: [] }, TODAY, IC.contactsOf(store, TODAY));
  assert.ok(!sends.some((x) => x.name === renamed.name), "documents show the new name");
  // The form's ownership before saving is the list's after.
  const c = IC.contactsOf(store, TODAY).find((x) => x.id === added.id);
  const form = IC.formOf(c);
  assert.equal(IC.holderFigures(form.holders[0], TODAY, IC.draftBookOf(store, added.id, form, TODAY)).ownership, c.ownership);
});

test("B11 no creator withdraws more than they sold, and the day's counts stay Finance Analytics'", () => {
  const earned = new Map();
  for (const x of I.rowsIn("marketplace", ALL, TODAY)) if (x.earning > 0) earned.set(x.seller, (earned.get(x.seller) ?? 0) + x.amount - x.fee);
  const took = new Map();
  for (const w of W.withdrawalsIn(ALL, TODAY)) if (w.status !== "cancelled") took.set(w.person, (took.get(w.person) ?? 0) + w.cents);
  for (const [p, c] of took) assert.ok(c <= (earned.get(p) ?? 0), `${p}: ${c} of ${earned.get(p)}`);
});

test("B13 a payslip can't be paid on a day in a closed month", () => {
  assert.ok(PA.payProblemOf("2026-12-31", F.CASH, "2026-12", "2027-01-15")?.date);
  assert.equal(PA.payProblemOf("2027-01-04", F.CASH, "2026-12", "2027-01-15"), null);
});

test("B14 on the 1st the entries waiting are in the open month", () => {
  for (const today of ["2026-12-01", "2026-12-02", TODAY])
    for (const e of J.sampleEntries(today)) if (e.state !== "posted") assert.equal(J.closedWords(e.form.date, today), null, `${today} ${e.id}`);
});

test("B16 Quick Start's Generate payroll opens the dialog", () => {
  assert.ok(!src("components/admin/finance/analytics-page.tsx").includes("Comes next"));
  assert.ok(src("components/admin/finance/payroll/payslips-page.tsx").includes('search.get("generate") === "1"'));
});

test("B17 a period with nothing before it shows no change on Investor Analytics", () => {
  assert.equal(PS.investmentBreakdownOf({ span: "all" }, TODAY).change, null);
  assert.equal(PS.referralCardOf({ span: "all" }, TODAY).change, null);
  assert.equal(typeof PS.investmentBreakdownOf({ span: "month" }, TODAY).change, "number");
});

test("B18 a refund is taken off the Report and Premium Parts as it is off the books", () => {
  const sale = I.rowsOn("parts", "2026-12-10", TODAY).find((x) => x.status === "success");
  const at = Date.parse(`${TODAY}T10:00:00`);
  const store = { ...IA.EMPTY_INCOME, refunds: { [sale.id]: { reasons: ["Other"], other: "", at, entry: "x" } } };
  const month = { from: "2026-12-01", to: TODAY };
  const b = booksOf({ v: 1, entries: [...samples.entries, IA.refundEntryOf(sale, ["Other"], "", TODAY, at)] });
  assert.equal(IA.earningIn("parts", month, TODAY, store), cents(B.revenueIn(b, month).parts["Premium parts"]));
  for (const f of ["report-page", "parts-page"]) assert.ok(src(`components/admin/finance/income/${f}.tsx`).includes("earningIn("), f);
});

test("B19 the equipment is used up a month at a time", () => {
  assert.equal(balance(books, "Depreciation"), 23 * 58_333);
  assert.equal(balance(books, "Accumulated Depreciation on PPE"), -23 * 58_333);
  let life = 0;
  for (let y = 2025; y <= 2028; y++) for (let m = 1; m <= 12; m++) {
    const d = PR.monthEndOf(`${y}-${String(m).padStart(2, "0")}`);
    for (const e of F.bookedOn(d, "2028-12-31")) for (const l of e.lines) if (l.account === "Depreciation") life += l.debit;
  }
  assert.equal(life, F.EQUIPMENT * 100, "36 months use up all of it");
});

test("B20 GMV is the marketplace's rows added up", () => {
  const rows = I.rowsIn("marketplace", ALL, TODAY).filter((x) => x.earning > 0).reduce((a, x) => a + x.amount, 0);
  assert.equal(F.platformOf(ALL, TODAY).gmv, Math.round(rows / 100));
  assert.equal(F.platformOf(ALL, TODAY).gmv, Math.round(M.salesDollarsIn(ALL, TODAY)));
});
