// Freelance › Job Posts and Post a Job (plan A12–A25, E19 per D9): the list's rows, search and
// Status filter, the milestone footer, the date and money fields, the skill field.
import { test } from "node:test";
import assert from "node:assert/strict";

const jp = await import("../../.tmp-test/lib/freelance/job-posts.js");
const rules = await import("../../.tmp-test/lib/freelance/rules.js");
const { seedData } = await import("../../.tmp-test/lib/freelance/seed.js");

const NOW = new Date(2026, 10, 25, 15, 30).getTime();
const empty = () => ({ version: 1, seeded: 1, jobs: [], proposals: [], orders: [], payments: [] });
const ok = (r) => {
  assert.equal(r.ok, true, r.ok ? "" : r.reason);
  return r.data;
};
const input = (over = {}) => ({
  ...rules.EMPTY_JOB_INPUT,
  title: "Motor driver board",
  category: "pcb",
  description: "Four layers.",
  min: 150000,
  max: 250000,
  duration: "1to4w",
  skills: ["KiCad"],
  ...over,
});

test("job rows: newest first, a draft by its last save, D9 states and the direct offer", () => {
  const rows = jp.jobRows(seedData(NOW), NOW);
  const keys = rows.map((r) => r.job.postedAt ?? r.job.updatedAt);
  assert.deepEqual(keys, [...keys].sort((a, b) => b - a));
  const by = (id) => rows.find((r) => r.job.id === id);
  assert.equal(by("s-job-glove").state, "draft");
  assert.equal(by("s-job-glove").proposals, 0);
  assert.equal(by("s-job-app").state, "offerPending");
  assert.ok(by("s-job-app").freelancer);
  assert.equal(by("s-job-thermo").state, "closed");
  assert.equal(jp.offerEndedWord(by("s-job-clip").offer), "Offer declined");
  assert.equal(jp.offerEndedWord(by("s-job-lamp").offer), "Offer expired");
  assert.equal(by("s-job-clip").state, "open");
  assert.equal(jp.offerEndedWord(by("s-job-app").offer), null);
});

test("job rows: proposals count only those that have arrived", () => {
  const r = rules.postJob(empty(), input(), NOW);
  const data = ok(r);
  assert.equal(jp.jobRows(data, NOW)[0].proposals, 0);
  assert.equal(jp.jobRows(data, NOW + 10_000)[0].proposals, 2);
  assert.equal(jp.jobRows(data, NOW + 16_000)[0].proposals, 3);
  // A declined proposal leaves the count, as on the job page (F6).
  const first = rules.proposalsOf(data, r.jobId, NOW + 16_000)[0];
  const declined = ok(rules.declineProposal(data, first.id));
  assert.equal(jp.jobRows(declined, NOW + 16_000)[0].proposals, 2);
});

test("search and Status filter", () => {
  const rows = jp.jobRows(seedData(NOW), NOW);
  assert.equal(jp.filterJobRows(rows, "", "all").length, rows.length);
  assert.ok(jp.filterJobRows(rows, "", "draft").every((r) => r.state === "draft"));
  assert.ok(jp.filterJobRows(rows, "lora", "all").some((r) => r.job.id === "s-job-lora"));
  // A category's words find its jobs.
  assert.ok(jp.filterJobRows(rows, "circuit board", "all").every((r) => r.job.category === "pcb"));
  // The direct offer's freelancer finds the job.
  const pending = rows.find((r) => r.job.id === "s-job-app");
  assert.ok(jp.filterJobRows(rows, pending.freelancer.name.split(" ")[0], "all").some((r) => r.job.id === "s-job-app"));
  assert.equal(jp.filterJobRows(rows, "no such job anywhere", "all").length, 0);
  assert.deepEqual(jp.JOB_FILTERS.map((f) => f.label), ["All", "Draft", "Open", "Offer pending", "Awaiting payment", "Order created", "Closed"]);
});

test("milestone footer counts the rows (F5)", () => {
  assert.deepEqual(jp.milestonesFooter([]), { count: "0 milestones", total: "Total $0" });
  const ms = [
    { id: "a", title: "One", amount: 50000, due: NOW },
    { id: "b", title: "Two", amount: 120050, due: NOW },
  ];
  assert.deepEqual(jp.milestonesFooter(ms.slice(0, 1)), { count: "1 milestone", total: "Total $500" });
  assert.deepEqual(jp.milestonesFooter(ms), { count: "2 milestones", total: "Total $1,700.50" });
});

