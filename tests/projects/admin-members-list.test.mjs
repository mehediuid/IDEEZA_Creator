// Super Admin › Members Manage › Members (Figma Super Admin V2 › Members 15554:127610): the list of staff and
// new members (lib/admin/members-list.ts), Add New Member / Edit Member Details (Salary Details on Payroll's
// groups, Permissions by role) and Review Verification, whose last approval puts a new member on Payroll.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const B = "../../.tmp-test/lib/admin/";
const P = await import(`${B}payroll.js`);
const S = await import(`${B}staff.js`);
const M = await import(`${B}staff-members.js`);
const L = await import(`${B}members-list.js`);
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-21";
const START = new Date(2026, 11, 21).getTime();
const NOW = START + 12 * 3_600_000;
const days = (d) => d;

const staff = S.staffOn(TODAY);
const samples = M.sampleCandidatesOf(TODAY, START);
const decisions = M.sampleDecisionsOf(samples);
const staffRows = staff.members.map((m) => L.staffRowOf(m, m.left && m.left < TODAY ? "inactive" : "active", undefined, null, TODAY));
const newRows = samples.map((c) => L.candidateRowOf(c, M.candidateViewOf(c, decisions, NOW, TODAY)));
const rows = L.sortRows([...staffRows, ...newRows]);

test("ML-1 the list: every staff member and every new member, newest joining first", () => {
  assert.equal(rows.length, staff.members.length + samples.length);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].joined >= rows[i].joined, "newest joining first");
  assert.equal(rows[0].kind, "new", "a new member joining in the coming weeks leads the list");
  const statuses = new Set(rows.map((r) => r.status));
  for (const s of ["active", "inactive", "invited", "onboarding", "review", "approving", "expired"]) assert.ok(statuses.has(s), `a sample row is ${s}`);
  const nabila = newRows.find((r) => r.name === "Nabila Rahman");
  assert.equal(nabila.statusWord, "Approved 2/4");
  assert.equal(nabila.waitingAgain, true, "a rejected paper waits: the red dot");
});

test("ML-2 search and the filters: name or e-mail, role type, department, status; nothing matching says so", () => {
  const f = (x) => L.filterRows(rows, { ...L.NO_LIST_FILTERS, ...x });
  assert.equal(f({}).length, rows.length);
  assert.ok(f({ q: "nabila" }).every((r) => r.name.toLowerCase().includes("nabila")));
  assert.equal(f({ q: "nabila.rahman@" }).length, 1, "e-mail search");
  assert.ok(f({ role: "technician" }).every((r) => r.roleType === "technician"));
  assert.ok(f({ department: "PCB" }).length > 0 && f({ department: "PCB" }).every((r) => r.departments.includes("PCB")));
  assert.ok(f({ status: "expired" }).every((r) => r.status === "expired"));
  assert.equal(f({ q: "zzzz-nobody" }).length, 0);
  assert.equal(L.isFiltered(L.NO_LIST_FILTERS), false);
  assert.equal(L.isFiltered({ ...L.NO_LIST_FILTERS, q: " " }), false);
});

test("ML-3 the ⋮ menu by status, in the Figma's order; Activate waits for someone who left IDEEZA", () => {
  const ids = (r) =>
    L.actionsOfRow(r, days)
      .map((a) => a.id)
      .join(",");
  const active = staffRows.find((r) => r.status === "active");
  assert.equal(ids(active), "details,edit,deactivate,settings,delete");
  const left = staffRows.find((r) => r.status === "inactive" && r.left);
  assert.ok(left, "a sample person left IDEEZA");
  const act = L.actionsOfRow(left, days).find((a) => a.id === "activate");
  assert.equal(act.held, `Left IDEEZA on ${left.left}`);
  const off = { ...active, status: "inactive", deactivatedOn: TODAY };
  assert.equal(L.actionsOfRow(off, days).find((a) => a.id === "activate").held, null, "someone deactivated here can be activated");
  for (const r of newRows) {
    const want = r.status === "expired" ? "edit,delete" : r.status === "active" ? "details,verification,edit,delete" : "verification,edit,delete";
    assert.equal(ids(r), want, r.status);
  }
});

