// Super Admin › Finance › Payroll › Employee Salaries and Salary Groups Settings (Figma Super Admin V2 ›
// Payroll, 6083:129740, frames 01–24): what each person is paid now, Edit Salary Details (Annual CTC and
// Basic Salary move together, from the first payslip not yet paid), the salary groups (members, delete
// only an empty one, the rows' rules), and the two pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const PR = await import("../../.tmp-test/lib/admin/payroll.js");
const PA = await import("../../.tmp-test/lib/admin/payroll-actions.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-20";
const NOW = "2026-12";
const empty = PA.payrollStoreOf(null);
const groupOf = (s, id) => PA.worldOf(s).groups.find((g) => g.id === id) ?? null;

test("SAL-1 every person has a row: 300 working today, the rest left; each row's pay adds up from its group", () => {
  const rows = PA.employeeRowsOf(empty, TODAY);
  assert.equal(rows.length, PR.EMPLOYEES.length);
  const active = rows.filter((r) => r.status === "active");
  assert.equal(active.length, PR.staffOf(TODAY).employees);
  for (const r of rows) {
    const g = groupOf(empty, r.group);
    assert.ok(g, `${r.employee.name} is on a group that exists`);
    const split = PR.splitOf(r.ctc, r.bonus, g);
    assert.equal(r.basic, split.basic);
    assert.equal(r.net, split.net);
    assert.ok(r.basic > 0 && r.net > 0 && r.net <= split.monthly, `${r.employee.name}'s pay reads right`);
    for (const c of g.components) assert.ok(r.components.includes(c.name));
    assert.equal(r.components.includes("Bonus"), r.bonus > 0);
    if (r.status === "inactive") assert.ok(r.employee.left && r.employee.left < TODAY);
  }
});

test("SAL-2 Edit Salary Details counts from the first payslip not yet paid; paid months stay", () => {
  const r = PA.employeeRowsOf(empty, TODAY).find((x) => x.status === "active");
  const from = PA.firstOpenMonthOf(empty, r.employee.id, TODAY);
  assert.equal(from, NOW, "the month we're in waits for Generate, so it is open");
  const other = PR.GROUPS.find((g) => g.id !== r.group);
  const ctc = r.ctc + 120_000;
  const s = PA.withSalary(empty, { employee: r.employee.id, from, group: other.id, ctc, bonus: 5_000, at: 1 });
  const after = PA.employeeRowsOf(s, TODAY).find((x) => x.employee.id === r.employee.id);
  assert.equal(after.group, other.id);
  assert.equal(after.ctc, ctc);
  assert.equal(after.bonus, 5_000);
  assert.equal(after.net, PR.splitOf(ctc, 5_000, other).net);
  // November was paid by the books: its pay doesn't move.
  const before = PR.payOf(r.employee, "2026-11", PA.worldOf(empty));
  assert.deepEqual(PR.payOf(r.employee, "2026-11", PA.worldOf(s)), before);
  // A second edit from the same month replaces the first.
  const again = PA.withSalary(s, { employee: r.employee.id, from, group: r.group, ctc: r.ctc, bonus: r.bonus, at: 2 });
  assert.equal(again.salaries.length, 1);
});

test("SAL-3 Annual CTC and Basic Salary move together, annual = 12 × monthly", () => {
  for (const g of PR.GROUPS) {
    for (const basic of [20_000, 55_055, 180_000]) {
      for (const bonus of [0, 7_500]) {
        const ctc = PR.ctcOnBasic(basic, bonus, g);
        const split = PR.splitOnBasic(basic, bonus, g);
        assert.equal(ctc, split.monthly * 12);
        assert.ok(Math.abs(PR.splitOf(ctc, bonus, g).basic - basic) <= 1, `${g.name}: the CTC gives back its basic`);
        assert.equal(split.net, split.monthly - split.deducted);
      }
    }
  }
});

test("SAL-4 salary groups: members are the people working today, an empty one can go", () => {
  const groups = PA.worldOf(empty).groups;
  const counts = groups.map((g) => PA.membersOf(empty, g.id, TODAY).length);
  assert.equal(
    counts.reduce((a, b) => a + b, 0),
    PR.staffOf(TODAY).employees,
    "every person working today is in one group",
  );
  assert.equal(PA.membersOf(empty, PR.FREELANCE, TODAY).length, 0, "the Figma's Freelance group has no members");
  const s = PA.withGroupDeleted(empty, PR.FREELANCE);
  assert.ok(!PA.worldOf(s).groups.some((g) => g.id === PR.FREELANCE));
});

test("SAL-5 a group's form: name, at least one component, every row filled; round trip of a row", () => {
  const blank = { name: "", type: null, value: null, amount: "" };
  let p = PA.groupProblemsOf(empty, "", [], null);
  assert.ok(p.name && p.list && PA.groupHasProblems(p));
  p = PA.groupProblemsOf(empty, "admin", [blank], null);
  assert.match(p.name, /already/);
  assert.ok(p.rows[0].name && p.rows[0].type && p.rows[0].value && p.rows[0].amount);
  p = PA.groupProblemsOf(empty, "Admin", [PA.rowOfComponent(PR.GROUPS[1].components[0])], PR.ADMIN);
  assert.equal(PA.groupHasProblems(p), false, "editing a group keeps its own name");
  const rows = [
    { name: "Bonus", type: "earning", value: "fixed", amount: "200" },
    { name: "House Rent Allowance", type: "earning", value: "percent", amount: "50" },
  ];
  p = PA.groupProblemsOf(empty, "Group A", rows, null);
  assert.equal(PA.groupHasProblems(p), false);
  const comps = rows.map(PA.componentOfRow);
  assert.deepEqual(comps[0], { name: "Bonus", type: "earning", value: "fixed", amount: 20_000 });
  assert.equal(comps[1].amount, 5_000, "50% is 5000 hundredths");
  assert.deepEqual(comps.map(PA.rowOfComponent), rows);
  p = PA.groupProblemsOf(empty, "Group A", [{ ...rows[1], amount: "150" }], null);
  assert.ok(p.rows[0].amount, "a Basic Percent is 100% at most");
  // Created, it is in the world and a person can be moved to it.
  const id = PA.groupIdOf("Group A", empty);
  const s = PA.withGroup(empty, { id, name: "Group A", components: comps });
  assert.ok(groupOf(s, id));
  // A new component joins the library the picker lists.
  const lib = PR.componentLibraryOf(
    PA.worldOf(s).groups,
    PA.withComponent(s, { name: "Commute Allowance", type: "earning", value: "fixed", amount: 20_000 }).components,
  );
  assert.ok(lib.some((c) => c.name === "Commute Allowance"));
});

test("SAL-6 the pages: their routes, names and the Figma's words, in the panel's own parts", () => {
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/payroll/salaries/page.tsx", import.meta.url)));
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/finance/payroll/salaries/groups/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/finance/payroll/salaries").page, "Super Admin › Finance › Payroll › Employee Salaries");
  assert.equal(P.pageRefFor("/admin/finance/payroll/salaries/groups").page, "Super Admin › Finance › Payroll › Employee Salaries › Salary Groups Settings");

  const list = src("components/admin/finance/payroll/salaries-page.tsx");
  const groups = src("components/admin/finance/payroll/groups-page.tsx");
  const salary = src("components/admin/finance/payroll/salary-dialog.tsx");
  const dialogs = src("components/admin/finance/payroll/group-dialogs.tsx");
  for (const page of [list, groups]) {
    for (const part of [
      "PostToastProvider",
      "<Page>",
      "PageHeader",
      "DataTable",
      "usePaged",
      "<Pager",
      "FilterMenu",
      "ExportMenu",
      "tableFileOf",
      "LoadingRows",
      "StateCard",
      "Clear filters",
      "Sample staff",
    ])
      assert.ok(page.includes(part), `uses ${part}`);
    assert.ok(!/<table/.test(page), "the list is the panel's DataTable, not a table of its own");
  }
  for (const w of [
    "Employee Salaries",
    "Settings",
    "Salary Group",
    "Salary Component",
    "Basic Salary",
    "Net Salary",
    "Status",
    "Active",
    "Inactive",
    "Left ${dayWords",
    "employeeRowsOf",
  ])
    assert.ok(list.includes(w), `Employee Salaries says ${w}`);
  for (const w of [
    "Salary Groups Settings",
    "Add Salary Group",
    "Group Name",
    "Group Members",
    "No Members",
    "With members",
    "No members",
    "A group with members can't be deleted. Move its people to another group first.",
    "Breadcrumb",
  ])
    assert.ok(groups.includes(w), `Salary Groups Settings says ${w}`);
  for (const w of [
    "Edit Salary Details",
    "Select Group",
    "Add New Salary Group",
    "Annual CTC",
    "Cost to company value for the whole year.",
    "Monthly Amount",
    "Annual Amount",
    "Earnings",
    "Bonus",
    "Cost to company",
    "Total Deductions",
    "Net Salary",
    "Update",
    "firstOpenMonthOf",
    "ctcOnBasic",
    "splitOf",
  ])
    assert.ok(salary.includes(w) || list.includes(w), `Edit Salary Details says ${w}`);
  for (const w of [
    "Add New Salary Group",
    "Enter salary group name",
    "Add New Salary Component",
    "Enter component name",
    "Select type",
    "Select value type",
    "Enter monthly amount",
    "Edit Salary Group",
    "New Salary Component",
    "Delete this group?",
    "Yes, Delete",
    "groupProblemsOf",
    "ConfirmDialog",
    "ModalFrame",
    "SelectMenu",
    "aria-multiselectable",
  ])
    assert.ok(dialogs.includes(w), `the group dialogs say ${w}`);
  // The Figma's slips, fixed; DS values only.
  const code = (f) =>
    f
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  for (const f of [list, groups, salary, dialogs].map(code)) {
    for (const bad of ["Summery", "compnay", "Another Components", "Earning ·", "font-normal", "Select Salary Component...."])
      assert.ok(!f.includes(bad), `no "${bad}"`);
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(f), "no hand-made colours");
    assert.ok(!/\b(sm|lg|2xl):/.test(f.replace(/\[@container[^\]]*\]:/g, "")), "breakpoints are md and xl only");
  }
  // One brand fill per screen: the Salary Groups page's Add Salary Group; Employee Salaries' Settings is secondary.
  assert.ok(/buttonVariants\(\{ hierarchy: "secondary"/.test(list));
  assert.equal((groups.match(/hierarchy="primary"/g) ?? []).length, 1);
});
