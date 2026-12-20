// Super Admin › Finance › Payroll (Figma Super Admin V2 › Payroll, 6083:129740): the staff and their pay
// (lib/admin/payroll.ts) and the admin's record on top (payroll-actions.ts). The pages agree: the books pay
// every ended month's payslips on its last day, the Dashboard counts the same people, and a month the admin
// generates is paid payslip by payslip through the Journal instead.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const PR = await import("../../.tmp-test/lib/admin/payroll.js");
const PA = await import("../../.tmp-test/lib/admin/payroll-actions.js");
const J = await import("../../.tmp-test/lib/admin/journal.js");
const F = await import("../../.tmp-test/lib/admin/finance-data.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-20";
const NOW = "2026-12";
const empty = PA.payrollStoreOf(null);

test("PAY-1 the staff: 9 departments, 300 working today, the Dashboard's tiles read the same people", () => {
  const s = PR.staffOf(TODAY);
  assert.equal(s.teams, PR.DEPARTMENTS.length);
  assert.equal(PR.DEPARTMENTS.length, 9);
  assert.equal(s.employees, 300);
  assert.equal(s.technicians + s.superTechnicians <= s.employees, true);
  assert.equal(PR.employeesCard(TODAY).value, s.employees);
  const names = new Set(PR.EMPLOYEES.map((e) => e.name));
  assert.equal(names.size, PR.EMPLOYEES.length, "every sample person has a name of their own");
  for (const e of PR.EMPLOYEES) {
    assert.ok(e.joined >= "2025-01-01", `${e.name} joined after launch`);
    if (e.left) assert.ok(e.left > e.joined, `${e.name} left after joining`);
  }
});

test("PAY-2 a payslip adds up: net = earnings − deductions, gross = what IDEEZA pays, tax = gross − net", () => {
  const slips = PR.slipsOf("2026-11", PR.BASE_WORLD);
  assert.ok(slips.length >= 290);
  for (const x of slips) {
    const earned = [...x.earnings, ...x.additional].reduce((a, l) => a + l.cents, 0);
    const off = x.deductions.reduce((a, l) => a + l.cents, 0);
    assert.equal(x.net, earned - off, x.id);
    assert.equal(x.deducted, off, x.id);
    assert.ok(x.gross >= x.net, x.id);
    assert.ok(Number.isInteger(x.net) && x.net > 0, x.id);
    assert.equal(x.days.present + x.days.paidLeave + x.days.unpaidLeave, x.days.working, x.id);
    assert.match(x.id, /^PS-2611-\d{4}$/);
  }
  const t = PR.monthTotalsOf("2026-11");
  assert.equal(t.count, slips.length);
  assert.equal(
    t.net,
    slips.reduce((a, x) => a + x.net, 0),
  );
});

test("PAY-3 the books pay every ended month on its last day, the month we're in waits for Generate", () => {
  const months = PR.payrollMonthsOf(TODAY);
  assert.equal(months[0], NOW, "newest first");
  assert.equal(months.at(-1), PR.LAUNCH_MONTH);
  const nov = PA.monthSlipsOf(empty, "2026-11", TODAY);
  assert.ok(nov && nov.every((x) => x.status === "paid" && x.byBooks && x.paidOn === "2026-11-30"));
  assert.equal(PA.monthSlipsOf(empty, NOW, TODAY), null, "December isn't generated yet");
  assert.equal(PA.generateBlockOf(empty, NOW, TODAY), null);
  assert.match(PA.generateBlockOf(empty, "2026-11", TODAY), /was paid on 30-Nov-2026/);
  assert.match(PA.generateBlockOf(empty, "2027-01", TODAY), /hasn't started yet/);
  // The books' month-end entry is the month's payslips, gross.
  const books = F.bookedOn("2026-11-30", TODAY).find((b) => b.name === F.PAYROLL_PAYEE);
  assert.ok(books, "a month-end salaries entry");
  const t = PR.monthTotalsOf("2026-11");
  assert.equal(F.entryTotalOf(books).debit, t.gross);
  assert.match(PA.slipLockOf(nov[0]), /by the books/);
});

test("PAY-4 Generate, edit, pay: the Journal posts the Expense, and the books' own month-end drops out", () => {
  const preview = PA.generatePreviewOf(empty, NOW);
  assert.ok(preview.count >= 295);
  let s = PA.withGenerated(empty, NOW, 1);
  const dec = PA.monthSlipsOf(s, NOW, TODAY);
  assert.equal(dec.length, preview.count);
  assert.ok(dec.every((x) => x.status === "generated" && !x.byBooks));
  assert.match(PA.generateBlockOf(s, NOW, TODAY), /already generated/);

  const x = dec[0];
  s = PA.withSlipEdit(s, NOW, x.employee, { bonus: 5000, additional: [{ name: "Travel", cents: 2500 }] });
  const edited = PA.monthSlipsOf(s, NOW, TODAY).find((y) => y.employee === x.employee);
  assert.ok(edited.edited);
  assert.equal(edited.additional[0].cents, 2500);
  assert.equal(PA.slipLockOf(edited), null, "an unpaid payslip can change");

  assert.deepEqual(Object.keys(PA.payProblemOf("", null, NOW, TODAY)).sort(), ["account", "date"]);
  assert.match(PA.payProblemOf("2026-11-30", "Cash in Bank", NOW, TODAY).date, /December 2026 or after/);
  assert.match(PA.payProblemOf("2026-12-31", "Cash in Bank", NOW, TODAY).date, /today or a day before/);
  assert.equal(PA.payProblemOf("2026-12-20", "Cash in Bank", NOW, TODAY), null);

  const at = Date.parse("2026-12-20T10:00:00");
  const entry = PA.payEntryOf(edited, "2026-12-20", "Cash in Bank", at);
  assert.equal(entry.state, "posted");
  assert.equal(entry.form.kind, "expense");
  assert.equal(entry.form.ref, edited.id);
  assert.equal(Math.round(Number(entry.form.lines[0].amount) * 100), edited.gross);
  s = PA.withSlipPaid(s, NOW, x.employee, { on: "2026-12-20", account: "Cash in Bank", entry: entry.id, at, slip: edited });
  const paid = PA.monthSlipsOf(s, NOW, TODAY).find((y) => y.employee === x.employee);
  assert.equal(paid.status, "paid");
  assert.equal(paid.entry, entry.id);
  assert.match(PA.slipLockOf(paid), /Paid on 20-Dec-2026/);

  // The Journal: the hand-made Expense is there, and the books' salaries for a generated month aren't.
  const jStore = { v: 1, entries: [entry] };
  const journal = J.journalOf(jStore, "2027-01-02", PA.generatedMonthsOf(s));
  assert.ok(journal.some((e) => e.id === entry.id && e.number));
  assert.ok(!journal.some((e) => e.source === "automatic" && e.name === F.PAYROLL_PAYEE && e.day === "2026-12-31"));
  const plain = J.journalOf({ v: 1, entries: [] }, "2027-01-02");
  assert.ok(plain.some((e) => e.source === "automatic" && e.name === F.PAYROLL_PAYEE && e.day === "2026-12-31"));

  // Delete leaves the others.
  const left = PA.withSlipDeleted(PA.withGenerated(empty, NOW, 1), NOW, x.employee);
  assert.equal(PA.monthSlipsOf(left, NOW, TODAY).length, preview.count - 1);
});

test("PAY-5 Incr & Promotion: checks by type, dated from the first open month, locked once paid", () => {
  const all = PA.changesShownOf(empty);
  assert.ok(all.length > 150);
  for (let i = 1; i < all.length; i++) assert.ok(all[i - 1].date >= all[i].date, "newest first");
  assert.deepEqual([...new Set(all.map((c) => c.type))].sort(), [...PR.CHANGE_TYPES].sort());

  const past = all.find((c) => c.date < "2026-11-01");
  assert.match(PA.changeLockOf(empty, past, TODAY), /Add a new change instead/);
  const upcoming = all.find((c) => c.date > TODAY);
  assert.equal(PA.changeLockOf(empty, upcoming, TODAY), null);

  const who = PR.EMPLOYEES.find((e) => !e.left && PR.payOf(e, NOW, PR.BASE_WORLD).group === "technician");
  const before = PA.payBeforeOf(empty, who.id, "2026-12-24");
  const f = { ...PA.emptyChangeForm("increment"), employee: who.id, date: "2026-12-24", ctc: PA.amountText(before.ctc - 100) };
  assert.match(PA.changeProblemsOf(empty, f, TODAY).ctc, /more than their/);
  const ok = { ...f, ctc: PA.amountText(before.ctc + 120000), applyCtc: true };
  assert.deepEqual(PA.changeProblemsOf(empty, ok, TODAY), {});
  assert.match(PA.changeProblemsOf(empty, { ...ok, date: "2026-11-10" }, TODAY).date, /December 2026 or later/);
  assert.match(PA.changeProblemsOf(empty, { ...PA.emptyChangeForm("promotion"), employee: who.id, date: "2026-12-24", to: before.role }, TODAY).to, /already/);

  const id = PA.nextChangeId(empty);
  const c = PA.changeOfForm(empty, ok, id);
  assert.equal(c.from, before.role);
  assert.equal(c.ctc, before.ctc + 120000);
  const s = PA.withChange(empty, c);
  assert.equal(s.seq, 1);
  assert.equal(PA.nextChangeId(s), "CHG-A002");
  // It pays from December: the payslip follows.
  const e = PR.employeeOf(who.id);
  assert.equal(PR.payOf(e, NOW, PA.worldOf(s)).ctc, c.ctc);
  assert.equal(PR.payOf(e, "2026-11", PA.worldOf(s)).ctc, PR.payOf(e, "2026-11", PR.BASE_WORLD).ctc);
  assert.match(PA.effectWordsOf(c), /from the December 2026 payslip/);
  assert.match(PA.effectWordsOf({ ...c, applyCtc: false }), /record only/);
  const gone = PA.withChangeDeleted(s, id);
  assert.equal(PA.changesShownOf(gone).length, all.length);
});

test("PAY-6 Employee Salaries and salary groups: rows, edits from the first open month, group rules", () => {
  const rows = PA.employeeRowsOf(empty, TODAY);
  assert.equal(rows.length, PR.EMPLOYEES.length);
  assert.equal(rows.filter((r) => r.status === "active").length, 300);
  for (const r of rows) assert.ok(r.net > 0 && r.basic > 0 && r.net <= r.ctc / 12 + r.bonus, r.employee.name);

  const r = rows.find((x) => x.status === "active" && x.group === "admin");
  const s = PA.withSalary(empty, { employee: r.employee.id, from: NOW, group: r.group, ctc: r.ctc + 240000, bonus: 0, at: 1 });
  assert.equal(PA.employeeRowsOf(s, TODAY).find((x) => x.employee.id === r.employee.id).ctc, r.ctc + 240000);

  const withMembers = PA.membersOf(empty, "technician", TODAY);
  assert.ok(withMembers.length >= 150);
  assert.equal(PA.membersOf(empty, "freelance", TODAY).length, 0, "the Freelance group has nobody yet");

  const bad = PA.groupProblemsOf(empty, "Technician", [{ name: "", type: null, value: null, amount: "" }], null);
  assert.match(bad.name, /already/);
  assert.ok(PA.groupHasProblems(bad));
  const good = PA.groupProblemsOf(empty, "Interns", [{ name: "Lunch", type: "earning", value: "fixed", amount: "40" }], null);
  assert.equal(PA.groupHasProblems(good), false);
  const g = {
    id: PA.groupIdOf("Interns", empty),
    name: "Interns",
    components: [PA.componentOfRow({ name: "Lunch", type: "earning", value: "fixed", amount: "40" })],
  };
  assert.equal(g.components[0].amount, 4000);
  const s2 = PA.withGroup(empty, g);
  assert.ok(PA.worldOf(s2).groups.some((x) => x.name === "Interns"));
  assert.ok(!PA.worldOf(PA.withGroupDeleted(s2, g.id)).groups.some((x) => x.name === "Interns"));
  assert.equal(PA.rowOfComponent({ name: "House Rent", type: "earning", value: "percent", amount: 5000 }).amount, "50");

  assert.match(PA.designationProblemOf(empty, "Technician"), /on the list already/);
  assert.equal(PA.designationProblemOf(empty, "Field Engineer"), null);
});

test("PAY-7 the record reads safely, and the files are made", () => {
  assert.deepEqual(PA.payrollStoreOf({ v: 2 }), PA.EMPTY_PAYROLL);
  const odd = PA.payrollStoreOf({ v: 1, months: { "2026-13": { at: 1 }, "2026-12": { at: 1, edits: { x: { bonus: "a" } } } }, salaries: [{ employee: 1 }] });
  assert.deepEqual(Object.keys(odd.months), ["2026-12"]);
  assert.deepEqual(odd.months["2026-12"].edits, {});
  assert.deepEqual(odd.salaries, []);
  assert.equal(PA.centsOf("$1,234.5"), 123450);
  assert.equal(PA.centsOf("-3"), null);
  assert.equal(PA.dayWords("2026-09-04"), "04-Sep-2026");
  const x = PA.monthSlipsOf(empty, "2026-11", TODAY)[0];
  const pdf = PA.payslipPdfOf(x);
  assert.equal(String.fromCharCode(...pdf.slice(0, 5)), "%PDF-");
  assert.equal(PA.payslipNameOf(x), `ideeza-payslip-${x.id.toLowerCase()}.pdf`);
  const csv = new TextDecoder().decode(PA.tableFileOf(["Name", "Net"], [["A", 1]], "csv", "Payroll", [100, 60]));
  assert.match(csv, /Name,Net/);
});

test("PAY-8 the sidebar's Payroll rows and their page names", () => {
  const nav = src("components/admin/nav.ts");
  for (const s of ['label: "Incr & Promotion", slug: "finance/payroll/increments"', 'label: "Employee Salaries", slug: "finance/payroll/salaries"'])
    assert.ok(nav.includes(s), s);
  assert.equal(P.pageRefFor("/admin/finance/payroll").page, "Super Admin › Finance › Payroll");
  assert.equal(P.pageRefFor("/admin/finance/payroll/increments").page, "Super Admin › Finance › Payroll › Incr & Promotion");
  assert.equal(P.pageRefFor("/admin/finance/payroll/salaries/groups").page, "Super Admin › Finance › Payroll › Employee Salaries › Salary Groups Settings");
});

test("PAY-9 a month is exactly a twelfth of the Annual CTC: the cent rounding leaves goes to the largest percent part", () => {
  for (const g of PR.GROUPS) {
    for (const ctc of [1_440_000, 1_200_000, 2_520_000, 3_138_000, 999_900]) {
      for (const bonus of [0, 2_500]) {
        const s = PR.splitOf(ctc, bonus, g);
        assert.equal(s.monthly, Math.round(ctc / 12), `${g.name} on ${ctc} cents`);
        assert.equal(s.net, s.monthly - s.deducted);
      }
    }
  }
  // $14,400 a year on Admin used to read $1,200.01 a month (each percent part rounded up).
  const admin = PR.GROUPS.find((g) => g.name === "Admin");
  assert.equal(PR.splitOf(1_440_000, 0, admin).monthly, 120_000);
  // A basic typed in (no CTC to match) keeps every part as its percent says.
  const typed = PR.splitOnBasic(73_125, 0, admin);
  assert.equal(typed.earnings.find((x) => x.name === "House Rent Allowance").cents, Math.round(73_125 / 2));
  // Edit Salary Details' Cost to company row reads the same month.
  assert.match(src("components/admin/finance/payroll/salary-dialog.tsx"), /splitOnBasic\(basic, bonus, group, ctc !== null \? Math\.round\(ctc \/ 12\)/);
});
