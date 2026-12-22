// Super Admin › Career (Figma Super Admin V2 › "Career", 2054:72355): IDEEZA's own job posts from Payroll's
// designations, the long form's rules, Deactivate / Activate, Delete, the search and four filters, and the
// page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const C = await import("../../.tmp-test/lib/admin/career.js");
const P = await import("../../.tmp-test/lib/admin/payroll.js");
const ST = await import("../../.tmp-test/lib/admin/staff.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-22";
const E = C.EMPTY_CAREER;
const DOC = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Build boards." }] }] };
const FORM = {
  ...C.EMPTY_JOB_FORM,
  title: "Product Designer",
  jobType: "full-time",
  department: "UX Design",
  workModel: "hybrid",
  level: "mid",
  range: "$7,200-$9,840",
  compType: "yearly",
  deadline: "2027-01-31",
  location: "Dhaka Office",
  description: DOC,
  skills: ["Figma"],
};

test("CAR-1 every sample is a Payroll designation at its band for a year, in a Members department", () => {
  const jobs = C.sampleJobsOf(TODAY);
  assert.ok(jobs.length >= 12);
  for (const j of jobs) {
    const role = C.sampleRoleOf(j.id);
    assert.ok(role, j.title);
    assert.ok(P.ROLES.some((r) => r.name === j.title));
    assert.equal(j.range, `$${(role.band[0] * 12).toLocaleString("en-US")}-$${(role.band[1] * 12).toLocaleString("en-US")}`);
    assert.equal(j.compType, "yearly");
    assert.ok(ST.DEPARTMENT_OPTIONS.includes(j.department), j.department);
    assert.ok(C.LOCATIONS.includes(j.location));
    if (j.location !== "Remote") assert.equal(j.countries.length, 0);
    assert.ok(j.postedOn <= TODAY && j.deadline > j.postedOn);
  }
  const statuses = new Set(jobs.map((j) => C.jobStatusOf(j, TODAY)));
  for (const s of ["active", "inactive", "closed"]) assert.ok(statuses.has(s), s);
});

test("CAR-2 the form holds Add Now with a reason per field", () => {
  const p = C.jobProblemsOf(C.EMPTY_JOB_FORM, TODAY, null);
  for (const k of ["title", "jobType", "department", "workModel", "level", "range", "compType", "deadline", "location", "description", "skills"])
    assert.ok(p[k], k);
  assert.ok(C.jobProblemsOf({ ...FORM, range: "lots" }, TODAY, null).range);
  assert.ok(C.jobProblemsOf({ ...FORM, deadline: TODAY }, TODAY, null).deadline, "a deadline after today");
  assert.ok(C.jobProblemsOf({ ...FORM, countries: ["IN"] }, TODAY, null).countries, "countries only when remote");
  assert.ok(C.jobProblemsOf({ ...FORM, workModel: "remote" }, TODAY, null).location);
  assert.equal(C.firstJobProblemOf(C.jobProblemsOf(FORM, TODAY, null)), null);
  assert.ok(C.skillProblemOf("figma", ["Figma"]));
});

test("CAR-3 Add, Update, Deactivate / Activate and Delete", () => {
  const r = C.addJobOf(E, FORM, TODAY);
  assert.ok(r);
  assert.equal(C.jobsOf(r.store, TODAY)[0].id, r.job.id);
  const u = C.editJobOf(r.store, r.job, { ...FORM, title: "Sr. Product Designer" }, TODAY);
  const j = C.jobsOf(u.store, TODAY).find((x) => x.id === r.job.id);
  assert.equal(j.title, "Sr. Product Designer");
  assert.equal(j.updatedOn, TODAY);
  const off = C.withActive(u.store, j.id, false);
  const offJob = C.jobsOf(off, TODAY).find((x) => x.id === j.id);
  assert.equal(C.jobStatusOf(offJob, TODAY), "inactive");
  assert.deepEqual(
    C.jobActionsOf(offJob)
      .filter((a) => !a.held)
      .map((a) => a.action),
    ["view", "activate"],
  );
  assert.ok(!C.jobsOf(C.withoutJob(off, j.id), TODAY).some((x) => x.id === j.id));
  assert.deepEqual(C.careerStoreOf(JSON.parse(JSON.stringify(off))), off);
  // An edited post may keep the deadline that already passed.
  const closed = C.sampleJobsOf(TODAY).find((x) => C.jobStatusOf(x, TODAY) === "closed");
  assert.equal(C.jobProblemsOf(C.jobFormOf(closed), TODAY, closed).deadline, undefined);
});

test("CAR-4 search and the four filters use the form's words", () => {
  const list = C.jobsOf(E, TODAY);
  assert.ok(C.filterJobs(list, { ...C.NO_JOB_FILTERS, q: "technician" }).every((j) => /technician/i.test(j.title)));
  assert.ok(C.filterJobs(list, { ...C.NO_JOB_FILTERS, jobType: "freelance" }).every((j) => j.jobType === "freelance"));
  const lv = C.filterJobs(list, { ...C.NO_JOB_FILTERS, levels: ["mid", "lead"] });
  assert.ok(lv.length && lv.every((j) => j.level === "mid" || j.level === "lead"));
  assert.equal(C.SKILL_LEVEL_WORD.mid, "Mid");
  const range = { from: TODAY, to: "2027-12-31" };
  assert.ok(C.filterJobs(list, { ...C.NO_JOB_FILTERS, deadline: range }).every((j) => j.deadline >= TODAY));
});

test("CAR-5 the page: Figma words and the panel's parts", () => {
  const page = src("components/admin/career/career-page.tsx");
  const form = src("components/admin/career/job-form.tsx");
  for (const w of ["Career", "Add New Job", "Search by job title", "View Details", "Delete Job Post", "Are you sure you want to delete this job post from your career list?", "Job Position", "Salary Range", "Salary Type", "Job Details", "Last Date of Application"])
    assert.ok(page.includes(w) || src("lib/admin/career.ts").includes(w), w);
  for (const w of [
    "Add New Job Post",
    "Edit Job Post",
    "Job Title",
    "Job Type",
    "Recruiter Department",
    "Work Model",
    "Skill Level",
    "Compensation Range",
    "Compensation Type",
    "Set Deadline",
    "Location",
    "Country Restriction",
    "Job Description",
    "Skills Requirement",
    "Extra Benefits",
    "Required Documents",
    "Add Now",
    "Update",
  ])
    assert.ok(form.includes(w), w);
  for (const part of ["DataTable", "ConfirmDialog", "StateCard", "FilterMenu", "DateRangeFilter", "ModalFrame"]) assert.ok(page.includes(part), part);
  assert.ok(src("components/admin/career/rich-field.tsx").includes("blog/editor/body-editor"));
  assert.ok(!/#[0-9a-f]{6}\b|rgb\(/i.test(page + form), "no colour of its own");
});
