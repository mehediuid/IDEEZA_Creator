// Super Admin › Members Manage › Leave Request (Figma 1542:573471) and Settings (Figma 1595:74375): the leave
// list's rows, search and filters, the balance words, the custom values' checks, a member's own settings,
// the next work anniversary, and the pages drawn from the panel's own parts with the Figma's words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const L = await import("../../.tmp-test/lib/admin/members-leave-settings.js");
const SL = await import("../../.tmp-test/lib/admin/staff-leave.js");
const ST = await import("../../.tmp-test/lib/admin/staff-tracking.js");
const S = await import("../../.tmp-test/lib/admin/staff.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
/** The code without its comments (the header comments name the Figma's own typos). */
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const TODAY = "2026-12-18";
const all = SL.leaveRequestsOf(TODAY);
const staff = S.staffOn(TODAY);

test("LVS-1 rows: the admin's decisions on top, deleted requests gone, every row has its person", () => {
  const first = all[0];
  let store = SL.decided(SL.EMPTY_LEAVE, first.id, "rejected", 1);
  store = SL.withoutRequest(store, all[1].id);
  const rows = L.leaveRowsOf(all, store, staff.byId);
  assert.equal(rows.length, all.length - 1);
  assert.equal(rows[0].status, "rejected");
  assert.ok(!rows.some((x) => x.r.id === all[1].id));
  assert.ok(rows.every((x) => x.member), "every request is someone's on the staff");
});

test("LVS-2 search and the three one-choice filters combine", () => {
  const rows = L.leaveRowsOf(all, SL.EMPTY_LEAVE, staff.byId);
  const sick = L.filterLeave(rows, { ...L.NO_LEAVE_FILTERS, kind: "sick" });
  assert.ok(sick.length > 0 && sick.every((x) => x.r.kind === "sick"));
  const pend = L.filterLeave(rows, { ...L.NO_LEAVE_FILTERS, status: "pending", role: "technician" });
  assert.ok(pend.every((x) => x.status === "pending" && x.member.roleType === "technician"));
  const who = rows[0].member.name;
  const found = L.filterLeave(rows, { ...L.NO_LEAVE_FILTERS, q: who.split(" ")[0].toLowerCase() });
  assert.ok(found.some((x) => x.member.name === who));
  assert.equal(L.filterLeave(rows, { ...L.NO_LEAVE_FILTERS, q: "zzzz-nobody" }).length, 0);
  assert.equal(L.isLeaveFiltered(L.NO_LEAVE_FILTERS), false);
  assert.equal(L.isLeaveFiltered({ ...L.NO_LEAVE_FILTERS, role: "admin" }), true);
  const counts = L.leaveCountsOf(rows);
  assert.equal(counts.pending + counts.approved + counts.rejected, rows.length);
});

test("LVS-3 Available + Expense leave add up to the year's allowance; unpaid has none", () => {
  const sick = all.find((r) => r.kind === "sick" && SL.ALLOWANCE.sick);
  const b = L.leaveBalanceOf(all, SL.EMPTY_LEAVE, sick);
  assert.equal(b.left, Math.max(0, SL.ALLOWANCE.sick - b.used));
  const unpaid = all.find((r) => r.kind === "unpaid");
  if (unpaid) assert.equal(L.leaveBalanceOf(all, SL.EMPTY_LEAVE, unpaid).left, null);
  assert.equal(L.daysWords(4), "4 Days");
  assert.equal(L.daysWords(1), "1 Day");
  assert.equal(L.daysWords(0.5), "Half a day");
  assert.equal(L.dayCountWords(10.5), "10.5");
  assert.equal(L.dayCountWords(13), "13");
});

test("LVS-4 the next work anniversary is after today (29 February on the 28th)", () => {
  assert.equal(L.nextAnniversaryOf("2025-03-12", "2026-12-18"), "2027-03-12");
  assert.equal(L.nextAnniversaryOf("2025-12-30", "2026-12-18"), "2026-12-30");
  assert.equal(L.nextAnniversaryOf("2024-02-29", "2026-12-18"), "2027-02-28");
  assert.equal(L.nextAnniversaryOf("2026-12-18", "2026-12-18"), "2027-12-18");
});

test("LVS-5 custom hours and frequency: whole numbers in range, at most one screenshot a minute", () => {
  assert.equal(L.hoursProblemOf("", "daily"), "Type the hours.");
  assert.ok(L.hoursProblemOf("7.5", "daily"));
  assert.ok(L.hoursProblemOf("25", "daily"));
  assert.equal(L.hoursProblemOf("24", "daily"), null);
  assert.equal(L.hoursProblemOf("168", "weekly"), null);
  assert.ok(L.hoursProblemOf("169", "weekly"));
  assert.ok(L.hoursProblemOf("0", "weekly"));
  assert.deepEqual(L.frequencyProblemOf("10", 10), { shots: null, interval: null });
  assert.ok(L.frequencyProblemOf("11", 10).shots);
  assert.ok(L.frequencyProblemOf("3", null).interval);
  assert.ok(L.frequencyProblemOf("", 60).shots);
  assert.deepEqual(L.frequencyOf(" 4 ", 30), { shots: 4, minutes: 30 });
  assert.equal(ST.frequencyWords(L.frequencyOf("4", 30)), "4 Shots/ 30 Minutes");
});

test("LVS-6 a member's own settings: from the day set, the rest following the organization", () => {
  let s = ST.EMPTY_TRACKING;
  assert.equal(L.ownSettingsOf(s, "EMP-0001", TODAY), null);
  s = ST.withMemberSettings(s, "EMP-0001", TODAY, { tracking: false, dailyMin: 9 });
  assert.deepEqual(L.ownSettingsOf(s, "EMP-0001", TODAY), { tracking: false, dailyMin: 9 });
  assert.equal(L.ownSettingsOf(s, "EMP-0001", "2026-12-17"), null, "the days before keep what was set then");
  const on = ST.memberSettingsOn(s, "EMP-0001", TODAY);
  assert.equal(on.dailyMin, 9);
  assert.equal(on.weeklyMin, ST.DEFAULT_SETTINGS.weeklyMin);
});

// ── The pages ────────────────────────────────────────────────────────────────

const LEAVE = ["components/admin/members/leave/leave-page.tsx", "components/admin/members/leave/leave-parts.tsx", "components/admin/members/leave/leave-details.tsx"];
const SETTINGS = [
  "components/admin/members/settings/settings-home.tsx",
  "components/admin/members/settings/activity-setting.tsx",
  "components/admin/members/settings/setting-parts.tsx",
  "components/admin/members/settings/tracking-list.tsx",
  "components/admin/members/settings/member-settings.tsx",
  "components/admin/members/settings/staff-actions.tsx",
  "components/admin/members/settings/presence.tsx",
];
const ROUTES = [
  "app/(admin)/admin/members/leave/page.tsx",
  "app/(admin)/admin/members/settings/page.tsx",
  "app/(admin)/admin/members/settings/activity/page.tsx",
  "app/(admin)/admin/members/settings/tracking/page.tsx",
  "app/(admin)/admin/members/settings/tracking/[memberId]/page.tsx",
];

test("LVS-7 Leave Request carries the Figma's words, columns, filters and menus", () => {
  const page = LEAVE.map(src).join("\n");
  for (const w of [
    "Leave Request",
    "Search by employee name",
    "Employee Name",
    "Role type",
    "Leave type",
    "Attachment",
    "Available leave",
    "Expense leave",
    "Leave Date",
    "Status",
    "Approve",
    "Reject",
    "View Details",
    "Delete",
    "Leave Request Details",
    "Role Type",
    "Leave Type",
    "Available Leave",
    "Total Leave Day",
    "Leave Reason",
    "Attachment :",
    "Delete Leave Request?",
    "Reject Leave Request?",
    "Yes, Delete",
    "Yes, Reject",
    "Sample document",
  ])
    assert.ok(page.includes(w), w);
  const words = code(page);
  assert.ok(!words.includes("Rejected Leave Request?") && !words.includes("Are your sure") && !words.includes("Total Expense"));
  assert.ok(src("components/admin/members/leave/leave-page.tsx").includes("PAGE_SIZE = 14"));
  for (const part of ["DataTable", "FilterMenu", "SearchInput", "StateCard", "Skeleton", "NoMatch", "ConfirmDialog", "ModalFrame", "usePostToast", "useHoverTip", "decisionHoldOf"])
    assert.ok(page.includes(part), part);
});

test("LVS-8 Settings carries every Figma row and menu, Idle Time as radios, no Tacking card", () => {
  const page = SETTINGS.map(src).join("\n");
  for (const w of [
    "Setting",
    "Activity Setting",
    "Customize settings and activity",
    "Tracking Individual Member",
    "Track Individual Member",
    "Activity Requirement",
    "Daily Minimum Requirement",
    "Weekly Minimum Requirement",
    "Screenshot Tracking",
    "Screenshot Frequency",
    "Screenshot Blur",
    "Delete Screenshot",
    "Request permission for Instant screenshot request",
    "Show screenshot Notification",
    "Control tracking apps for whole organization",
    "Control tracking URLs for whole organization",
    "Idle Time",
    "Set Custom Daily Requirement",
    "Set Custom Weekly Requirement",
    "Time Requirement (Required)",
    "Set Time",
    "Set Custom Screenshot Frequency",
    "No of Screenshot (Required)",
    "Time Interval (Required)",
    "Set time interval",
    "Set Frequency",
    "Search by Member Name",
    "Member Name",
    "Control tracking Status",
    "Action",
    "Activate Employee",
    "Deactivate Employee",
    "Settings",
    "Delete Employee",
    "Control Tracking",
    "App Tracker",
    "Joining Date",
    "Current Status",
    "Next promotion Date",
    "Added By",
    "Department",
    "Location",
    "Email",
  ])
    assert.ok(page.includes(w), w);
  const words = code(page);
  assert.ok(!words.includes("Tacking") && !words.includes("Staus") && !words.includes("aps for"));
  assert.ok(src("components/admin/members/settings/activity-setting.tsx").includes("RadioRow"), "Idle Time is one choice: radios");
  for (const part of ["Toggle", "Menu", "withOrgSettings", "withMemberSettings", "withDeactivated", "withActivated", "withDeleted", "usePostToast", "Breadcrumb"])
    assert.ok(page.includes(part), part);
  assert.ok(src("components/admin/members/settings/staff-actions.tsx").includes("left: { ...s.left, [m.id]: today }"), "Delete ends their Payroll today");
});

test("LVS-9 panel parts only: no hand-drawn tables, no hex colours, font-regular, md/xl breakpoints only", () => {
  for (const p of [...LEAVE, ...SETTINGS, ...ROUTES]) {
    assert.ok(existsSync(new URL(`../../src/${p}`, import.meta.url)), p);
    const s = src(p);
    assert.ok(!/<table\b/.test(s), `${p}: tables are the DataTable`);
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(s.replace(/#[a-z]/g, "")), `${p}: no hex colours`);
    assert.ok(!s.includes("font-normal"), `${p}: font-regular`);
    assert.ok(!/\b(sm|lg|2xl):[a-z-]/.test(s.replace(/max-md:|md:|xl:/g, "")), `${p}: md and xl only`);
  }
});
