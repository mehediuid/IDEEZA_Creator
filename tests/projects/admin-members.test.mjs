// Super Admin › Members Manage (Figma Super Admin V2 › Members Manage: Analytics 1763:71347, Members
// 15554:127610, Teams 1512:51179, Tasks 12988:41604, Projects 1570:32671, Live Activity 11611:5515, Time &
// Activity 11611:19731, Apps & URL 11611:34000, Leave 1542:573471, Settings 1595:74375). The staff are
// Finance › Payroll's people: the hours they tracked are the payslip's, the leave they took is the payslip's
// leave, and someone hired or removed here is hired or removed on Payroll.
import { test } from "node:test";
import assert from "node:assert/strict";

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

const TODAY = "2026-12-21";
const MONTH = "2026-11";

test("MEM-1 the hours tracked in a month are the payslip's hours, for everyone", () => {
  let checked = 0;
  for (const e of P.EMPLOYEES) {
    const slip = P.slipOf(e, MONTH, P.BASE_WORLD);
    if (!slip) continue;
    const t = W.monthTotalsOf(e.id, MONTH);
    assert.equal(t.worked, slip.days.workedHours * 60, e.id);
    assert.equal(t.days, slip.days.present, e.id);
    checked += 1;
  }
  assert.ok(checked > 250);
});

test("MEM-2 a month's leave, half days and late days are placed on the payslip's days", () => {
  for (const e of P.EMPLOYEES.slice(0, 120)) {
    const draw = P.monthDrawOf(e, MONTH);
    if (!draw) continue;
    const plan = [...W.monthPlanOf(e.id, MONTH).values()];
    const count = (f) => plan.filter(f).length;
    assert.equal(plan.length, draw.working);
    assert.equal(count((p) => p.kind === "leave" && p.leave !== "unpaid"), draw.paidLeave);
    assert.equal(count((p) => p.kind === "leave" && p.leave === "unpaid"), draw.unpaidLeave);
    assert.equal(count((p) => p.kind === "half"), draw.half);
    assert.equal(count((p) => p.kind === "late"), draw.late);
  }
});

test("MEM-3 a day adds up: active + neutral + idle = worked, slots hold the active minutes, clock fits", () => {
  const id = "EMP-0009";
  for (const day of ["2026-12-01", "2026-12-02", "2026-12-08", "2026-12-17"]) {
    const d = W.workDayOf(id, day);
    if (!d) continue;
    assert.equal(d.active + d.neutral + d.idle, d.worked);
    assert.equal(d.clockOut - d.clockIn - ((d.breakTo ?? 0) - (d.breakFrom ?? 0)), d.worked);
    const slots = W.slotsOf(d);
    assert.equal(slots.reduce((a, s) => a + s.active, 0), d.active);
    assert.equal(slots.reduce((a, s) => a + s.tracked, 0), d.worked);
    assert.ok(slots.every((s) => s.active <= s.tracked));
    const apps = W.appsOf(d, "pcb");
    assert.equal(apps.reduce((a, x) => a + x.minutes, 0), d.worked);
  }
  assert.equal(W.workDayOf(id, "2026-12-18"), null, "a Friday isn't worked");
  assert.equal(W.clockOf(13 * 60 + 5), "01:05 PM");
  assert.equal(W.hoursOf(626), "10h 26m");
});

test("MEM-4 teams: each Super Technician leads a team of their craft; everyone working is in one", () => {
  const s = S.staffOn(TODAY);
  const supers = s.members.filter((m) => m.roleType === "super-technician" && !m.left);
  for (const m of supers) assert.equal(s.teams.filter((t) => t.kind === "craft" && t.manager === m.id).length, 1, m.id);
  for (const t of s.teams) {
    const lead = s.byId.get(t.manager);
    assert.ok(lead);
    // A team whose lead left stays, run by the department's head until a new Super Technician takes it.
    if (t.kind === "craft" && lead.roleType === "super-technician") assert.equal(lead.crafts[0], t.craft);
    else assert.equal(lead.roleType, "admin");
  }
  for (const m of s.members.filter((x) => !x.left)) if (m.department !== "Technical Support" || m.roleType !== "admin") assert.ok(m.team, m.id);
  const sizes = s.teams.filter((t) => t.kind === "craft").map((t) => s.members.filter((m) => m.team === t.id && !m.left).length);
  // Nobody moves when a new team starts, so the older ones are bigger.
  assert.ok(Math.max(...sizes) <= 16 && Math.min(...sizes) >= 4, "no craft team is empty or huge");
});

