// Super Admin › Members Manage › Analytics (/admin/members) and Time & Activity (/admin/members/time, list +
// member view), Figma Super Admin V2 "Members Manage". Source guards for every Figma word, column and menu row,
// the panel parts each page draws with, and the rules the figures rest on (read back from lib/admin).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const W = await import("../../.tmp-test/lib/admin/work-day.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const A = "components/admin/members/analytics";
const T = "components/admin/members/time";
const FILES = [`${A}/analytics-page.tsx`, `${A}/figures.ts`, `${A}/card-table.tsx`, `${T}/time-page.tsx`, `${T}/member-view.tsx`, `${T}/parts.tsx`, `${T}/rows.ts`, `${T}/tracked.ts`];
const all = FILES.map(src).join("\n");
const analytics = src(`${A}/analytics-page.tsx`) + src(`${A}/figures.ts`);
const time = src(`${T}/time-page.tsx`) + src(`${T}/rows.ts`) + src(`${T}/parts.tsx`);
const member = src(`${T}/member-view.tsx`);

test("MT-1 both routes exist and draw their page", () => {
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/members/page.tsx", import.meta.url)));
  assert.match(src("app/(admin)/admin/members/page.tsx"), /AnalyticsPage/);
  assert.match(src("app/(admin)/admin/members/time/page.tsx"), /TimePage/);
});

test("MT-2 Analytics has every Figma card and column", () => {
  for (const w of [
    "Total hours",
    "Total Task Created",
    "Total Task Completed",
    "Total Employee",
    "Top 5 members Based on Time log",
    "Top 5 members Based on Activity",
    "Employee Activity Report",
    "Active Time",
    "Neutral Time",
    "Idle Time",
    "Inactive Time",
    "Top Assigned Task",
    "Ongoing Task",
    "Underperforming Employee",
    "Department",
    "Avg. Daily Hr. Working",
    "Avg. Monthly Hr. Working",
    "Upcoming Increment",
    "Join Date",
    "Recent Joining",
  ])
    assert.ok(analytics.includes(w), w);
});

test("MT-3 Time & Activity has every Figma column, control and menu row", () => {
  for (const w of [
    "Time & Activity",
    "Members",
    "Time Worked",
    "Check In",
    "Check Out",
    "Idle Time",
    "Average Activity",
    "Active Time",
    "Neutral Time",
    "Search by employee name",
    "Sort By",
    "New to Old",
    "Old to New",
    "High to Low",
    "Low to High",
  ])
    assert.ok(time.includes(w), w);
  for (const w of ["Members Name", "View Profile", "Activity", "Daily", "Weekly", "Monthly", "Yearly", "Used Apps & Website", "Clock In & Summary"]) assert.ok(member.includes(w), w);
});

test("MT-4 built from the panel's parts: one period, charts, tables, badges", () => {
  assert.match(analytics, /DashboardHeader/);
  assert.match(analytics, /usePeriodInAddress/);
  assert.match(analytics, /StatCards/);
  assert.match(analytics, /BarChart/);
  assert.match(analytics, /ShareBar/);
  assert.doesNotMatch(analytics, /<(Pie|Donut)|PieChart|DonutChart/, "pies become split bars");
  assert.match(time, /PeriodPill/);
  assert.match(time, /DataTable/);
  assert.match(time, /Pager/);
  assert.match(time, /StateCard/);
  assert.match(time, /Clear filters/);
  assert.match(member, /ShareBar/);
  assert.match(member, /BarChart/);
  assert.match(all, /Badge/);
  assert.match(all, /Avatar/);
});

test("MT-5 DS values only: no hex, no font-normal, md/xl breakpoints only", () => {
  assert.doesNotMatch(all, /#[0-9a-fA-F]{3,8}\b(?!\})/, "no hex colours");
  assert.doesNotMatch(all, /\bfont-normal\b/);
  assert.doesNotMatch(all, /\b(sm|lg|2xl):[a-z]/, "md and xl breakpoints only");
  assert.doesNotMatch(all, /shadow-dropdown|bg-gradient|backdrop-blur/);
});

test("MT-6 the activity bands are the brief's: 60 and up good, 30–59 fair, under 30 low", () => {
  const parts = src(`${T}/parts.tsx`);
  assert.match(parts, /60% and up is good, 30–59% fair, under 30% low/);
  assert.match(parts, />= 60/);
  assert.match(parts, />= 30/);
});

test("MT-7 a day's tracked parts never pass the office hours, so the report's shares add to 100", () => {
  for (const d of ["2025-03-03", "2025-09-15", "2026-06-08", "2026-12-14", "2026-12-17"]) {
    const t = W.dayTotalsOf(d);
    if (!t.office) continue;
    assert.ok(t.active + t.neutral + t.idle <= t.office, d);
    const inactive = t.office - (t.active + t.neutral + t.idle);
    const sum = [t.active, t.neutral, t.idle, inactive].reduce((a, b) => a + b, 0);
    assert.equal(sum, t.office, d);
  }
});

test("MT-8 a day's work adds up: worked = active + neutral + idle", () => {
  for (const id of ["EMP-0001", "EMP-0042", "EMP-0180"])
    for (const d of ["2026-12-14", "2026-12-15", "2026-12-17"]) {
      const w = W.workDayOf(id, d);
      if (!w) continue;
      assert.equal(w.active + w.neutral + w.idle, w.worked, `${id} ${d}`);
    }
});
