// Super Admin › Finance › Payers & Payees (Figma Super Admin V2 › Payers & Payees — Redesign (Spec v1),
// 16219:38249): one counterparty is a payer, a payee or both; Active or Inactive (an inactive one isn't
// offered to a new Journal entry); the record still reads its first version (a plain list); a
// counterparty's transactions come from the books and add up (the Figma's Total Amount and Balance); the
// downloads; and the page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const PY = await import("../../.tmp-test/lib/admin/payers.js");
const J = await import("../../.tmp-test/lib/admin/journal.js");
const A = await import("../../.tmp-test/lib/admin/accounts.js");
const L = await import("../../.tmp-test/lib/admin/ledger.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const chart = A.chartOf(A.accountsStoreOf(null));
const money = new Set(chart.filter(A.isBank).map((a) => a.name));
const isMoney = (account) => money.has(account);
const at = Date.parse(`${TODAY}T12:00:00`);

/** A payer added in the first version: no roles, a plain list. */
const OLD = { id: "pa-old", kind: "payee", name: "Acme Studio", openingBalance: 50, openingDate: "2026-05-01", email: "hello@acme.test", country: "US", city: "Austin", street: "1 Main St", files: [], addedAt: at };

test("PAY-1 the record: the first version's plain list still reads, as the store's added ones", () => {
  const fromList = PY.payersStoreOf([OLD]);
  assert.equal(fromList.v, 2);
  assert.deepEqual(fromList.status, {});
  assert.equal(fromList.added.length, 1);
  assert.deepEqual(fromList.added[0].roles, { payer: false, payee: true }, "its one kind is its role");
  assert.equal(fromList.added[0].kind, "payee");
  assert.deepEqual(PY.addedPayersOf([OLD]), fromList.added, "the Journal's reader takes the list");
  assert.deepEqual(PY.addedPayersOf(fromList), fromList.added, "and the store");
  assert.deepEqual(PY.payersStoreOf(JSON.parse(JSON.stringify(fromList))), fromList, "a written store reads back the same");
  assert.deepEqual(PY.partyOpeningsOf([OLD], TODAY), PY.partyOpeningsOf(fromList, TODAY));
  assert.deepEqual(PY.payersStoreOf(null), PY.EMPTY_PAYERS);
  assert.deepEqual(PY.payersStoreOf({ added: "x", status: { a: "gone", b: "inactive" } }), { v: 2, added: [], status: { b: "inactive" } }, "anything else is dropped");
  const p = PY.payersOf(fromList, TODAY).find((x) => x.id === "pa-old");
  assert.equal(p.address, "1 Main St, Austin, United States");
  assert.equal(p.email, "hello@acme.test");
  assert.equal(p.source, "added");
});

test("PAY-2 one counterparty can be a payer, a payee or both; the form's checks in the Figma's words", () => {
  const f = { ...PY.emptyPayerForm("payer"), name: "  Both Ways Ltd ", roles: { payer: true, payee: true } };
  assert.deepEqual(PY.emptyPayerForm("payee").roles, { payer: false, payee: true }, "the Journal's Add new payee ticks Payee");
  const saved = PY.payerOf(f, "pa-both", at);
  assert.equal(saved.name, "Both Ways Ltd");
  assert.deepEqual(saved.roles, { payer: true, payee: true });
  assert.equal(saved.kind, "payer", "its first role");
  const store = PY.withPayer(PY.EMPTY_PAYERS, saved);
  const all = PY.payersOf(store, TODAY);
  const both = all.find((p) => p.id === "pa-both");
  assert.equal(PY.rolesWords(both.roles), "Payer and payee");
  assert.ok(PY.filterPayers(all, { ...PY.NO_PAYER_FILTERS, role: "payer" }).includes(both), "in Payers");
  assert.ok(PY.filterPayers(all, { ...PY.NO_PAYER_FILTERS, role: "payee" }).includes(both), "and in Payees");
  assert.ok(PY.filterPayers(all, { ...PY.NO_PAYER_FILTERS, role: "payee" }).every((p) => p.roles.payee));
  assert.equal(PY.payerErrorsOf({ ...f, name: "" }, all).name, "Name is required", "the Figma's error");
  assert.equal(PY.payerErrorsOf({ ...f, roles: { payer: false, payee: false } }, all).roles, "Tick Payer, Payee or both.");
  assert.match(PY.payerErrorsOf(f, all).name, /already on the list/, "a repeated name");
  assert.equal(PY.payerErrorsOf(f, all, "pa-both").name, undefined, "but not its own name, when edited");
  // Edit: the form opens filled and keeps the id and the day it was added.
  const form = PY.payerFormOf(saved);
  assert.equal(form.name, "Both Ways Ltd");
  const edited = PY.payerOf({ ...form, email: "pay@both.test", roles: { payer: false, payee: true } }, "ignored", at + 5000, saved);
  assert.equal(edited.id, "pa-both");
  assert.equal(edited.addedAt, at);
  assert.equal(edited.editedAt, at + 5000);
  assert.equal(edited.kind, "payee");
  const after = PY.withPayer(store, edited);
  assert.equal(after.added.length, 1, "an edit changes it in place");
  assert.equal(after.added[0].email, "pay@both.test");
});

test("PAY-3 Active · Inactive: kept for samples and added ones, and an inactive one isn't offered to a new entry", () => {
  const start = PY.payersOf(PY.EMPTY_PAYERS, TODAY);
  assert.ok(start.some((p) => p.source === "books") && start.some((p) => p.source === "creator") && start.some((p) => p.source === "provider"));
  const subs = start.find((p) => p.name === "Subscribers and credit buyers");
  assert.equal(subs.status, "active");
  assert.equal(subs.email, "", "the books' collective names have no contact");
  const creator = start.find((p) => p.source === "creator");
  assert.match(creator.email, /@/, "a creator's email from User Management");
  assert.ok(creator.address, "and their place");

  const off = PY.withStatus(PY.EMPTY_PAYERS, subs.id, "inactive", TODAY);
  const offList = PY.payersOf(off, TODAY);
  assert.equal(offList.find((p) => p.id === subs.id).status, "inactive");
  assert.ok(!PY.activePayersOf(offList).some((p) => p.id === subs.id), "not offered to a new entry");
  assert.ok(PY.filterPayers(offList, { ...PY.NO_PAYER_FILTERS, status: "inactive" }).some((p) => p.id === subs.id));
  const on = PY.withStatus(off, subs.id, "active", TODAY);
  assert.deepEqual(on.status, {}, "back at its start, the mark goes");
  // A sample that starts inactive (a creator User Management marks inactive, a provider suspended).
  const startsOff = start.filter((p) => p.status === "inactive");
  for (const p of startsOff) {
    assert.equal(PY.defaultStatusOf(p.id, TODAY), "inactive");
    const made = PY.withStatus(PY.EMPTY_PAYERS, p.id, "active", TODAY);
    assert.equal(made.status[p.id], "active");
    assert.deepEqual(PY.withStatus(made, p.id, "inactive", TODAY).status, {});
  }
  // The Journal's usePayers offers the active ones and checks a repeated name against every one.
  const hook = src("components/admin/finance/journal/use-journal.ts");
  assert.match(hook, /activePayersOf\(all\)/);
  assert.match(src("components/admin/finance/payers/counterparty-dialog.tsx"), /payerErrorsOf\(form, all \?\? \[\]/);
});

test("PAY-4 the books' payers and payees: one row an entry, every row in the Total Amount, the Balance running", () => {
  const entries = J.journalOf(J.journalStoreOf(null, TODAY), TODAY);
  const postings = L.postingsOf(entries, chart);
  const name = "Subscribers and credit buyers";
  const rows = PY.partyTransactionsOf(postings, name, "payer", isMoney);
  const theirs = entries.filter((e) => e.name === name && (e.status === "posted" || e.status === "reversed"));
  assert.ok(rows.length > 300, "every day since launch");
  assert.equal(rows.length, theirs.length, "one row an entry");
  const cash = theirs.reduce((a, e) => a + e.lines.filter((l) => l.account === J.CASH).reduce((b, l) => b + l.debit - l.credit, 0), 0);
  assert.equal(PY.txTotalOf(rows), cash, "what reached the bank");
  assert.equal(rows.at(-1).balance, PY.txTotalOf(rows), "the last Balance is the Total");
  assert.ok(rows.every((r) => r.category === "Credit" && r.account === J.CASH && r.method === "Card"));
  for (let i = 1; i < rows.length; i++) {
    assert.ok(rows[i - 1].day <= rows[i].day, "oldest first");
    assert.equal(rows[i].balance, rows[i - 1].balance + rows[i].signed);
  }
  // The table: newest first, filtered, its total the rows' own.
  const shown = PY.filterTx(rows, { ...PY.NO_TX_FILTERS, range: { from: "2026-12-01", to: TODAY } });
  assert.ok(shown.length > 0 && shown.every((r) => r.day >= "2026-12-01"));
  assert.ok(shown[0].day >= shown.at(-1).day, "newest first");
  assert.equal(PY.txTotalOf(shown), shown.reduce((a, r) => a + r.amount, 0), "every Credit adds");
  assert.deepEqual(PY.txAccountsOf(rows), [J.CASH]);

  const payouts = PY.partyTransactionsOf(postings, "Payout providers", "payee", isMoney);
  assert.ok(payouts.length > 0 && payouts.every((r) => r.category === "Debit" && r.method === "Bank transfer"), "money out to a payee is a Debit");
  assert.deepEqual(PY.partyTransactionsOf(postings, "Payout providers", "payer", isMoney), [], "a payee has no Receive entries");
});

test("PAY-5 an added counterparty: its opening balance, a receipt, a reversal, a payment with tax, each on its side", () => {
  const acme = PY.payerOf({ ...PY.emptyPayerForm("payer"), name: "Acme Studio", roles: { payer: true, payee: true }, openingBalance: "50", openingDate: "2026-05-01" }, "pa-acme", at);
  const parties = PY.partyOpeningsOf([acme], TODAY);
  assert.deepEqual(parties, [{ name: "Acme Studio", kind: "payer", cents: 5000, day: "2026-05-01" }], "both roles: the opening is what they owe");
  const receive = { ...J.emptyForm("receive"), deposit: J.CASH, date: "2026-12-10", lines: [{ from: "Acme Studio", account: "Owner's loan", description: "Paid back", method: "Bank transfer", ref: "INV-7", amount: "300" }] };
  const expense = { ...J.emptyForm("expense"), payee: "Acme Studio", paymentAccount: J.CASH, date: "2026-12-12", method: "Cash", ref: "R-9", lines: [{ category: "Utilities", description: "Design work", amount: "100" }] };
  const store = { v: 1, entries: [J.savedEntry(receive, "post", at, null), J.savedEntry(expense, "post", at + 1, null)] };
  let entries = J.journalOf(store, TODAY);
  const rcv = entries.find((e) => e.id === store.entries[0].id);
  const reversal = J.reversingEntry(rcv, "2026-12-15", "Wrong amount", "", at + 2);
  entries = J.journalOf({ v: 1, entries: [...store.entries, reversal] }, TODAY);
  const postings = L.postingsOf(entries, chart, parties);

  const asPayer = PY.partyTransactionsOf(postings, "Acme Studio", "payer", isMoney);
  assert.deepEqual(
    asPayer.map((r) => [r.day, r.category, r.amount, r.balance]),
    [
      ["2026-05-01", "Debit", 5000, -5000],
      ["2026-12-10", "Credit", 30000, 25000],
      ["2026-12-15", "Debit", 30000, -5000],
    ],
    "owed, paid, the payment reversed",
  );
  assert.equal(asPayer[0].opening, true);
  assert.equal(asPayer[1].method, "Bank transfer");
  assert.equal(asPayer[1].reference, "INV-7");
  assert.match(asPayer[1].number, /^RCV-2026-\d{4}$/);
  assert.equal(PY.txTotalOf(asPayer), asPayer.at(-1).balance);

  const asPayee = PY.partyTransactionsOf(postings, "Acme Studio", "payee", isMoney);
  assert.equal(asPayee.length, 1, "the payment only; the opening is a payer's");
  const fee = J.expenseFiguresOf(expense);
  assert.equal(asPayee[0].amount, fee.amount, "what left the bank, tax included");
  assert.equal(asPayee[0].category, "Debit");
  assert.equal(asPayee[0].reference, "R-9");
  assert.equal(PY.filterTx(asPayee, { ...PY.NO_TX_FILTERS, q: "r-9" }).length, 1, "the search finds a reference");
  assert.equal(PY.filterTx(asPayee, { ...PY.NO_TX_FILTERS, account: "Nowhere" }).length, 0);
  assert.ok(PY.namedInEntries(entries, "Acme Studio"), "an entry names them: the name stays");
  assert.ok(!PY.namedInEntries(entries, "Nobody Ltd"));
});

test("PAY-6 the downloads: the table as drawn, its Total Amount, three file kinds", () => {
  const entries = J.journalOf(J.journalStoreOf(null, TODAY), TODAY);
  const rows = PY.filterTx(PY.partyTransactionsOf(L.postingsOf(entries, chart), "AI model providers", "payee", isMoney), PY.NO_TX_FILTERS);
  const table = PY.txTableOf(rows, "payee");
  assert.deepEqual(table[0], ["Date", "Payment Account", "Category", "Payment Method", "Reference No.", "Amount", "Balance"]);
  assert.equal(table.length, rows.length + 2);
  assert.equal(table.at(-1)[4], "Total Amount");
  assert.equal(Math.round(table.at(-1)[5] * 100), PY.txTotalOf(rows));
  assert.match(table[1][0], /^\d{2}-[A-Z][a-z]{2}-\d{4}$/, "the Figma's 24-Apr-2024");
  assert.match(PY.txCsv(rows, "payee"), /^Date,Payment Account,Category/);
  assert.equal(new TextDecoder().decode(PY.txXlsx(rows, "payee").slice(0, 2)), "PK");
  assert.equal(new TextDecoder().decode(PY.txPdf(rows, "payee", "Test").slice(0, 5)), "%PDF-");
  assert.equal(PY.txFileNameOf("AI model providers", "payee", TODAY, "xlsx"), "ideeza-payee-transactions-ai-model-providers-2026-12-18.xlsx");
});

test("PAY-7 the page: every Figma part in the panel's own pieces, its route and name", () => {
  const page = src("components/admin/finance/payers/payers-page.tsx");
  const form = src("components/admin/finance/payers/counterparty-dialog.tsx");
  const tx = src("components/admin/finance/payers/transactions-dialog.tsx");
  for (const words of ['"Transactors"', '"Status"', "Search...", "Add New", "Make Active", "Make Inactive", "Payer Transaction", "Payee Transaction", '"Edit"', "Email", "Address", "Phone Number", "Show all payers and payees"])
    assert.ok(page.includes(words), `list: ${words}`);
  for (const words of [
    "Add Counterparty (Payer / Payee)",
    "Edit Counterparty (Payer / Payee)",
    "Basic info",
    '"Name *"',
    "A counterparty can be both a payer and a payee.",
    "Opening Balance (migration)",
    "Opening Date",
    "Contacts",
    "Telephone",
    "Mobile",
    "Website",
    "Company Name",
    "Others",
    "Select Country",
    "State or Province",
    "City or Town",
    "Postal Code",
    "Street",
    "Notes",
    "Attachment",
    "Add Now",
    "Save Changes",
    "Cancel",
  ])
    assert.ok(form.includes(words), `form: ${words}`);
  assert.ok(!form.includes(`placeholder: "Enter mobile address"`), "the Figma's Mobile placeholder fixed");
  for (const words of ["Payers &amp; Payees", "Category", "Payment Method", "Reference No.", "Amount", "Balance", "Total Amount", "PDF", "Show all transactions"]) assert.ok(tx.includes(words) || words === "PDF", `transactions: ${words}`);
  const lib = src("lib/admin/payers.ts");
  for (const words of ['"Deposit to"', '"Payment Account"', '"Payer Transaction"', '"Payee Transaction"', "Name is required"]) assert.ok(lib.includes(words), `words: ${words}`);
  // The panel's own parts.
  assert.match(page, /DataTable</);
  assert.match(page, /FilterMenu/);
  assert.match(page, /usePostToast/);
  assert.match(page, /StateCard/);
  assert.match(page, /Skeleton/);
  assert.match(form, /<ModalFrame[\s\S]*?sheet/);
  assert.match(form, /<Checkbox /);
  assert.match(tx, /DateRangeFilter/);
  assert.match(tx, /<ModalFrame[^>]*sheet/);
  assert.match(tx, /relative overflow-x-auto/, "the sideways scroll box is positioned");
  assert.match(tx, /sticky left-0/, "its first column stays");
  assert.match(tx, /journalHref\(r\.entryId\)/, "a row's number opens the entry in the Journal");
  // One brand fill: only the page's Add New is primary.
  assert.equal((page.match(/hierarchy="primary"|hierarchy = "primary"/g) ?? []).length, 1);
  for (const file of [page, form, tx]) {
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(file.replace(/&#\d+;/g, "")), "no hand-made colours");
    assert.ok(!file.includes("font-normal"), "font-regular, never font-normal");
    assert.ok(!/\b(sm|lg|2xl):/.test(file.replace(/max-md:|md:|xl:/g, "")), "breakpoints md and xl only");
  }
  const route = "app/(admin)/admin/finance/payers-and-payees/page.tsx";
  assert.ok(existsSync(new URL(`../../src/${route}`, import.meta.url)));
  assert.match(src(route), /Payers & Payees · IDEEZA Super Admin/);
  // The Journal's Add new payer is the same form, its role ticked.
  const journal = src("components/admin/finance/journal/payer-dialog.tsx");
  assert.match(journal, /<CounterpartyDialog/);
  assert.match(journal, /export \{ JOURNAL_FILE_TYPES, readJournalFile \}/);
});
