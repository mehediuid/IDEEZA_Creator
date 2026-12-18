// Super Admin › Finance › Journal (Figma Super Admin V2 › Journal — Redesign, 15980:183630, and its
// three entry forms 16007:257406/7/8): one number sequence per type and year with no gaps, every entry
// balanced, the samples (a reversed pair, an Admin's entry waiting, a draft), the forms' checks in the
// Figma's words, reversal, the material-entry rule, Display By, the download files, and the page drawn
// from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const J = await import("../../.tmp-test/lib/admin/journal.js");
const X = await import("../../.tmp-test/lib/admin/journal-export.js");
const A = await import("../../.tmp-test/lib/admin/accounts.js");
const PY = await import("../../.tmp-test/lib/admin/payers.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const store = J.journalStoreOf(null, TODAY);
const all = J.journalOf(store, TODAY);

test("JRN-1 one gapless number sequence per type and year, and every posted entry balanced", () => {
  assert.ok(all.length > 2000, "every day since launch is booked");
  const seen = new Set();
  const byKey = new Map();
  for (const e of all) {
    if (!e.number) {
      assert.ok(e.status === "draft" || e.status === "pending", "only a draft or a waiting entry has no number yet");
      continue;
    }
    assert.ok(!seen.has(e.number), `${e.number} is used once`);
    seen.add(e.number);
    const m = /^(JRN|RCV|EXP|BILL)-(\d{4})-(\d{4})$/.exec(e.number);
    assert.ok(m, e.number);
    assert.equal(m[1], J.PREFIX[e.type]);
    const k = `${m[1]}-${m[2]}`;
    byKey.set(k, [...(byKey.get(k) ?? []), Number(m[3])]);
  }
  for (const [k, ns] of byKey) {
    ns.sort((a, b) => a - b);
    ns.forEach((n, i) => assert.equal(n, i + 1, `${k}: no gap at ${i + 1}`));
  }
  for (const e of all.filter((e) => e.status === "posted" || e.status === "reversed")) {
    const t = J.entryTotalOf(e);
    assert.equal(t.debit, t.credit, `${e.number}: debits and credits agree`);
    assert.ok(t.debit > 0);
    for (const l of e.lines) assert.ok((l.debit > 0) !== (l.credit > 0), `${e.number}: a line is a debit or a credit`);
  }
  for (let i = 1; i < all.length; i += 1) assert.ok(all[i - 1].day >= all[i].day, "newest first");
  // The same on every visit.
  assert.deepEqual(
    J.journalOf(J.journalStoreOf(null, TODAY), TODAY)
      .slice(0, 20)
      .map((e) => e.number),
    all.slice(0, 20).map((e) => e.number),
  );
});

test("JRN-2 the samples: a depreciation entry, a reversed pair, an Admin's entry waiting, a draft", () => {
  const by = new Map(all.map((e) => [e.id, e]));
  const dep = by.get("s-depreciation");
  assert.equal(dep.status, "posted");
  assert.equal(dep.number, "JRN-2026-0001", "the first hand-written journal entry of the year");
  assert.equal(dep.day, "2026-11-30", "on the last day of the closed month");

  const twice = by.get("s-internet-2");
  const reversal = by.get("s-internet-reversal");
  assert.equal(twice.status, "reversed");
  assert.equal(twice.reversedBy.id, reversal.id);
  assert.equal(twice.reversedBy.number, reversal.number);
  assert.equal(twice.reversedBy.reason, "Duplicate charge");
  assert.deepEqual(reversal.reverses, { id: twice.id, number: twice.number });
  assert.deepEqual(
    reversal.lines.map((l) => [l.account, l.debit, l.credit]),
    twice.lines.map((l) => [l.account, l.credit, l.debit]),
    "the reversal swaps debits and credits",
  );
  assert.ok(J.reverseHeldOf(twice) && J.reverseHeldOf(reversal), "neither is reversed again");

  const waiting = by.get("s-licences");
  assert.equal(waiting.status, "pending");
  assert.equal(waiting.number, null);
  assert.equal(waiting.maker, "admin");
  assert.ok(J.entryTotalOf(waiting).debit >= J.MATERIAL_CENTS, "a material entry");
  assert.equal(J.approvalOf(waiting).canApprove, true, "the Super Admin approves an Admin's entry");

  const draft = by.get("s-laptop");
  assert.equal(draft.status, "draft");
  assert.deepEqual(
    J.menuOf(draft).map((m) => m.action),
    ["details", "edit", "duplicate", "delete"],
    "the Figma's draft menu",
  );
  assert.deepEqual(
    J.menuOf(dep).map((m) => m.action),
    ["details", "duplicate", "reverse"],
    "the Figma's posted menu",
  );
  assert.equal(J.lockDayOf(TODAY), "2026-11-30", "last month is closed");
  // Analytics' Recent Journal Entry: posted entries only.
  assert.ok(J.recentPostedOf(all, 6).every((e) => e.status === "posted" || e.status === "reversed"));
});

test("JRN-3 the forms' checks, in the Figma's order and words", () => {
  const ctx = { today: TODAY, numbersInUse: J.numbersInUseOf(all) };
  const line = (account, debit, credit, counterparty = null) => ({ account, debit, credit, description: "", counterparty });
  const journal = (lines, extra = {}) => ({ kind: "journal", date: TODAY, number: "", lines, memo: "", files: [], ...extra });

  assert.equal(J.checkForm(J.emptyForm("journal"), "post", ctx).banner, "Fill out at least two detail lines to continue.");
  assert.equal(J.checkForm(journal([line("Office/General administrative expenses", "100", "")]), "post", ctx).banner, "Fill out at least two detail lines to continue.");
  assert.equal(J.checkForm(journal([line("Office/General administrative expenses", "100", ""), line(J.CASH, "", "90")]), "post", ctx).banner, "Please balance debits and credits.");
  assert.equal(J.checkForm(journal([line(null, "100", ""), line(J.CASH, "", "100")]), "post", ctx).banner, "Select an account for this transaction.");
  const ap = J.checkForm(journal([line("Office/General administrative expenses", "100", ""), line(A.ACCOUNTS_PAYABLE, "", "100")]), "post", ctx);
  assert.match(ap.banner, /Accounts Payable, you must choose a vendor/);
  assert.ok(ap.fields["line:1:counterparty"]);
  const closed = J.checkForm(journal([line("Office/General administrative expenses", "100", ""), line(J.CASH, "", "100")], { date: "2026-11-15" }), "post", ctx);
  assert.match(closed.banner, /closed period/i);
  assert.ok(closed.fields.date);
  const dup = J.checkForm(journal([line("Office/General administrative expenses", "100", ""), line(J.CASH, "", "100")], { number: "jrn-2026-0001" }), "post", ctx);
  assert.match(dup.banner, /JRN-2026-0001|jrn-2026-0001/i);
  assert.ok(dup.fields.number);
  const good = journal([line("Office/General administrative expenses", "1,250.50", ""), line(J.CASH, "", "$1,250.50")]);
  assert.equal(J.checkForm(good, "post", ctx).banner, null);
  assert.deepEqual(J.balanceWordsOf(good), { balanced: true, words: "Debit = Credit · Balanced" });
  // A draft keeps what is half written.
  assert.equal(J.checkForm(journal([line(null, "100", ""), line(null, "", "")]), "draft", ctx).banner, null);

  // $1,000 or more written by the Super Admin waits for a second person; an Admin's goes to approval anyway.
  assert.match(J.postHeldOf(good, "super-admin"), /approver other than you/);
  assert.equal(J.postHeldOf(journal([line("Office/General administrative expenses", "999.99", ""), line(J.CASH, "", "999.99")])), null);

  const receive = J.emptyForm("receive");
  assert.equal(J.checkForm({ ...receive, deposit: J.CASH, lines: [{ from: "Founder", account: "Owner's loan", description: "", method: null, ref: "", amount: "300" }, ...receive.lines.slice(1)] }, "post", ctx).banner, "Select a payment method for this transaction.");
  assert.equal(J.checkForm({ ...receive, lines: [{ from: "Founder", account: "Owner's loan", description: "", method: "Cash", ref: "", amount: "300" }] }, "post", ctx).banner, "Select an account for this transaction.");
  const expense = J.emptyForm("expense");
  assert.match(J.checkForm(expense, "post", ctx).banner, /Select a payment account for this transaction, and fill out at least one detail line/);

  // Receive: the deposit is debited for the money less any cash back; Expense: tax added on top.
  const rc = { ...receive, deposit: J.CASH, date: TODAY, cashback: "20", lines: [{ from: "Founder", account: "Owner's loan", description: "", method: "Cash", ref: "", amount: "300" }] };
  const rl = J.linesOfForm(rc).lines;
  assert.equal(rl.find((l) => l.account === J.CASH).debit, 28000);
  assert.equal(rl.find((l) => l.account === A.CASHBACK_ACCOUNT).debit, 2000);
  assert.equal(rl.find((l) => l.account === "Owner's loan").credit, 30000);
  const ex = { ...expense, paymentAccount: J.CASH, date: TODAY, tax: "vat15", lines: [{ category: "Utilities", description: "", amount: "200" }] };
  const el = J.linesOfForm(ex).lines;
  assert.equal(el.find((l) => l.account === J.CASH).credit, 23000);
  assert.equal(el.find((l) => l.account === A.VAT_ACCOUNT).debit, 3000);
  for (const lines of [rl, el]) assert.equal(J.entryTotalOf({ lines }).debit, J.entryTotalOf({ lines }).credit);
});

test("JRN-4 post, reverse, reject: the record changes as the Figma's states say", () => {
  const ctx = { today: TODAY, numbersInUse: J.numbersInUseOf(all) };
  const line = (account, debit, credit) => ({ account, debit, credit, description: "Test", counterparty: null });
  const form = { kind: "journal", date: TODAY, number: "", lines: [line("Utilities", "50", ""), line(J.CASH, "", "50")], memo: "", files: [] };
  assert.equal(J.checkForm(form, "post", ctx).banner, null);
  const at = Date.parse(`${TODAY}T12:00:00`);
  const posted = J.savedEntry(form, "post", at, null);
  const next = { v: 1, entries: [...store.entries, posted] };
  const after = J.journalOf(next, TODAY);
  const mine = after.find((e) => e.id === posted.id);
  assert.equal(mine.status, "posted");
  const lastJrn = Math.max(...all.filter((e) => e.number?.startsWith("JRN-2026-")).map((e) => Number(e.number.slice(-4))));
  assert.equal(mine.number, `JRN-2026-${String(lastJrn + 1).padStart(4, "0")}`, "the next number in the year's sequence");

  const rev = J.reversingEntry(mine, TODAY, "Wrong amount", "", at + 1000);
  const after2 = J.journalOf({ v: 1, entries: [...next.entries, rev] }, TODAY);
  const original = after2.find((e) => e.id === posted.id);
  const reversing = after2.find((e) => e.id === rev.id);
  assert.equal(original.status, "reversed");
  assert.equal(original.number, mine.number, "a reversed entry keeps its number");
  assert.equal(reversing.number, `JRN-2026-${String(lastJrn + 2).padStart(4, "0")}`);
  assert.equal(reversing.memo, "Reversal: Wrong amount.");
  assert.deepEqual(J.reversalProblemOf("2026-11-20", "Duplicate charge", "", TODAY).day !== null, true, "a closed period is refused");
  assert.ok(J.reversalProblemOf(TODAY, "Other", "", TODAY).reason, "Other asks for a few words");
  assert.deepEqual(J.reversalProblemOf(TODAY, "Duplicate charge", "", TODAY), { day: null, reason: null });

  const waiting = store.entries.find((s) => s.id === "s-licences");
  const back = J.rejected(waiting, "Split it by month.", at);
  assert.equal(back.state, "draft");
  assert.equal(back.rejected.reason, "Split it by month.");
  assert.equal(J.approved(waiting, at).state, "posted");
  // Duplicate: a blank-dated journal form with the lines (an automatic entry too).
  const dupe = J.duplicateFormOf(all.find((e) => e.source === "automatic"), TODAY);
  assert.ok(dupe.lines.length >= 2);
});

test("JRN-5 Display By and the filters", () => {
  const range = { from: "2026-01-01", to: TODAY };
  const year = J.filterEntries(all, { q: "", type: "all", status: "all", range });
  assert.ok(year.every((e) => e.day >= range.from && e.day <= TODAY));
  const bills = J.filterEntries(all, { q: "", type: "Bill", status: "all", range });
  assert.ok(bills.length > 0 && bills.every((e) => e.type === "Bill"));
  assert.ok(J.filterEntries(all, { q: "internet provider", type: "all", status: "all", range }).every((e) => /internet provider/i.test([e.name, ...e.lines.map((l) => l.counterparty)].join(" "))));
  const months = J.groupsOf(year, "months");
  assert.equal(months[0].label, "December 2026");
  assert.equal(
    months.reduce((n, g) => n + g.entries.length, 0),
    year.length,
    "every entry in one group",
  );
  assert.equal(J.groupsOf(year, "quarters")[0].label, "Q4 2026");
  const people = J.groupsOf(year, "employee").map((g) => g.label);
  assert.ok(people.includes("Recorded automatically") && people.includes("Super Admin"));
  assert.deepEqual(Object.values(J.DISPLAY_WORD), ["Payer/Payee", "Employee", "Days", "Weeks", "Months", "Quarters", "Year"]);
});

test("JRN-6 the download: CSV, an XLSX workbook and a PDF of the entries shown", () => {
  const some = all.slice(0, 5);
  const csv = X.journalCsv(some);
  const rows = csv.trim().split("\r\n");
  assert.equal(rows[0], X.EXPORT_HEADS.join(","));
  assert.equal(rows.length - 1, some.reduce((n, e) => n + e.lines.length, 0), "one row a line");
  const xlsx = X.journalXlsx(some, new Date(Date.UTC(2026, 11, 18)));
  assert.equal(String.fromCharCode(xlsx[0], xlsx[1]), "PK", "a zip");
  const text = new TextDecoder().decode(xlsx);
  for (const part of ["[Content_Types].xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"]) assert.ok(text.includes(part), part);
  const pdf = new TextDecoder().decode(X.journalPdf(all.slice(0, 60), "IDEEZA Journal"));
  assert.ok(pdf.startsWith("%PDF-1.4"));
  assert.ok(pdf.trimEnd().endsWith("%%EOF"));
  const start = Number(/startxref\n(\d+)/.exec(pdf)[1]);
  assert.equal(pdf.slice(start, start + 4), "xref", "the cross-reference table is where it says");
  assert.ok((pdf.match(/\/Type\/Page\//g) ?? []).length >= 2, "60 entries take more than one page");
  assert.equal(X.exportNameOf(TODAY, "csv"), "ideeza-journal-2026-12-18.csv");
});

test("JRN-7 accounts and payers: the chart, the generic names, the forms' checks", () => {
  assert.ok(A.ACCOUNTS.some((a) => a.name === J.CASH && A.isBank(a)));
  for (const name of [A.ACCOUNTS_PAYABLE, A.ACCOUNTS_RECEIVABLE, A.CASHBACK_ACCOUNT, A.VAT_ACCOUNT]) assert.ok(A.ACCOUNTS.some((a) => a.name === name), name);
  const payers = PY.payersOf([], TODAY);
  for (const name of ["Internet provider", "Computer store", "Founder"]) assert.ok(payers.some((p) => p.name === name), name);
  for (const real of ["AWS", "Hetzner", "Figma Inc", "Amazon"]) assert.ok(!payers.some((p) => p.name.includes(real)), `no real company: ${real}`);
  assert.equal(PY.dollarsOf("1,250.50"), 1250.5);
  assert.equal(PY.dollarsOf("$300"), 300);
  assert.ok(Number.isNaN(PY.dollarsOf("ten")));
});

test("JRN-8 the page: every Figma part, the panel's own pieces, its route, name and sidebar row", () => {
  const page = src("components/admin/finance/journal/journal-page.tsx");
  for (const words of [
    "New Entry",
    "Journal Entry",
    "Receive Entry",
    "Expense Entry",
    "Add New Entry",
    "Select how you want to display columns",
    "Transaction Type",
    '"Status"',
    "View Details",
    "Duplicate",
    "Reverse Entry",
    "Delete Draft",
    "Approve & Post",
    "Download the entries shown",
  ])
    assert.ok(page.includes(words), words);
  for (const part of ["<PageHeader", "<PeriodPill", "<FilterMenu", "<JournalTable", "<Pager", "<EntryDetails", "<ReverseDialog", "<DeleteDraftDialog", "<EntryFormDialog", "<StateCard"]) assert.ok(page.includes(part), part);
  assert.equal((page.match(/hierarchy="primary"/g) ?? []).length, 1, "New Entry is the page's one brand fill");
  const details = src("components/admin/finance/journal/entry-details.tsx");
  for (const words of ["Entry Date", "Currency / FX", "Source", "Posted by", "Posted at", "Serial No", "Counterparty", "Memo", "Attachments", "Close", "Edit", "Post"]) assert.ok(details.includes(words), words);
  const dialogs = src("components/admin/finance/journal/entry-dialogs.tsx");
  for (const words of ["Reversal date", "Select a reason…", "Reverse Entry", "Delete Draft", "Reject this entry?"]) assert.ok(dialogs.includes(words), words);
  for (const f of [page, details, dialogs, src("lib/admin/journal.ts"), src("components/admin/finance/journal-table.tsx")]) assert.ok(!/#[0-9a-f]{3,6}\b/i.test(f), "no colours of its own");
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/journal/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/finance/journal").page, "Super Admin › Finance › Journal");
  const nav = src("components/admin/nav.ts");
  assert.match(nav, /label: "Journal", slug: "finance\/journal", icon: Notebook01Icon, built: true/);
  // Finance Analytics opens the Journal Entry form, and its Recent Journal Entry reads the same record.
  const analytics = src("components/admin/finance/analytics-page.tsx");
  assert.ok(analytics.includes('newEntryHref("journal")'));
  assert.ok(analytics.includes("useJournal()") && analytics.includes("recentPostedOf"));
});
