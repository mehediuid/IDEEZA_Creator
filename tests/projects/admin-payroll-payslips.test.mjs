// Super Admin › Finance › Payroll › Payroll (Figma Super Admin V2 › "Payroll", 6083:129740, its top row):
// the month's payslips, Payroll Details, Edit Payroll (with Paid and Add New Bank Account), Delete Payslip?
// and Generate. The rules the page uses (payroll-actions.ts), and the page drawn from the panel's own parts
// with the Figma's words fixed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const PR = await import("../../.tmp-test/lib/admin/payroll.js");
const PA = await import("../../.tmp-test/lib/admin/payroll-actions.js");
const A = await import("../../.tmp-test/lib/admin/accounts.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-20";
const NOW = "2026-12";
const empty = PA.payrollStoreOf(null);

const ROUTE = src("app/(admin)/admin/finance/payroll/page.tsx");
const PAGE = src("components/admin/finance/payroll/payslips-page.tsx");
const DETAILS = src("components/admin/finance/payroll/payslip-details.tsx");
const EDIT = src("components/admin/finance/payroll/edit-payroll.tsx");
const GENERATE = src("components/admin/finance/payroll/generate-dialog.tsx");
const ALL = [PAGE, DETAILS, EDIT, GENERATE];

test("PSL-1 an ended month was paid by the books and is locked; the month we're in waits for Generate", () => {
  const nov = PA.monthSlipsOf(empty, "2026-11", TODAY);
  assert.ok(nov && nov.length > 0, "November has payslips");
  for (const x of nov) {
    assert.equal(x.status, "paid");
    assert.equal(x.paidOn, "2026-11-30", "paid on the month's last day");
    assert.ok(PA.slipLockOf(x), "Edit and Delete wait on a paid payslip");
  }
  assert.ok(PA.generateBlockOf(empty, "2026-11", TODAY), "an ended month can't be generated again");
  assert.equal(PA.monthSlipsOf(empty, NOW, TODAY), null, "December isn't generated yet");
  assert.equal(PA.generateBlockOf(empty, NOW, TODAY), null, "December can be generated");
  const months = PR.payrollMonthsOf(TODAY);
  assert.equal(months[0], NOW, "the Month menu opens on the month we're in, newest first");
  assert.ok(months.every((m, i) => i === 0 || months[i - 1] > m));
  assert.match(PR.monthWords(NOW), /December 2026/, "a month is named with its year");
});

test("PSL-2 Generate makes what the dialog says, and can't be pressed twice", () => {
  const preview = PA.generatePreviewOf(empty, NOW);
  const s = PA.withGenerated(empty, NOW, 1);
  const dec = PA.monthSlipsOf(s, NOW, TODAY);
  assert.equal(dec.length, preview.count);
  assert.equal(
    dec.reduce((a, x) => a + x.net, 0),
    preview.net,
  );
  assert.ok(dec.every((x) => x.status === "generated" && x.paidOn === null && !PA.slipLockOf(x)));
  assert.ok(PA.generateBlockOf(s, NOW, TODAY), "Generate is greyed once the month has payslips");
});

test("PSL-3 Edit Payroll: the basic, a bonus and added lines move Net Salary; paying posts the gross and locks it", () => {
  const s0 = PA.withGenerated(empty, NOW, 1);
  const x = PA.monthSlipsOf(s0, NOW, TODAY)[0];
  const basic = x.earnings.find((l) => l.kind === "basic").cents;
  const s1 = PA.withSlipEdit(s0, NOW, x.employee, {
    basic: basic + 10000,
    bonus: 5000,
    earnings: [{ name: "Tour Allowance", cents: 30000 }],
    deductions: [{ name: "Consumption taxes", cents: 2500 }],
    additional: [{ name: "Extra Time", cents: 25000 }],
  });
  const y = PA.monthSlipsOf(s1, NOW, TODAY).find((z) => z.employee === x.employee);
  assert.ok(y.edited);
  const earned = [...y.earnings, ...y.additional].reduce((a, l) => a + l.cents, 0);
  assert.equal(y.net, earned - y.deducted, "Net Salary = Earnings − Deductions");
  assert.ok(y.net > x.net, "the raise and the added earnings come to more than the added deduction");
  assert.ok(y.additional.some((l) => l.name === "Extra Time"));

  const problems = PA.payProblemOf("", null, NOW, TODAY);
  assert.ok(problems.date && problems.account, "Paid needs the Payment Date and the Account");
  assert.ok(PA.payProblemOf("2026-11-30", "Cash in Bank", NOW, TODAY).date, "not a day before the payslip's month");
  assert.ok(PA.payProblemOf("2026-12-21", "Cash in Bank", NOW, TODAY).date, "not after today");
  assert.equal(PA.payProblemOf("2026-12-20", "Cash in Bank", NOW, TODAY), null);

  const slip = PR.slipOf(PR.employeeOf(x.employee), NOW, PA.worldOf(s1), s1.months[NOW].edits[x.employee]);
  const entry = PA.payEntryOf(slip, "2026-12-20", "Cash in Bank", 2);
  assert.equal(entry.state, "posted");
  assert.equal(entry.form.kind, "expense");
  assert.equal(entry.form.paymentAccount, "Cash in Bank");
  assert.equal(Math.round(Number(entry.form.lines[0].amount) * 100), slip.gross, "the expense is what the payslip costs IDEEZA");
  const s2 = PA.withSlipPaid(s1, NOW, x.employee, { on: "2026-12-20", account: "Cash in Bank", entry: entry.id, at: 2, slip });
  const z = PA.monthSlipsOf(s2, NOW, TODAY).find((w) => w.employee === x.employee);
  assert.equal(z.status, "paid");
  assert.equal(z.entry, entry.id);
  assert.ok(PA.slipLockOf(z), "a paid payslip can't be edited or deleted");
});

test("PSL-4 Delete takes one payslip off the month", () => {
  const s0 = PA.withGenerated(empty, NOW, 1);
  const x = PA.monthSlipsOf(s0, NOW, TODAY)[3];
  const s1 = PA.withSlipDeleted(s0, NOW, x.employee);
  const after = PA.monthSlipsOf(s1, NOW, TODAY);
  assert.equal(after.length, PA.monthSlipsOf(s0, NOW, TODAY).length - 1);
  assert.ok(!after.some((y) => y.employee === x.employee));
});

test("PSL-5 Add New Bank Account makes a bank account the Edit Payroll list can pick", () => {
  const detail = "Cash and Cash Equivalents";
  const a = A.accountOfForm(
    {
      name: "AB Bank Ltd.",
      code: "",
      type: A.defaultTypeOf(detail),
      detail,
      description: "Account number 1234 1221 2112 3223 · Branch code 2477 · Main Branch, Gulshan, Dhaka 1200",
      openingBalance: "10,000",
      openedOn: TODAY,
      enabled: true,
    },
    A.ACCOUNTS,
  );
  assert.ok(A.isBank(a), "a bank account");
  assert.ok(/^1\d{3}$/.test(a.code) && !A.ACCOUNTS.some((x) => x.code === a.code), "the next free 1xxx code");
  assert.deepEqual(a.opening, { cents: 1_000_000, day: TODAY });
  assert.match(EDIT, /accountOfForm\(/);
  assert.match(EDIT, /isBank\(a\) && a\.enabled/, "the list: the chart's enabled bank accounts");
  assert.match(EDIT, /There is already an account named/, "a name no account has");
});

test("PSL-6 the page: the Figma's words fixed, the panel's parts, one brand fill, no hand-made colours", () => {
  assert.match(ROUTE, /Payroll · IDEEZA Super Admin/);
  assert.match(ROUTE, /6083:129740/);
  for (const head of ["Name", "Department", "Net Salary", "Month", "Payment Date", "Status"]) assert.ok(PAGE.includes(`label: "${head}"`), `column ${head}`);
  for (const w of ['"View Details"', '"Edit"', '"Payroll Slip"', '"Delete"']) assert.ok(PAGE.includes(`label: ${w}`), `menu ${w}`);
  const order = ["View Details", "Edit", "Payroll Slip", "Delete"].map((w) => PAGE.indexOf(`label: "${w}"`));
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    order,
    "the Figma's menu order",
  );
  for (const w of [
    "All departments",
    "Sample staff",
    "Search...",
    "Generate",
    "Clear filters",
    "Yes, Delete",
    "Are you sure you want to delete",
    "?month",
    "No payroll for",
  ])
    assert.ok(PAGE.includes(w.replace("?month", "month")), `the page says ${w}`);
  for (const part of [
    "DataTable",
    "Pager",
    "usePaged",
    "FilterMenu",
    "ExportMenu",
    "SearchInput",
    "Skeleton",
    "StateCard",
    "ConfirmDialog",
    "PostToastProvider",
    "RowMenu",
    "StaffCell",
    "SlipStatusBadge",
  ])
    assert.ok(PAGE.includes(part), `uses ${part}`);
  assert.ok(PAGE.includes("payslipPdfOf"), "Payroll Slip downloads the payslip as a PDF");
  assert.ok(PAGE.includes("generateBlockOf") && PAGE.includes("slipLockOf"), "Generate, Edit and Delete greyed with why");
  assert.ok(!/hierarchy="primary"/.test(PAGE), "the page's one brand fill is Generate (HeldButton's)");
  for (const s of ALL) {
    assert.ok(!/<table\b/.test(s), "no hand-drawn table");
    assert.ok(!/#[0-9a-fA-F]{6}\b|rgba?\(/.test(s), "no hand-made colours");
    assert.ok(!/font-normal/.test(s), "font-regular, not font-normal");
    assert.ok(!/Summery|XLCX|No any|Are your sure|Jhon|Charterd/.test(s), "the Figma's typos fixed");
  }
});

test("PSL-7 Payroll Details: the Figma's rows, the person named, Net Salary explained, one height", () => {
  assert.match(DETAILS, /title="Payroll Details"/);
  for (const w of [
    "Summary",
    "Leaves/Holidays",
    "Total Days",
    "Working Days",
    "Present Days",
    "Total Office Time",
    "Total Worked Time",
    "Half Days",
    "Late Days",
    "Basic Salary",
    "Paid Leaves",
    "Unpaid Leaves",
    "Holiday Count",
    "Total earnings",
    "Total deductions",
    "Month",
    "Net Salary",
  ])
    assert.ok(DETAILS.includes(`"${w}"`), `says ${w}`);
  assert.match(DETAILS, /PillTabs/);
  assert.match(DETAILS, /StaffCell/, "names the person");
  assert.match(DETAILS, /Payslip \$\{x\.id\}/, "names the payslip");
  assert.match(DETAILS, /\[grid-area:1\/1\]/, "both tabs in one cell: the dialog doesn't jump");
  assert.match(DETAILS, /sheet/, "a sheet on a phone");
});

test("PSL-8 Edit Payroll: every Figma section, locked group lines, Paid needs the date and the account, Undo takes both back", () => {
  for (const w of [
    'title="Edit Payroll"',
    '"Earnings"',
    '"Deductions"',
    '"Additional Earnings"',
    '"Payroll Status"',
    '"Basic Salary"',
    '"Bonus"',
    '"Add another"',
    '"Add Additional Earnings"',
    '"Payment Date *"',
    '"Account *"',
    '"Add New Account"',
    "Update",
    "Cancel",
  ])
    assert.ok(EDIT.includes(w), `says ${w}`);
  for (const w of ['title="Add New Bank Account"', '"Name"', '"Initial Balance"', '"Account Number"', '"Branch Code"', '"Branch Address"', "Add Now"])
    assert.ok(EDIT.includes(w), `Add New Bank Account says ${w}`);
  assert.match(EDIT, /disabled\s+readOnly/, "the group's lines are locked");
  assert.match(EDIT, /covered=\{adding\}/, "Add New Bank Account opens over Edit Payroll");
  assert.match(EDIT, /payProblemOf\(/);
  assert.match(EDIT, /payEntryOf\(/);
  assert.match(EDIT, /journal\.save\(entry\)/);
  assert.match(EDIT, /\(\) => journal\.remove\(entry\.id\)/, "Undo removes the Journal entry too");
  assert.match(EDIT, /withSlipPaid\(/);
  assert.match(EDIT, /Change something first/, "Update waits until something changed, with why");
  assert.match(GENERATE, /title="Generate payroll"/);
  assert.match(GENERATE, /generatePreviewOf/);
});
