// Super Admin › Members Manage › Agreement Management (Figma 16743:28407, "Onboarding Requirements"). The
// requirements reach Payroll's staff and Members' new members by country and employee type, the most specific
// rule of a family wins, and a member keeps the version they signed.
import { test } from "node:test";
import assert from "node:assert/strict";

const B = "../../.tmp-test/lib/admin/";
const A = await import(`${B}agreements.js`);
const S = await import(`${B}staff.js`);
const M = await import(`${B}staff-members.js`);

const TODAY = "2026-12-21";
const NOW = new Date("2026-12-21T12:00:00").getTime();
const START = new Date("2026-12-21T00:00:00").getTime();
const REQS = A.SAMPLE_REQUIREMENTS;
const byId = (id) => REQS.find((r) => r.id === id);

function people() {
  const staff = S.staffOn(TODAY).members.map((m) => A.staffPersonOf(m));
  const cands = M.sampleCandidatesOf(TODAY, START);
  const dec = M.sampleDecisionsOf(cands);
  const newOnes = cands.map((c) => ({
    id: c.id,
    name: M.nameOf(c),
    kind: "candidate",
    country: c.country,
    employeeType: c.employeeType,
    since: new Date(c.invitedAt).toISOString().slice(0, 10),
    trial: !!c.papers.trial,
    ticks: { ip: c.papers.ip, dpa: c.papers.dataProcessing, sla: c.papers.serviceLevel },
    steps: M.candidateViewOf(c, dec, NOW, TODAY).papers,
    sentOn: null,
  }));
  return { staff, newOnes, all: [...staff, ...newOnes] };
}

test("AGR-1 the most specific live rule of a family wins: a country beats Global, a type beats All", () => {
  const p = { id: "X", name: "X", kind: "candidate", country: "Bangladesh", employeeType: "Contract", since: TODAY, trial: true, ticks: { ip: true, dpa: false, sla: false } };
  assert.equal(A.ruleFor("trial", p, REQS, TODAY).id, "REQ-003");
  assert.equal(A.ruleFor("trial", { ...p, employeeType: "Full Time" }, REQS, TODAY).id, "REQ-011");
  assert.equal(A.ruleFor("trial", { ...p, country: "Poland", employeeType: "Full Time" }, REQS, TODAY).id, "REQ-018");
  assert.equal(A.ruleFor("trial", { ...p, trial: false }, REQS, TODAY), null, "trial-only rules need a trial");
  // A draft never reaches anyone, an archived rule never reaches anyone new.
  assert.equal(A.ruleFor("id", { ...p }, REQS, TODAY).id, "REQ-006", "National ID (NID) is still a draft");
  assert.equal(A.ruleFor("nda", { ...p, since: "2023-12-01" }, REQS, "2023-12-01").id, "REQ-017");
  assert.notEqual(A.ruleFor("nda", p, REQS, TODAY).id, "REQ-017");
  // An unticked optional agreement reaches nobody.
  assert.equal(A.ruleFor("dpa", p, REQS, TODAY), null);
});

test("AGR-2 everyone on Payroll holds the papers that were live when they joined, on the version live then", () => {
  const { staff, all } = people();
  const nda = byId("REQ-002");
  const h = A.holdingsOf(nda, all, REQS, TODAY);
  for (const s of staff) {
    const mine = h.find((x) => x.person.id === s.id);
    assert.ok(mine, `${s.id} holds the NDA`);
    assert.equal(mine.version, A.liveVersionOn(nda, s.since).n, s.id);
    assert.equal(mine.state, "signed");
    assert.ok(mine.signedOn <= s.since && mine.signedOn >= A.liveVersionOn(nda, s.since).effective, s.id);
  }
  // The TIN certificate came after launch: those who joined before it never signed it.
  const tin = A.holdingsOf(byId("REQ-024"), all, REQS, TODAY);
  assert.ok(tin.every((x) => x.person.since >= "2025-01-06"));
});

test("AGR-3 In Use counts the signed copies of people still here; Delete counts every copy on record", () => {
  const { all } = people();
  for (const r of REQS) {
    const h = A.holdingsOf(r, all, REQS, TODAY);
    const u = A.usageOf(r, h, TODAY);
    const here = h.filter((x) => x.state === "signed" && (!x.person.left || x.person.left >= TODAY)).length;
    assert.equal(u.signed, here, r.id);
    assert.equal(u.onCurrent + u.onOlder, u.signed, r.id);
    assert.ok(u.copies >= u.signed, r.id);
    assert.equal(Object.values(u.byVersion).reduce((a, b) => a + b, 0), u.signed, r.id);
    if (A.statusOf(r, TODAY) === "draft") assert.equal(u.copies + u.awaiting, 0, `${r.id} draft reaches nobody`);
  }
  // The NDA can't be deleted (signed copies); the never-published IP Assignment Addendum can.
  const u = (id) => A.usageOf(byId(id), A.holdingsOf(byId(id), all, REQS, TODAY), TODAY);
  assert.equal(A.canDelete(u("REQ-002")), false);
  assert.equal(A.canDelete(u("REQ-013")), true);
  assert.ok(u("REQ-002").versionsSigned === 3);
});

test("AGR-4 new members' papers follow Review Verification: approved = signed, rejected = rejected, else pending", () => {
  const { newOnes, all } = people();
  const util = A.holdingsOf(byId("REQ-007"), all, REQS, TODAY).filter((x) => x.person.kind === "candidate");
  for (const h of util) {
    const s = newOnes.find((p) => p.id === h.person.id).steps.utility;
    assert.equal(h.state, s === "approved" ? "signed" : s === "rejected" ? "rejected" : "pending", h.person.id);
  }
  // The two on Contract with a trial are asked for the one-week trial agreement, not the Global one.
  const week = A.holdingsOf(byId("REQ-003"), all, REQS, TODAY);
  assert.equal(week.length, 2);
  assert.ok(week.every((h) => h.person.employeeType === "Contract" && h.person.trial));
});

