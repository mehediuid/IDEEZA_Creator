// Super Admin › Finance › Payroll › Incr & Promotion (Figma Super Admin V2 › "Payroll", 6083:129740): the
// rules the page uses (lib/admin/payroll-actions.ts) and its source, drawn from the panel's own parts with
// the Figma's words and the lead's decisions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const P = await import("../../.tmp-test/lib/admin/payroll.js");
const A = await import("../../.tmp-test/lib/admin/payroll-actions.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-20";
const S = A.EMPTY_PAYROLL;
const working = P.EMPLOYEES.find((e) => P.worksOn(e, TODAY) && P.payOf(e, "2026-12", P.BASE_WORLD).role === "Research Analyst");

test("INC-1 the list is every change, newest first, and each names a designation before it", () => {
  const rows = A.changesShownOf(S);
  assert.equal(rows.length, P.SAMPLE_CHANGES.length);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].date >= rows[i].date, "newest first");
  for (const c of rows) {
    assert.ok(P.CHANGE_TYPES.includes(c.type));
    assert.ok(c.from, "a current designation");
    if (P.MOVES_DESIGNATION.has(c.type)) assert.ok(c.to && c.to !== c.from, "a new designation for a promotion or a demotion");
    else assert.equal(c.to, null, "the New Designation column says – for an increment or a decrement");
  }
  assert.ok(
    rows.some((c) => c.date > TODAY),
    "some changes are upcoming",
  );
});

test("INC-2 a change in a paid month is locked; one in an open month can be edited and deleted", () => {
  const rows = A.changesShownOf(S);
  const old = rows.find((c) => c.date < "2026-11-01");
  const open = rows.find((c) => c.date >= "2026-12-01");
  assert.ok(old && open);
  assert.match(A.changeLockOf(S, old, TODAY), /Paid on the payslips since .* Add a new change instead\./);
  assert.equal(A.changeLockOf(S, open, TODAY), null);
});

test("INC-3 the form's problems, field by field, until it can be added", () => {
  const empty = A.changeProblemsOf(S, A.emptyChangeForm("incr-promotion"), TODAY);
  for (const k of ["employee", "to", "ctc", "date"]) assert.ok(empty[k], `${k} is asked for`);
  const before = A.payBeforeOf(S, working.id, "2027-01-15");
  const f = { ...A.emptyChangeForm("increment"), employee: working.id, date: "2027-01-15", ctc: A.amountText(before.ctc - 100) };
  assert.match(A.changeProblemsOf(S, f, TODAY).ctc, /An increment is more than/);
  const ok = { ...f, ctc: A.amountText(before.ctc + 120000), applyCtc: true };
  assert.deepEqual(A.changeProblemsOf(S, ok, TODAY), {});
  const promo = { ...A.emptyChangeForm("promotion"), employee: working.id, date: "2027-01-15", to: before.role };
  assert.match(A.changeProblemsOf(S, promo, TODAY).to, /already/);
  const paid = { ...ok, date: "2026-10-05" };
  assert.match(A.changeProblemsOf(S, paid, TODAY).date, /earlier payslips are paid/);
});

test("INC-4 Add Now saves the change, pays it from its month when ticked, and Delete takes it away", () => {
  const before = A.payBeforeOf(S, working.id, "2027-01-15");
  const f = {
    ...A.emptyChangeForm("incr-promotion"),
    employee: working.id,
    date: "2027-01-15",
    ctc: A.amountText(before.ctc + 120000),
    to: "Research Scientist",
    applyCtc: true,
    applyDesignation: true,
    description: "Yearly review.",
  };
  const c = A.changeOfForm(S, f, A.nextChangeId(S));
  assert.equal(c.from, before.role);
  assert.equal(c.ctc, before.ctc + 120000);
  const s1 = A.withChange(S, c);
  assert.ok(A.changesShownOf(s1).some((x) => x.id === c.id));
  const e = P.employeeOf(working.id);
  const pay = P.payOf(e, "2027-01", A.worldOf(s1));
  assert.equal(pay.role, "Research Scientist");
  assert.equal(pay.ctc, c.ctc);
  assert.match(A.effectWordsOf(c), /from the January 2027 payslip/);
  const record = A.changeOfForm(S, { ...f, applyCtc: false, applyDesignation: false }, A.nextChangeId(S));
  assert.equal(A.effectWordsOf(record), "Kept as a record only: the payslips don't change.");
  const s2 = A.withChangeDeleted(s1, c.id);
  assert.ok(!A.changesShownOf(s2).some((x) => x.id === c.id));
  assert.equal(P.payOf(e, "2027-01", A.worldOf(s2)).role, before.role);
});

test("INC-5 Add New Designation joins the person's department and can be picked", () => {
  const like = P.roleIn(A.worldOf(S), "Research Analyst");
  assert.equal(A.designationProblemOf(S, "Research Analyst"), "Research Analyst is on the list already.");
  assert.equal(A.designationProblemOf(S, "Lab Coordinator"), null);
  const s1 = A.withDesignation(S, "Lab Coordinator", like);
  const r = P.roleIn(A.worldOf(s1), "Lab Coordinator");
  assert.equal(r.department, "Research");
  assert.equal(r.group, like.group);
});

