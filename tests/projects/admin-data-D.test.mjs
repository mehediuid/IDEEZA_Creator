// Super Admin › Members Manage, Payroll and everything that reads the staff: one test per fault found on
// 2026-12-23 (two places that told different stories about the same people), so they keep agreeing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const B = "../../.tmp-test/lib/admin/";
const P = await import(`${B}payroll.js`);
const PA = await import(`${B}payroll-actions.js`);
const S = await import(`${B}staff.js`);
const W = await import(`${B}work-day.js`);
const K = await import(`${B}staff-work.js`);
const L = await import(`${B}staff-leave.js`);
const T = await import(`${B}staff-tracking.js`);
const M = await import(`${B}staff-members.js`);
const E = await import(`${B}staff-edits.js`);
const A = await import(`${B}agreements.js`);
const ML = await import(`${B}members-list.js`);
const MA = await import(`${B}member-activity.js`);
const C = await import(`${B}career.js`);
const { addDays } = await import("../../.tmp-test/lib/blog/date-range.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const LAUNCH = "2025-01-01";
const EMPTY = PA.EMPTY_PAYROLL;
const teamsAt = (day, w) => new Map(S.staffOn(day, w).members.filter((m) => S.worksOnDay(m, day)).map((m) => [m.id, m.team]));
const at = (day, h = 10) => new Date(`${day}T${String(h).padStart(2, "0")}:00:00`).getTime();
/** Payroll's record with a new member hired from 4 January on. */
const hire = (extra = {}) => {
  const c = { ...M.sampleCandidatesOf(TODAY).find((x) => x.firstName === "Ashraful"), joining: "2026-12-20", salary: { group: P.SUPER_TECHNICIAN, ctc: 900000, basic: 45000, bonus: 0 }, ...extra };
  const h = M.hireOf(c, 0, P.ROLES, 1);
  const members = M.withHiredFacts(M.EMPTY_MEMBERS, c, h.employee.id);
  const pay = { ...EMPTY, staff: [h.employee], roles: h.role ? [h.role] : [], salaries: [h.salary] };
  return { c, id: h.employee.id, members, store: PA.withPeople(pay, { edits: members.edits, leave: new Map() }) };
};

test("D1 a promotion, a removed lead or a hire moves nobody else between teams, and neither does time", () => {
  const base = teamsAt(TODAY);
  const staff = S.staffOn(TODAY);
  const lead = staff.members.find((m) => m.roleType === "super-technician" && S.worksOnDay(m, TODAY));
  const gone = PA.worldOf({ ...EMPTY, left: { [lead.id]: addDays(TODAY, -1) } });
  const after = teamsAt(TODAY, gone);
  for (const [id, team] of after) assert.equal(team, base.get(id), id);
  assert.equal(S.staffOn(TODAY, gone).teams.length, staff.teams.length, "the team stays");
  const h = hire();
  for (const [id, team] of teamsAt(TODAY, PA.worldOf(h.store))) if (id !== h.id) assert.equal(team, base.get(id), id);
  // A sample moves only when their own place changes.
  const june = teamsAt("2026-06-15");
  const then = new Map(S.staffOn("2026-06-15").members.map((m) => [m.id, m]));
  for (const m of staff.members) if (june.get(m.id) && base.has(m.id) && m.team !== june.get(m.id)) assert.notEqual(m.designation, then.get(m.id).designation, m.id);
});

test("D2 a month the books pay by themselves pays the admin's people: raises, leavers and hires", () => {
  const h = hire();
  const s = { ...h.store, left: { "EMP-0050": "2026-12-23" } };
  const later = "2027-01-15";
  const books = PA.monthSlipsOf(s, "2026-12", later);
  assert.ok(books.some((x) => x.employee === h.id), "the hire has a payslip");
  const t = P.monthTotalsOf("2026-12", PA.worldOf(s));
  assert.equal(books.length, t.count);
  assert.equal(books.reduce((a, x) => a + x.gross, 0), t.gross, "Payroll and the books' entry agree");
  assert.ok(books.find((x) => x.employee === "EMP-0050").gross < P.slipOf(P.employeeOf("EMP-0050"), "2026-12", P.BASE_WORLD).gross);
});

test("D3 the Dashboard's Total Employee tile and Total Employees card count the same people", () => {
  const w = PA.worldOf({ ...EMPTY, left: { "EMP-0050": addDays(TODAY, -1) } });
  assert.equal(P.employeesCard(TODAY, w).value, P.staffOf(TODAY, w).employees);
  assert.match(src("components/admin/dashboard/dashboard-page.tsx"), /employeesCard\(today, world\)/);
});

test("D4 the Dashboard and Analytics count the same finished tasks in every period", () => {
  const b = K.workBookOf(TODAY);
  for (const from of [TODAY, "2026-12-20", "2026-12-01", "2026-01-01", LAUNCH]) assert.equal(K.taskStatesOf(b, from, TODAY, false).done, K.taskCountsOf(b, from, TODAY).completed, from);
  assert.equal(K.taskStatesOf(b, LAUNCH, TODAY, false).done, b.tasks.filter((t) => K.taskStatusOf(t, TODAY) === "done").length, "and Tasks the same");
});

test("D5 and D17 a deactivated member isn't tracked; once active again those days stay untracked", () => {
  const id = "EMP-0013";
  let m = M.withDeactivated(M.EMPTY_MEMBERS, id, "2026-12-21");
  const off = T.withPauses(T.EMPTY_TRACKING, M.pausesOf(m));
  assert.equal(T.isTrackedOn(off, id, "2026-12-20"), true);
  assert.equal(T.isTrackedOn(off, id, TODAY), false);
  assert.equal(MA.trackedDayOf(off, id, "2026-12-22", TODAY, 1000), null);
  m = M.withActivated(m, id, TODAY);
  const on = T.withPauses(T.EMPTY_TRACKING, M.pausesOf(m));
  assert.equal(T.isTrackedOn(on, id, TODAY), true);
  assert.equal(T.isTrackedOn(on, id, "2026-12-22"), false);
  assert.equal(T.keptTrackingOf(on).pauses, undefined, "never kept in the settings' own record");
});

test("D6 a hired member's tracked hours are their payslip's, and their tasks add up to them", () => {
  const h = hire();
  const w = PA.worldOf(h.store);
  const later = "2027-02-03";
  const slip = P.slipOf(P.employeeIn(w, h.id), "2027-01", w);
  assert.ok(slip.days.workedHours > 100);
  assert.equal(W.monthTotalsOf(h.id, "2027-01", w).worked, slip.days.workedHours * 60);
  const b = K.workBookOf(later, w);
  assert.equal(K.memberTasksOf(b, h.id).filter((t) => t.owner === h.id).reduce((a, t) => a + K.workedOf(b, t), 0), b.trackOf.get(h.id).total);
  assert.equal(W.workDayOf(h.id, "2026-12-16", w), null, "nothing before they joined");
});

test("D7 Payroll's pages find a hired member by name", () => {
  const h = hire();
  assert.equal(P.employeeIn(PA.worldOf(h.store), h.id).name, M.nameOf(h.c));
  for (const p of ["increments-page", "edit-payroll", "groups-page"]) assert.doesNotMatch(src(`components/admin/finance/payroll/${p}.tsx`), /\bemployeeOf\(/, p);
});

test("D8 a name, e-mail or craft edited on Members is the same everywhere", () => {
  const edits = { "EMP-0186": { name: "Renamed Person", email: "renamed@ideeza.com" } };
  const w = PA.worldOf(PA.withPeople(EMPTY, { edits, leave: new Map() }));
  const m = S.staffOn(TODAY, w).byId.get("EMP-0186");
  assert.deepEqual([m.name, m.email], ["Renamed Person", "renamed@ideeza.com"]);
  assert.equal(P.employeeIn(w, "EMP-0186").name, "Renamed Person", "Payroll too");
  assert.equal(m.team, S.staffOn(TODAY).byId.get("EMP-0186").team);
  assert.equal(PA.keptOf(PA.withPeople(EMPTY, { edits, leave: new Map() })).people, undefined);
});

test("D9 a leave decision changes the calendar, the tracked time and the payslip from its day on", () => {
  const all = L.leaveRequestsOf(TODAY);
  const r = all.find((x) => x.status === "approved" && x.from > TODAY && x.from.startsWith("2026-12") && (x.kind === "sick" || x.kind === "casual") && x.to.startsWith("2026-12"));
  assert.ok(r, "a request to turn down");
  const decided = { ...L.EMPTY_LEAVE, decisions: { [r.id]: { status: "rejected", at: at(TODAY) } } };
  const moves = L.leaveMovesOf(decided, TODAY);
  const w = PA.worldOf(PA.withPeople(EMPTY, { edits: {}, leave: moves }));
  assert.equal(W.dayPlanOf(r.member, r.from).kind, "leave");
  assert.equal(W.dayPlanOf(r.member, r.from, w).kind, "full");
  const was = P.slipOf(P.employeeOf(r.member), "2026-12", P.BASE_WORLD).days;
  const now = P.slipOf(P.employeeIn(w, r.member), "2026-12", w).days;
  assert.equal(now.present, was.present + r.days);
  assert.equal(W.monthTotalsOf(r.member, "2026-12", w).worked, now.workedHours * 60);
  const past = all.find((x) => x.status === "rejected" && x.to < TODAY);
  assert.ok(L.decisionHoldOf(L.EMPTY_LEAVE, past, "approve", TODAY), "a day already worked can't become leave");
});

test("D10 a task changed on Tasks counts the same on the Dashboard and Analytics", () => {
  const b = K.workBookOf(TODAY);
  const open = b.tasks.filter((t) => K.taskStatusOf(t, TODAY) === "progress").slice(0, 50);
  const work = open.reduce((s, t) => E.withTaskEdit(s, t.id, { status: "done" }, TODAY), E.EMPTY_WORK);
  const before = K.taskStatesOf(b, "2026-12-01", TODAY, false);
  const after = K.taskStatesOf(b, "2026-12-01", TODAY, false, work);
  assert.equal(after.done, before.done + 50);
  assert.equal(after.progress + after.overdue, before.progress + before.overdue - 50);
  assert.equal(K.taskCountsOf(b, "2026-12-01", TODAY, work).completed, after.done);
  assert.deepEqual(K.taskStatesOf(b, "2026-11-01", "2026-11-30", false, work), K.taskStatesOf(b, "2026-11-01", "2026-11-30", false), "last month doesn't move");
});

test("D11 someone removed no longer holds a designation, a team or a leave approval", () => {
  const base = L.leaveRequestsOf(TODAY).find((r) => r.manager && r.requestedOn === TODAY) ?? L.leaveRequestsOf(TODAY).find((r) => r.manager);
  const w = PA.worldOf({ ...EMPTY, left: { [base.manager]: addDays(base.requestedOn, -1) } });
  assert.notEqual(L.leaveRequestsOf(TODAY, w).find((r) => r.id === base.id).manager, base.manager);
  assert.ok(S.staffOn(TODAY, w).teams.every((t) => t.manager !== base.manager));
});

test("D12 a hired member keeps their crafts, e-mail, permissions, payout method and papers", () => {
  const h = hire({ email: "ash@example.com", permissions: ["Reports"], payout: { ...M.sampleCandidatesOf(TODAY)[0].payout, method: "paypal" } });
  const m = S.staffOn(TODAY, PA.worldOf(h.store)).byId.get(h.id);
  assert.deepEqual([...m.crafts], ["pcb", "code"]);
  assert.equal(m.email, "ash@example.com");
  assert.equal(S.staffOn(TODAY, PA.worldOf(h.store)).teams.find((t) => t.id === m.team).craft, "pcb");
  assert.deepEqual(h.members.permissions[h.id], ["Reports"]);
  assert.equal(h.members.edits[h.id].payout, "paypal");
  const p = A.staffPersonOf(m, h.members.edits[h.id]);
  assert.equal(p.trial, true);
  assert.deepEqual(p.ticks, { ip: h.c.papers.ip, dpa: h.c.papers.dataProcessing, sla: h.c.papers.serviceLevel });
});

test("D13 a sample new member's joining day never moves", () => {
  const now = M.sampleCandidatesOf(TODAY);
  const later = M.sampleCandidatesOf("2027-01-15");
  assert.deepEqual(now, later);
  assert.equal(now.length, M.SAMPLE_CANDIDATE_COUNT);
  for (const c of M.sampleCandidatesOf("2026-12-15")) assert.ok(c.invitedAt < at("2026-12-16", 0));
});

test("D14 someone still to join isn't counted as working, and no copy is signed in the future", () => {
  const h = hire({ joining: "2027-01-10" });
  const row = PA.employeeRowsOf(h.store, TODAY).find((x) => x.employee.id === h.id);
  assert.equal(row.status, "joining");
  const people = S.staffOn(TODAY, PA.worldOf(h.store)).members.map((m) => A.staffPersonOf(m, h.members.edits[m.id]));
  for (const r of A.SAMPLE_REQUIREMENTS) for (const x of A.holdingsOf(r, people, A.SAMPLE_REQUIREMENTS, TODAY)) assert.ok(!x.signedOn || x.signedOn <= TODAY, `${r.id} ${x.person.id}`);
});

test("D15 an Admin's permissions are the side menu's pages", () => {
  const nav = src("components/admin/nav.ts");
  const body = nav.slice(nav.indexOf("export const ADMIN_NAV:"), nav.indexOf("export const ADMIN_NAV_LABELS"));
  assert.ok(body.includes("Withdraw Request"));
  const groups = M.adminPermissionsOf([
    { label: "Finance", children: [{ label: "Journal" }, { label: "Payroll", children: [{ label: "Employee Salaries" }] }] },
    { label: "Email" },
  ]);
  assert.deepEqual(groups[0], { label: "Finance Permission", items: [{ name: "Finance", children: ["Journal"] }, { name: "Payroll", children: ["Employee Salaries"] }] });
  assert.deepEqual(ML.keptPermissions(["Email Permission › Email", "Old › Page"], "admin", groups), ["Email Permission › Email"]);
  assert.match(src("components/admin/members/list/permissions-panel.tsx"), /adminPermissionsOf\(ADMIN_NAV\.flat\(\)\)/);
});

test("D16 a designation added in Payroll has its pay band on Career", () => {
  const role = { name: "Drone Engineer", department: "Research", level: "mid", band: [600, 800], group: P.ADMIN, added: true };
  const w = PA.worldOf({ ...EMPTY, roles: [role] });
  assert.equal(C.payrollBandOf("Drone Engineer", w.roles), "$7,200-$9,600 a year on Payroll");
});

test("D18 nothing in the samples happens before launch or before the person joined", () => {
  const joined = new Map(P.EMPLOYEES.map((e) => [e.id, e.joined]));
  for (const r of L.leaveRequestsOf(TODAY)) {
    assert.ok(r.requestedOn >= LAUNCH && r.requestedOn >= joined.get(r.member), r.id);
    if (r.manager) assert.ok(joined.get(r.manager) <= r.requestedOn, `${r.id} ${r.manager}`);
  }
  const b = K.workBookOf(TODAY);
  for (const t of b.tasks) assert.ok(joined.get(t.createdBy) <= t.createdOn && t.createdOn >= LAUNCH, t.id);
  for (const p of b.projects) if (p.createdOn <= TODAY) assert.ok(joined.get(p.createdBy) <= p.createdOn && p.createdOn >= LAUNCH, p.id);
  for (const t of b.teams) assert.ok(t.createdOn >= LAUNCH, t.id);
  for (const r of A.SAMPLE_REQUIREMENTS) for (const v of r.versions) if (joined.has(v.by) && v.publishedOn) assert.ok(joined.get(v.by) <= v.publishedOn, `${r.id} v${v.n}`);
  // The half and late days fit in the days worked, and nobody takes more paid leave than the year allows.
  const taken = new Map();
  for (const e of P.EMPLOYEES)
    for (const m of ["2025-06", "2025-12", "2026-11"]) {
      const s = P.slipOf(e, m, P.BASE_WORLD);
      if (s) assert.equal(W.monthTotalsOf(e.id, m).worked, s.days.workedHours * 60, `${e.id} ${m}`);
    }
  for (const r of L.leaveRequestsOf(TODAY)) if (r.status === "approved" && (r.kind === "sick" || r.kind === "casual")) taken.set(`${r.member}|${r.kind}|${r.from.slice(0, 4)}`, (taken.get(`${r.member}|${r.kind}|${r.from.slice(0, 4)}`) ?? 0) + r.days);
  for (const [k, n] of taken) assert.ok(n <= L.ALLOWANCE[k.split("|")[1]], `${k} ${n}`);
});

test("D-S1 today's minutes on a task are the ones tracked so far", () => {
  const b = K.workBookOf(TODAY);
  const id = b.members.find((m) => W.workDayOf(m.id, TODAY)?.kind === "full").id;
  const soFar = W.soFarOf(W.workDayOf(id, TODAY), 12 * 60);
  assert.equal(K.timeSheetOf(b, soFar).reduce((a, x) => a + x.minutes, 0), soFar.worked);
});