test("ML-4 Salary Details: a new CTC splits Payroll's way (nothing left over); a bonus too big says Special Allowance can't be negative", () => {
  for (const g of P.GROUPS) {
    const ctc = 3_600_00 * 12;
    const basic = L.basicOfCtc(ctc, 0, g);
    const card = L.salaryCardOf(ctc, basic, 0, g);
    assert.ok(card.remainder >= 0 && card.remainder <= 2, `${g.name}: nothing left over but a rounding cent or two (${card.remainder})`);
    assert.equal(card.problem, null, g.name);
    const over = L.salaryCardOf(ctc, basic, 1_000_00, g);
    assert.ok(over.remainder < 0);
    assert.match(over.problem, /Special Allowance can't be negative/);
  }
  const g = P.GROUPS[0];
  const card = L.salaryCardOf(3_600_00 * 12, 1_000_00, 0, g);
  assert.ok(card.remainder > 0, "a lower basic leaves a Special Allowance");
  const kept = L.payrollBonusOf(card);
  assert.equal(P.splitOf(3_600_00 * 12, kept, g).basic, 1_000_00, "Payroll pays the basic set here, the Special Allowance inside the bonus");
  assert.equal(L.salaryCardOf(null, 0, 0, null).problem, "Pick a salary group.");
});

test("ML-5 Permissions: a parent ticks its pages; a changed role keeps only what it may hold", () => {
  const st = L.permissionGroupsOf("super-technician");
  const g = st[0];
  const parent = g.items.find((i) => i.children);
  const on = L.toggledItem([], g.label, parent);
  assert.equal(on.length, parent.children.length);
  assert.equal(L.itemState(new Set(on), g.label, parent), "on");
  assert.equal(L.itemState(new Set(on.slice(1)), g.label, parent), "mixed");
  assert.equal(L.toggledItem(on, g.label, parent).length, 0);
  assert.deepEqual(L.keptPermissions(on, "technician"), [], "Member Manage isn't a Technician's to add");
  assert.equal(L.permissionGroupsOf("employee").length, 0, "an Employee has the defaults only");
  assert.equal(L.permissionGroupsOf("admin"), M.ADMIN_PERMISSIONS);
});

test("ML-6 the last approval makes them Active: a monthly-paid member goes on Payroll with the salary set on Add New Member", () => {
  const c = { ...samples.find((x) => x.firstName === "Farhana"), salary: { group: P.GROUPS[0].id, ctc: 3_600_00 * 12, basic: 1_000_00, bonus: 0 } };
  const ds = {};
  let v = M.candidateViewOf(c, ds, NOW, TODAY);
  const steps = M.approvableOf(c);
  steps.forEach((s, i) => {
    assert.equal(L.isLastApproval(v, s), i === steps.length - 1, s);
    ds[`${c.id}:${s}`] = { state: "approved", reason: null, at: NOW };
    v = M.candidateViewOf(c, ds, NOW, TODAY);
  });
  assert.equal(v.stage, "active");
  const hire = M.hireOf(c, 0, P.BASE_WORLD.roles, NOW);
  assert.ok(hire);
  assert.equal(hire.employee.joined, c.joining);
  assert.equal(M.hireOf({ ...c, paidType: "Hourly" }, 0, P.BASE_WORLD.roles, NOW), null, "someone paid by the hour isn't on the monthly Payroll");
});

test("ML-7 the pages: the Figma's words, the panel's parts, DS values only", () => {
  const files = [
    "components/admin/members/list/members-page.tsx",
    "components/admin/members/list/member-dialog.tsx",
    "components/admin/members/list/salary-card.tsx",
    "components/admin/members/list/permissions-panel.tsx",
    "components/admin/members/list/multi-pick.tsx",
    "components/admin/members/list/list-parts.tsx",
    "components/admin/members/verification/verification-page.tsx",
    "components/admin/members/verification/papers.tsx",
  ];
  for (const f of files) {
    const s = src(f);
    assert.doesNotMatch(s, /#[0-9a-fA-F]{3,8}\b(?![-\w])/, `${f}: no hex colours`);
    assert.doesNotMatch(s, /\bfont-normal\b/, `${f}: font-regular, not font-normal`);
    assert.doesNotMatch(s, /(^|[\s"'`])(sm|lg|2xl):[a-z]/m, `${f}: breakpoints md and xl only`);
    if (!f.includes("salary-card")) assert.doesNotMatch(s, /<table[\s>]/, `${f}: tables are the panel's DataTable`);
  }
  const list = src("components/admin/members/list/members-page.tsx");
  for (const w of [
    "Add New Member",
    "Search by name",
    "Role type",
    "Department",
    "Joining date",
    "Status",
    "Yes, Delete",
    "ConfirmDialog",
    "DataTable",
    "Clear filters",
    "Skeleton",
    "StateCard",
  ])
    assert.ok(list.includes(w), w);
  assert.match(list, /MEMBERS_PER_PAGE = 17/);
  const dialog = src("components/admin/members/list/member-dialog.tsx");
  for (const w of [
    "Basic Info",
    "Salary Details",
    "Permissions",
    "Invite",
    "Update",
    "Essential Documents",
    "Require Additional Documents",
    "Add another document",
    "Hourly Rate",
    "Payment Schedule",
    "Search your country",
  ])
    assert.ok(dialog.includes(w), w);
  const card = src("components/admin/members/list/salary-card.tsx");
  for (const w of [
    "Annual CTC",
    "Cost to company value for the whole year.",
    "Basic Salary",
    "Earnings",
    "Bonus",
    "Cost to company",
    "Total Deductions",
    "Add New Salary Group",
    "AddGroupDialog",
  ])
    assert.ok(card.includes(w) || dialog.includes(w), w);
  const perms = src("components/admin/members/list/permissions-panel.tsx");
  for (const w of ["Default Permission", "Customize", "Additional permission", "Save"]) assert.ok(perms.includes(w) || dialog.includes(w), w);
  const page = src("components/admin/members/verification/verification-page.tsx");
  for (const w of [
    "Members List",
    "Review Verification",
    "Verification Pending",
    "Verification Approved",
    "Reject & Notify Member",
    "Rejection Reason",
    "Minimum",
    "within 7 days",
    "withHired",
    "is Active and on Payroll from",
  ])
    assert.ok(page.includes(w) || page.includes(w.replace("&", "&amp;")), w);
  const papers = src("components/admin/members/verification/papers.tsx");
  for (const w of [
    "Review & Accept Offer Letter",
    "NDA Review & Sign",
    "Sample document",
    "Edit Payment Details",
    "Search your Bank",
    "Search your Currency",
    "Direct Bank",
  ])
    assert.ok(papers.includes(w) || src("lib/admin/staff-members.ts").includes(w), w);
});
