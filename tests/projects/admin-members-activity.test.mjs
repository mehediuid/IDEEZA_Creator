// Super Admin › Members Manage: one member's Profile Details, Activity Calendar View, Activity Details
// (Screen Tracker · Time Sheet · App & URL · Task List · Activity), Live Activity and Apps & URL (Figma Super
// Admin V2 › Members frames 11–19, Live Activity 11611:5515, Apps & URL 11611:34000). The days are
// work-day.ts's (in step with Payroll); the rules here are lib/admin/member-activity.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const B = "../../.tmp-test/lib/admin/";
const A = await import(`${B}member-activity.js`);
const W = await import(`${B}work-day.js`);
const T = await import(`${B}staff-tracking.js`);
const S = await import(`${B}staff.js`);
const D = await import("../../.tmp-test/lib/blog/date-range.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-21";
const NOON = 12 * 60;
const E = T.EMPTY_TRACKING;
const staff = S.staffOn(TODAY).members.filter((m) => !m.left || m.left >= TODAY);
const someone = staff.find((m) => W.workDayOf(m.id, "2026-12-17") && m.joined < "2026-01-01");

test("ACT-1 a tracked day: none ahead, today only so far, none while the member's tracking is off", () => {
  assert.equal(A.trackedDayOf(E, someone.id, "2026-12-22", TODAY, NOON), null);
  const full = W.workDayOf(someone.id, "2026-12-17");
  assert.deepEqual(A.trackedDayOf(E, someone.id, "2026-12-17", TODAY, NOON), full);
  const off = T.withMemberSettings(E, someone.id, "2026-12-15", { tracking: false });
  assert.equal(A.trackedDayOf(off, someone.id, "2026-12-17", TODAY, NOON), null);
  assert.match(A.noWorkWordsOf(off, someone, "2026-12-17", TODAY, String), /Tracking was off/);
  // Today: never more than the whole day, and nothing before clock in.
  for (const m of staff.slice(0, 60)) {
    const w = W.workDayOf(m.id, TODAY);
    if (!w) continue;
    assert.equal(A.trackedDayOf(E, m.id, TODAY, TODAY, w.clockIn), null, m.id);
    const now = A.trackedDayOf(E, m.id, TODAY, TODAY, NOON);
    if (now) assert.ok(now.worked <= w.worked && now.active + now.neutral + now.idle === now.worked, m.id);
  }
});

test("ACT-2 why a day has nothing: weekend, holiday, leave, before they joined", () => {
  // 2026-12-18 is a Friday (Payroll's weekend is Friday and Saturday).
  assert.equal(A.noWorkWordsOf(E, someone, "2026-12-18", TODAY, String), "Weekend.");
  assert.match(A.noWorkWordsOf(E, someone, "2026-12-16", TODAY, String), /public holiday/);
  assert.match(A.noWorkWordsOf(E, { ...someone, joined: "2026-12-20" }, "2026-12-17", TODAY, String), /joined on 2026-12-20/);
  let leave = 0;
  for (const m of staff.slice(0, 200))
    for (let d = "2026-11-01"; d <= "2026-11-30"; d = D.addDays(d, 1))
      if (W.dayPlanOf(m.id, d)?.kind === "leave") {
        assert.match(A.noWorkWordsOf(E, m, d, TODAY, String), /^On .*Leave\.$/i, `${m.id} ${d}`);
        assert.equal(A.calendarDayOf(E, m, d, TODAY, NOON).kind, "leave");
        leave += 1;
      }
  assert.ok(leave > 0);
});

test("ACT-3 the profile's numbers add up from the days", () => {
  const days = A.lastTrackedDaysOf(E, someone.id, someone.joined, TODAY, NOON, 5);
  assert.equal(days.length, 5);
  for (let i = 1; i < days.length; i++) assert.ok(days[i - 1].day > days[i].day);
  const w = A.weekStatsOf(E, someone.id, someone.joined, TODAY, NOON);
  const monday = D.weekStart(TODAY);
  assert.equal(w.thisWeek, A.trackedBetween(E, someone.id, monday, TODAY, TODAY, NOON).worked);
  assert.equal(w.lastWeek, A.trackedBetween(E, someone.id, D.addDays(monday, -7), D.addDays(monday, -1), TODAY, NOON).worked);
  assert.equal(A.changeOf(120, 100), 20);
  assert.equal(A.changeOf(80, 100), -20);
  assert.equal(A.changeOf(5, 0), null);
  assert.equal(A.changeWords(-16), "\u221216%");
  assert.equal(A.nextAnniversaryOf("2024-03-05", TODAY), "2027-03-05");
  assert.equal(A.nextAnniversaryOf("2025-12-30", TODAY), "2026-12-30");
  assert.equal(A.nextAnniversaryOf("2024-02-29", TODAY), "2027-02-28");
});

test("ACT-4 the calendar's colours follow the member's daily minimum", () => {
  let met = 0;
  let under = 0;
  for (let d = "2026-11-01"; d <= "2026-11-30"; d = D.addDays(d, 1)) {
    const c = A.calendarDayOf(E, someone, d, TODAY, NOON);
    const w = W.workDayOf(someone.id, d);
    if (!w) {
      assert.ok(c.kind === "off" || c.kind === "leave", d);
      continue;
    }
    assert.equal(c.minutes, w.worked, d);
    if (w.kind === "half") assert.equal(c.kind, "half", d);
    else assert.equal(c.kind, w.worked >= 7 * 60 ? "met" : "under", d);
    if (c.kind === "met") met += 1;
    if (c.kind === "under") under += 1;
  }
  assert.ok(met > 0);
  // A higher minimum turns met days into under ones.
  const strict = T.withMemberSettings(E, someone.id, "2026-01-01", { tracking: true, dailyMin: 12 });
  for (let d = "2026-11-01"; d <= "2026-11-30"; d = D.addDays(d, 1)) assert.notEqual(A.calendarDayOf(strict, someone, d, TODAY, NOON).kind, "met", d);
  assert.ok(met + under > 15);
});

test("ACT-5 screenshots: 2-hour groups of 30-minute slots, deleted ones out, none while screenshots are off", () => {
  const d = W.workDayOf(someone.id, "2026-12-17");
  const slots = A.shotSlotsOf(E, d);
  assert.equal(slots.length, W.slotsOf(d).length);
  const groups = A.trackerGroupsOf(slots);
  for (const g of groups) {
    assert.equal(g.to - g.from, 120);
    for (const x of g.slots) assert.ok(x.slot.from >= g.from && x.slot.from < g.to);
  }
  assert.equal(groups.flatMap((g) => g.slots).length, slots.length);
  const all = A.shotsSummaryOf(d, slots);
  assert.equal(
    all.count,
    slots.reduce((a, x) => a + x.shots, 0),
  );
  assert.ok(all.last >= d.clockIn && all.last <= d.clockOut);
  const first = slots.find((x) => x.shots > 0);
  const gone = T.withoutShot(E, first.key);
  const after = A.shotSlotsOf(gone, d);
  assert.equal(after.find((x) => x.key === first.key).deleted, true);
  assert.equal(A.shotsSummaryOf(d, after).count, all.count - first.shots);
  assert.equal(A.shotSlotsOf(T.withShot(gone, first.key), d).find((x) => x.key === first.key).deleted, false);
  const off = T.withOrgSettings(E, "2026-01-01", { ...T.DEFAULT_SETTINGS, screenshots: false });
  assert.equal(A.shotsSummaryOf(d, A.shotSlotsOf(off, d)).count, 0);
  assert.equal(A.shotsWords(1), "1 screenshot");
});

test("ACT-6 activity bars and task ages", () => {
  assert.equal(A.activityToneOf(60), "success");
  assert.equal(A.activityToneOf(59), "warning");
  assert.equal(A.activityToneOf(30), "warning");
  assert.equal(A.activityToneOf(29), "error");
  assert.equal(A.ageGroupOf(TODAY, TODAY), "today");
  assert.equal(A.ageGroupOf("2026-12-15", TODAY), "week");
  assert.equal(A.ageGroupOf("2026-12-14", TODAY), "month");
  assert.equal(A.ageGroupOf("2026-11-21", TODAY), "older");
  assert.equal(A.lastMovedOf({ createdOn: "2026-12-01", started: "2026-12-05", finished: "2026-12-30" }, TODAY), "2026-12-05");
  assert.equal(A.lastMovedOf({ createdOn: "2026-12-01", started: "2026-12-05", finished: "2026-12-10" }, TODAY), "2026-12-10");
});

const DIR = "components/admin/members/";
const FILES = [
  "member/member-parts.tsx",
  "member/profile-page.tsx",
  "member/calendar-page.tsx",
  "activity/activity-page.tsx",
  "activity/screen-tracker.tsx",
  "activity/time-sheet.tsx",
  "activity/task-rows.tsx",
  "live/live-page.tsx",
  "live/live-details.tsx",
  "apps/apps-page.tsx",
  "apps/member-apps-page.tsx",
];

test("ACT-7 the Figma's words, columns and menus are on the pages", () => {
  const profile = src(`${DIR}member/profile-page.tsx`);
  for (const w of [
    "Members List",
    "Profile Details",
    "Joining Date",
    "Current Status",
    "Next promotion Date",
    "Added By",
    "Documents",
    "Department",
    "Location",
    "Email",
    "Paid by",
    "Net Salary",
    "Payment Method",
    "Last 5 days Activity",
    "View All",
    "Date",
    "Clock In",
    "Clock Out",
    "Time Worked",
    "Idle Time",
    "Average Activity",
    "Neutral time",
    "App & URL",
    "Total hours",
    "Last week",
    "This week",
    "Total task",
  ])
    assert.ok(profile.includes(w), w);
  const parts = src(`${DIR}member/member-parts.tsx`);
  for (const w of [
    "Screen Tracker",
    "Time Sheet",
    "App & URL",
    "Task List",
    "Activity",
    "Total Time",
    "Active Time",
    "Neutral Time",
    "Idle Time",
    "Apps",
    "URLs",
  ])
    assert.ok(parts.includes(`"${w}"`), w);
  assert.ok(src(`${DIR}member/calendar-page.tsx`).includes('"Activity Calendar View"'));
  const sheet = src(`${DIR}activity/time-sheet.tsx`);
  for (const w of ["Start Time", "End Time", "Total Hours"]) assert.ok(sheet.includes(`"${w}"`), w);
  const tasks = src(`${DIR}activity/task-rows.tsx`);
  for (const w of ["Today's Tasks", "New to Old", "Old to New", "All Time", "Priority"]) assert.ok(tasks.includes(w), w);
  const live = src(`${DIR}live/live-page.tsx`);
  for (const w of [
    "Live Activity",
    "Search by member",
    "Members",
    "Task Name",
    "Active Time",
    "Idle Time",
    "Priority",
    "Latest Start Time",
    "Last Screenshot Taken",
    "View Details",
    "View profile",
  ])
    assert.ok(live.includes(`"${w}"`), w);
  const details = src(`${DIR}live/live-details.tsx`);
  for (const w of ["Live Activity Details", "Details", "Check In", "Check Out"]) assert.ok(details.includes(`"${w}"`), w);
  const apps = src(`${DIR}apps/apps-page.tsx`);
  for (const w of ["Members List", "Search by name", "ID", "Name", "Start Time", "End Time", "Total Time"]) assert.ok(apps.includes(`"${w}"`), w);
  const mine = src(`${DIR}apps/member-apps-page.tsx`);
  for (const w of ["Apps & URL", "Search by assignee", "Total Time :"]) assert.ok(mine.includes(w), w);
});

test("ACT-8 panel parts and DS values only", () => {
  for (const f of FILES) {
    const s = src(`${DIR}${f}`);
    assert.doesNotMatch(s, /font-normal/, f);
    assert.doesNotMatch(s, /#[0-9a-fA-F]{3,8}\b(?![^"]*\?)/, f);
    assert.doesNotMatch(s, /\b(sm|lg|2xl):[a-z-]/, f);
    if (!/calendar|member-parts/.test(f)) assert.doesNotMatch(s, /<table/, f);
    assert.doesNotMatch(s, /\bgradient\b|backdrop-blur/, f);
  }
  for (const f of ["member/profile-page.tsx", "live/live-page.tsx", "apps/apps-page.tsx"]) assert.match(src(`${DIR}${f}`), /DataTable/, f);
  assert.match(src(`${DIR}live/live-page.tsx`), /LIVE_PER_PAGE = 14/);
  assert.match(src(`${DIR}activity/screen-tracker.tsx`), /withoutShot[\s\S]*withShot/);
  assert.match(src(`${DIR}activity/screen-tracker.tsx`), /usePostToast/);
});