test("MEM-5 tasks: a day's time sheet is the tracked time, and a finished task's time is its effort", () => {
  const b = K.workBookOf(TODAY);
  assert.ok(b.tasks.length > 10000);
  const id = "EMP-0009";
  for (const day of ["2026-12-01", "2026-12-08", "2026-12-17"]) {
    const d = W.workDayOf(id, day);
    if (!d) continue;
    const blocks = K.timeSheetOf(b, d);
    assert.equal(blocks.reduce((a, x) => a + x.minutes, 0), d.worked);
    assert.ok(blocks.every((x) => x.from >= d.clockIn && x.to <= d.clockOut));
  }
  const done = b.chainOf.get(id).filter((t) => t.finished && t.finished < TODAY);
  for (const t of done.slice(-3)) {
    assert.equal(K.workedOf(b, t), t.effort);
    assert.equal(K.workLogOf(b, t).reduce((a, x) => a + x.minutes, 0), t.effort);
    assert.equal(K.taskStatusOf(t, TODAY), "done");
  }
  const waiting = b.chainOf.get(id).filter((t) => !t.started);
  assert.equal(waiting.length, 1, "one task waits (To Do)");
});

test("MEM-6 approved leave is the payslip's leave; a turned-down request's day was worked", () => {
  const list = L.leaveRequestsOf(TODAY);
  const byMember = new Map();
  for (const r of list) if (r.from.startsWith(MONTH)) byMember.set(r.member, [...(byMember.get(r.member) ?? []), r]);
  let checked = 0;
  for (const [id, rs] of byMember) {
    const e = P.employeeOf(id);
    const draw = P.monthDrawOf(e, MONTH);
    const approved = rs.filter((r) => r.status === "approved");
    const paid = approved.filter((r) => r.kind === "sick" || r.kind === "casual").reduce((a, r) => a + r.days, 0);
    assert.equal(paid, draw.paidLeave, id);
    assert.equal(approved.filter((r) => r.kind === "half").length, draw.half, id);
    for (const r of rs.filter((x) => x.status === "rejected")) assert.ok(W.workDayOf(id, r.from), `${id} worked ${r.from}`);
    checked += 1;
  }
  assert.ok(checked > 30);
  assert.ok(list.some((r) => r.status === "pending"));
  const r = list.find((x) => x.kind === "sick" && x.status === "approved" && x.from.startsWith("2026"));
  const bal = L.balanceOf(list, r, (x) => x.status);
  assert.equal(bal.left, L.ALLOWANCE.sick - bal.used);
});

test("MEM-7 tracking settings count from the day they're made", () => {
  let s = T.EMPTY_TRACKING;
  assert.equal(T.orgSettingsOn(s, TODAY).dailyMin, 7);
  s = T.withOrgSettings(s, "2026-12-10", { ...T.DEFAULT_SETTINGS, dailyMin: 8 });
  assert.equal(T.orgSettingsOn(s, "2026-12-09").dailyMin, 7);
  assert.equal(T.orgSettingsOn(s, TODAY).dailyMin, 8);
  s = T.withMemberSettings(s, "EMP-0009", "2026-12-15", { tracking: false, dailyMin: 6 });
  assert.equal(T.isTrackedOn(s, "EMP-0009", "2026-12-14"), true);
  assert.equal(T.isTrackedOn(s, "EMP-0009", TODAY), false);
  assert.equal(T.memberSettingsOn(s, "EMP-0009", TODAY).dailyMin, 6);
  assert.equal(T.frequencyWords({ shots: 1, minutes: 10 }), "1 Shot/ 10 Minutes");
  assert.equal(T.perTenOf({ shots: 12, minutes: 60 }), 2);
  assert.deepEqual(T.trackingStoreOf(JSON.parse(JSON.stringify(s))), s);
});