test("INC-6 Payroll Slip: a paid month's payslip downloads; the month we're in waits for Generate", () => {
  const rows = A.changesShownOf(S);
  const old = rows.find((c) => c.date < "2026-11-01" && P.worksIn(P.employeeOf(c.employee), P.monthKeyOf(c.date)));
  const slip = A.slipOfChange(S, old, TODAY);
  assert.ok(slip && slip.employee === old.employee);
  assert.ok(A.payslipPdfOf(slip).length > 500, "a one-page PDF");
  const now = rows.find((c) => c.date >= "2026-12-01" && c.date <= TODAY) ?? rows.find((c) => c.date > TODAY);
  assert.equal(A.slipOfChange(S, now, TODAY), null);
  assert.equal(A.isGenerated(S, P.monthKeyOf(now.date), TODAY), false);
});

test("INC-7 the page: the Figma's toolbar, columns and row menu in the panel's parts", () => {
  const page = src("components/admin/finance/payroll/increments-page.tsx");
  assert.match(page, /const TITLE = "Increment & Promotion"/);
  for (const w of ['label: "Name"', 'label: "Type"', 'label: "Date"', 'label: "Current Designation"', 'label: "New Designation"', 'label: "Annual CTC"'])
    assert.ok(page.includes(w), w);
  assert.ok(!page.includes('label: "Promoted Designation"'), "the column is New Designation (it holds demotions too)");
  for (const w of ['"View Details"', '"Edit"', '"Payroll Slip"', '"Delete"', "Add New", '"Search..."', '"Yes, Delete"', "Upcoming", "Sample changes"])
    assert.ok(page.includes(w), w);
  for (const part of [
    "<DataTable",
    "<Pager",
    "usePaged",
    "<FilterMenu",
    "<ExportMenu",
    "<RowMenu",
    "<StaffCell",
    "<ChangeBadge",
    "<CentsText",
    "<ConfirmDialog",
    "<StateCard",
    "<Skeleton",
    "PostToastProvider",
    "changeLockOf",
    "slipOfChange",
    "payslipPdfOf",
  ])
    assert.ok(page.includes(part), part);
  assert.ok(!/<table\b/.test(page), "no hand-drawn table");
  assert.equal((page.match(/hierarchy="primary"/g) ?? []).length, 1, "one brand fill on the page");
});

test("INC-8 the form and the details: the Figma's fields and words, fixed where it was wrong", () => {
  const form = src("components/admin/finance/payroll/change-form.tsx");
  for (const w of [
    "Add New",
    "Edit",
    '"Type"',
    '"User"',
    '"Current Designation"',
    '"Promoted Designation"',
    '"Demoted Designation"',
    '"Annual CTC"',
    '"Date"',
    '"Update Annual CTC"',
    '"Update Designation"',
    '"Description"',
    '"Write a description"',
    '"Select User"',
    '"Search user"',
    '"Select Designation"',
    '"New Designation"',
    '"Add New Designation"',
    '"Designation Name"',
    '"Enter designation"',
    "Cancel",
    '"Add Now"',
    '"Update"',
  ])
    assert.ok(form.includes(w), w);
  assert.ok(!form.includes('"Add New Employee"'), "no employee form: the picker lists the people working here");
  for (const part of [
    "<ModalFrame",
    "<PickField",
    "<SelectMenu",
    "<LockedField",
    "<TextInput",
    "<Textarea",
    "<Checkbox",
    "changeProblemsOf",
    "changeOfForm",
    "nextChangeId",
    "withDesignation",
    "payBeforeOf",
    "firstOpenMonthOf",
  ])
    assert.ok(form.includes(part), part);
  assert.match(form, /Now \$\{centsWords\(before\.ctc\)\} a year/);
  const details = src("components/admin/finance/payroll/change-details.tsx");
  assert.match(details, /`\$\{CHANGE_WORD\[c\.type\]\} Details`/, "the title follows the type");
  for (const w of ['"User Name"', '"Date"', '"Type"', '"Annual CTC"', '"Current Designation"', "Description", '"Takes effect"', "effectWordsOf"])
    assert.ok(details.includes(w), w);
  for (const f of [form, details]) {
    assert.ok(!/#[0-9a-f]{6}/i.test(f), "no hand-made colours");
    assert.ok(!/font-normal/.test(f), "font-regular, never font-normal");
    assert.ok(!/reumoration|Jhon|Summery|XLCX/.test(f), "the Figma's typos are fixed");
  }
});

test("INC-9 the route renders the page", () => {
  const route = src("app/(admin)/admin/finance/payroll/increments/page.tsx");
  assert.match(route, /<IncrementsPage \/>/);
});