test("date field round trip, local day", () => {
  const day = new Date(2026, 6, 28, 17, 45).getTime();
  assert.equal(jp.dateInputOf(day), "2026-07-28");
  assert.equal(jp.msOfDateInput("2026-07-28"), new Date(2026, 6, 28).getTime());
  assert.equal(jp.dateInputOf(0), "");
  assert.equal(jp.msOfDateInput(""), 0);
  assert.equal(jp.msOfDateInput("2026-02-31"), 0);
});

test("money field keeps digits and two decimals", () => {
  assert.equal(jp.moneyTyped("1,500"), "1500");
  assert.equal(jp.moneyTyped("$42.555"), "42.55");
  assert.equal(jp.moneyTyped("4.2.5"), "4.25");
  assert.equal(jp.moneyTyped("abc"), "");
  assert.equal(jp.moneyTyped("12."), "12.");
});

test("skills: add, no duplicates, suggestion spelling, cap", () => {
  assert.deepEqual(jp.addSkill([], "  kicad "), ["KiCad"]);
  assert.deepEqual(jp.addSkill(["KiCad"], "KICAD"), ["KiCad"]);
  assert.deepEqual(jp.addSkill(["KiCad"], "Tiny  ML"), ["KiCad", "Tiny ML"]);
  assert.deepEqual(jp.addSkill(["KiCad"], "   "), ["KiCad"]);
  const full = Array.from({ length: rules.SKILLS_MAX }, (_, i) => `S${i}`);
  assert.equal(jp.addSkill(full, "More").length, rules.SKILLS_MAX);
  const s = jp.skillSuggestions("fdm", []);
  assert.deepEqual(s, ["Standard FDM", "Flexible FDM"]);
  assert.deepEqual(jp.skillSuggestions("fdm", ["Standard FDM"]), ["Flexible FDM"]);
  assert.deepEqual(jp.skillSuggestions("", []), []);
  // Those starting with the text come first.
  assert.deepEqual(jp.skillSuggestions("ui", []), ["UI Design", "Arduino"]);
});

test("form: Fixed and Hourly keep their own typed pair; Milestone starts with one row", () => {
  let f = jp.jobFormOf(rules.EMPTY_JOB_INPUT);
  f = jp.setRange(f, "min", "1,500");
  f = jp.setRange(f, "max", "2500.");
  assert.equal(f.input.min, 150000);
  assert.equal(f.input.max, 250000);
  assert.equal(f.typed.fixed.max, "2500.");
  f = jp.setPayType(f, "hourly");
  assert.equal(f.input.min, 0);
  f = jp.setRange(f, "min", "30");
  f = jp.setRange(f, "max", "60");
  assert.equal(f.input.max, 6000);
  f = jp.setPayType(f, "fixed");
  assert.equal(f.input.min, 150000);
  assert.equal(f.input.max, 250000);
  f = jp.setPayType(f, "milestone");
  assert.equal(f.input.milestones.length, 1);
  // Typing a range on Milestone does nothing.
  assert.equal(jp.setRange(f, "min", "9"), f);
});

test("form: milestone rows add, change and remove", () => {
  let f = jp.setPayType(jp.jobFormOf(rules.EMPTY_JOB_INPUT), "milestone");
  f = jp.addMilestoneRow(f);
  const [a, b] = f.input.milestones;
  f = jp.setMilestone(f, a.id, { title: "Schematic", amount: "500", due: 1 });
  f = jp.setMilestone(f, b.id, { title: "Layout", amount: "1,200.5" });
  assert.deepEqual(f.input.milestones.map((m) => m.amount), [50000, 120050]);
  assert.equal(f.typed.amounts[b.id], "1200.5");
  assert.equal(f.input.milestones[0].due, 1);
  f = jp.removeMilestoneRow(f, a.id);
  assert.deepEqual(f.input.milestones.map((m) => m.title), ["Layout"]);
  assert.equal(f.typed.amounts[a.id], undefined);
  for (let i = 0; i < 20; i++) f = jp.addMilestoneRow(f);
  assert.equal(f.input.milestones.length, rules.MILESTONES_MAX);
});

test("form: a saved job comes back as typed", () => {
  const f = jp.jobFormOf({ ...rules.EMPTY_JOB_INPUT, payType: "hourly", min: 3000, max: 6050 });
  assert.deepEqual(f.typed.hourly, { min: "30", max: "60.50" });
  assert.deepEqual(f.typed.fixed, { min: "", max: "" });
});