test("AGR-5 a version published For everyone moves those on older versions onto it; New members only doesn't", () => {
  const base = byId("REQ-012");
  const r = A.withPublished(A.withDraft(base, A.latestOf(base), "super-admin", TODAY, "Test"), "everyone", TODAY, TODAY, "super-admin");
  const reqs = REQS.map((x) => (x.id === r.id ? r : x));
  const { all } = people();
  const h = A.holdingsOf(r, all, reqs, TODAY).filter((x) => x.state === "signed");
  assert.ok(h.every((x) => x.version === 3));
  assert.ok(h.some((x) => x.movedFrom === 1) && h.some((x) => x.movedFrom === 2));
  // The copies stay locked to the version signed: the history still counts them on v1 and v2.
  const u = A.usageOf(r, A.holdingsOf(r, all, reqs, TODAY), TODAY);
  assert.equal(u.byVersion[3] ?? 0, 0);
  assert.ok(u.byVersion[1] > 0 && u.byVersion[2] > 0);
  assert.equal(u.onCurrent, 0);
  assert.equal(u.copiesLeft, u.copies - u.signed);
  const quiet = A.withPublished(A.withDraft(base, A.latestOf(base), "super-admin", TODAY, "Test"), "new", TODAY, TODAY, "super-admin");
  const q = A.holdingsOf(quiet, all, REQS.map((x) => (x.id === quiet.id ? quiet : x)), TODAY).filter((x) => x.state === "signed");
  assert.ok(q.every((x) => x.version < 3 && x.movedFrom === null));
  // Effective later: still the old version today, scheduled in the history.
  const later = A.withPublished(A.withDraft(base, A.latestOf(base), "super-admin", TODAY, "x"), "new", "2027-01-01", TODAY, "super-admin");
  assert.equal(A.liveVersionOn(later, TODAY).n, 2);
  assert.equal(A.versionStateOf(later, A.latestOf(later), TODAY), "scheduled");
});

test("AGR-6 the override notice and the same-scope clash, in the Figma's words", () => {
  const f = { name: "Trial Agreement — 2 Weeks", category: "agreement", countries: ["Bangladesh", "India", "United States"], employeeType: "Full Time" };
  const o = A.overrideOf(f, REQS, TODAY);
  assert.equal(o.title, "Overrides an existing rule");
  assert.equal(o.text, "A Global “Trial Agreement” (v2) already exists. For Bangladesh, India and United States this new rule will be used instead.");
  const same = A.overrideOf({ name: "Trial Agreement — copy", category: "agreement", countries: ["Bangladesh", "India", "United States"], employeeType: "Contract" }, REQS, TODAY);
  assert.equal(same.kind, "same");
  assert.equal(A.overrideOf({ name: "Laptop Policy", category: "agreement", countries: "global", employeeType: "All" }, REQS, TODAY), null);
  const p = A.rulesProblemsOf({ name: " ", category: null, countries: [], employeeType: null }, REQS);
  assert.deepEqual(Object.keys(p).sort(), ["category", "countries", "employeeType", "name"]);
  assert.ok(A.rulesProblemsOf({ name: "Utility Bill", category: "document", countries: "global", employeeType: "All" }, REQS).name);
});

test("AGR-7 content checks and the compare: empty sections block, headings carry no number, counts add up", () => {
  const c = { kind: "agreement", title: "T", sections: [{ id: "a", title: "A", body: "x" }, { id: "b", title: "B", body: " " }, { id: "c", title: "C", body: "" }] };
  assert.equal(A.contentProblemsOf(c), "2 sections have no text yet. Add text or remove them before continuing.");
  assert.deepEqual(A.emptySectionsOf(c), ["b", "c"]);
  const week = byId("REQ-003");
  const d = A.diffOf(week.versions[1].content, week.versions[2].content);
  assert.equal(d.additions, d.rows.filter((r) => r.right !== null && r.kind !== "same").length);
  assert.equal(d.removals, d.rows.filter((r) => r.left !== null && r.kind !== "same").length);
  assert.ok(d.rows.some((r) => r.kind === "added" && r.right === "TERMINATION"));
  assert.equal(A.variableUsesOf(week.versions[2].content), 12);
});

test("AGR-8 drafts, restore, archive, duplicate never rewrite a published version", () => {
  const r = byId("REQ-002");
  const restored = A.withDraft(r, r.versions[0], "super-admin", TODAY, "Restored v1");
  assert.equal(A.draftOf(restored).n, 4);
  assert.deepEqual(A.draftOf(restored).content, r.versions[0].content);
  assert.deepEqual(restored.versions.slice(0, 3), r.versions);
  assert.equal(A.withoutDraft(restored).versions.length, 3);
  assert.equal(A.statusOf(A.withArchived(r, TODAY), TODAY), "archived");
  const copy = A.duplicateOf(r, "REQ-026", TODAY, "super-admin", REQS.map((x) => x.name));
  assert.equal(copy.name, "Non-Disclosure Agreement (copy)");
  assert.equal(A.statusOf(copy, TODAY), "draft");
  assert.equal(A.versionWordOf(copy, TODAY), "v1");
  const s = A.withRequirement(A.EMPTY_AGREEMENTS, copy);
  assert.equal(A.nextRequirementId(s), "REQ-027");
  assert.equal(A.requirementsIn(A.withoutRequirement(s, "REQ-026"), REQS).length, REQS.length);
});