test("MEM-8 a new member goes Invited → Onboarding → Pending Review → Approved n/N → Active", () => {
  const start = new Date(`${TODAY}T00:00:00`).getTime();
  const c = { ...M.sampleCandidatesOf(TODAY, start)[0], invitedAt: start + 9 * 3600_000, openedAfter: null, sentAfter: null };
  const at = (min) => c.invitedAt + min * 60_000;
  assert.equal(M.candidateViewOf(c, {}, at(0.5), TODAY).stage, "invited");
  assert.equal(M.candidateViewOf(c, {}, at(2), TODAY).stage, "onboarding");
  const v = M.candidateViewOf(c, {}, at(4), TODAY);
  assert.equal(v.stage, "review");
  assert.equal(v.total, 4);
  let d = { [`${c.id}:agreement`]: { state: "approved", reason: null, at: at(5) }, [`${c.id}:id`]: { state: "rejected", reason: "Too blurry to read.", at: at(5) } };
  let w = M.candidateViewOf(c, d, at(6), TODAY);
  assert.equal(w.stage, "approving");
  assert.equal(M.approvedWords(w), "Approved 1/4");
  assert.equal(w.waitingAgain, true);
  assert.equal(M.candidateViewOf(c, d, at(8), TODAY).papers.id, "submitted", "sent again two minutes later");
  for (const s of ["id", "utility", "photo"]) d = { ...d, [`${c.id}:${s}`]: { state: "approved", reason: null, at: at(9) } };
  assert.equal(M.candidateViewOf(c, d, at(10), TODAY).stage, "active");
  const late = { ...c, joining: "2026-12-01" };
  assert.equal(M.candidateViewOf(late, {}, at(4), TODAY).stage, "expired");
});

test("MEM-9 hiring puts a new member on Payroll from their joining day; removing someone ends their pay", () => {
  const start = new Date(`${TODAY}T00:00:00`).getTime();
  const c = { ...M.sampleCandidatesOf(TODAY, start)[2], salary: { group: "admin", ctc: 1_200_000, basic: 60_000, bonus: 0 } };
  let s = PA.EMPTY_PAYROLL;
  const hire = M.hireOf(c, s.staff.length, PA.worldOf(s).roles, 1);
  assert.equal(hire.employee.id, "EMP-0327");
  s = { ...s, staff: [hire.employee], roles: hire.role ? [hire.role] : [], salaries: [hire.salary] };
  const w = PA.worldOf(PA.payrollStoreOf(JSON.parse(JSON.stringify(s))));
  const e = w.employees.find((x) => x.id === "EMP-0327");
  assert.ok(e);
  const slip = P.slipOf(e, P.monthKeyOf(c.joining), w);
  assert.ok(slip && slip.gross > 0);
  assert.equal(P.payOf(e, P.monthKeyOf(c.joining), w).ctc, 1_200_000);
  assert.equal(M.hireOf({ ...c, paidType: "Hourly" }, 0, [], 1), null, "hourly members aren't on the monthly payroll");
  const gone = PA.worldOf({ ...PA.EMPTY_PAYROLL, left: { "EMP-0009": "2026-12-10" } });
  assert.equal(gone.employees.find((x) => x.id === "EMP-0009").left, "2026-12-10");
  assert.equal(P.slipOf(gone.employees.find((x) => x.id === "EMP-0009"), "2027-01", gone), null);
});

test("MEM-10 forms say what's missing; edits keep the samples' history", () => {
  const f = { firstName: "", lastName: "", country: "", email: "katie", roleType: null, departments: [], employeeType: null, paidType: "Hourly", hourlyRate: "", schedule: null, designation: "", joining: "2026-12-01", papers: { ip: true, dataProcessing: false, serviceLevel: false, trial: null, extra: [] } };
  const p = M.basicProblemsOf(f, TODAY, new Set());
  for (const k of ["firstName", "lastName", "country", "email", "roleType", "departments", "employeeType", "hourlyRate", "schedule", "designation", "joining"]) assert.ok(p[k], k);
  assert.match(M.basicProblemsOf({ ...f, email: "a@ideeza.com" }, TODAY, new Set(["a@ideeza.com"])).email, /has this e-mail/);
  assert.equal(E.teamProblemOf("", null, [], new Set()), "Write the team's name.");
  assert.equal(E.teamProblemOf("PCB Team 1", "EMP-0001", ["EMP-0002"], new Set(["pcb team 1"])), "A team has this name already.");
  assert.equal(E.attachmentProblemOf("a.exe", 10), "Only jpg, png, csv and docx files.");
  let s = E.withTaskEdit(E.EMPTY_WORK, "IDZSP-1", { status: "done" });
  assert.deepEqual(E.workStoreOf(JSON.parse(JSON.stringify(s))), s);
  s = M.withDeleted(M.EMPTY_MEMBERS, "EMP-0009", TODAY);
  assert.deepEqual(M.membersStoreOf(JSON.parse(JSON.stringify(s))), s);
});
