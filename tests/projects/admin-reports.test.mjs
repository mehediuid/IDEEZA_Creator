// Super Admin › Users › Reports (Figma Super Admin V2 › Reports, 2531:61454): sample reports made of the
// creator side's own things and reasons, how a reported thing stands (New, Warned, Denied, Removed,
// Appealed, Solved) and what the admin can do about it, the search and the three filters, and the page
// drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const R = await import("../../.tmp-test/lib/admin/reports.js");
const U = await import("../../.tmp-test/lib/admin/user-management.js");
const P = await import("../../.tmp-test/lib/people/reports.js");
const RISK = await import("../../.tmp-test/lib/messages/risk.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const rowsOf = (store = R.EMPTY_REPORTS, today = TODAY) => R.reportsOf(store, today);
const byId = (rows, id) => rows.find((c) => c.id === id);
const one = (rows, pred) => {
  const c = rows.find(pred);
  assert.ok(c, "a sample like that exists");
  return c;
};
const NOW = Date.parse("2026-12-24T09:00:00Z");

test("REP-1 the samples are the creator side's own things, reported by people on User Management", () => {
  const rows = rowsOf();
  assert.equal(rows.length, 25);
  assert.equal(new Set(rows.map((c) => c.id)).size, rows.length, "one row each");
  for (const s of R.SOURCES) assert.ok(rows.some((c) => c.source === s), `a reported ${s}`);
  for (const s of R.STATUSES) assert.ok(rows.some((c) => c.status === s), `a ${s} sample`);
  const people = new Set(U.usersOf(U.EMPTY_STORE, R.ANCHOR).map((u) => u.id));
  for (const c of rows) {
    assert.ok(c.reports.length > 0);
    for (const r of c.reports) {
      assert.ok(people.has(r.by.id), `${r.id}: reported by someone User Management lists`);
      assert.notEqual(r.by.id, c.owner.id, `${r.id}: never by its own maker`);
      assert.ok(R.reasonsFor(c.source).some(([k]) => k === r.reason), `${r.id}: a reason the creator side offers for a ${c.source}`);
      if (r.reason === "other") assert.ok(r.note.trim(), `${r.id}: Something else has the reporter's words`);
    }
    assert.equal(new Set(c.reports.map((r) => r.by.id)).size, c.reports.length, `${c.id}: each person reports once`);
    assert.deepEqual(c.reports.map((r) => r.at), [...c.reports.map((r) => r.at)].sort((a, b) => a - b), "oldest report first");
  }
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].lastAt >= rows[i].lastAt, "newest report first");
  // The comment the creator side already hides as spam is here, reported and off the Newsfeed.
  const spam = one(rows, (c) => c.source === "comment" && c.target.quote?.startsWith("Cheap pumps"));
  assert.equal(spam.status, "removed");
  // The scam messages are ones the creator side's own warning flags.
  for (const c of rows.filter((x) => x.source === "message" && x.reports.some((r) => r.reason === "scam"))) assert.ok(RISK.isRisky(c.target.quote), `${c.id}: flagged by the scam warning`);
  // Reported later than today isn't here yet.
  assert.ok(rowsOf(R.EMPTY_REPORTS, "2026-11-01").length < rows.length);
});

test("REP-2 the reasons are the creator side's report dialogs' own", () => {
  const post = src("components/innovations/report-dialog.tsx").match(/REPORT_REASONS = \[([^\]]+)\]/)[1];
  assert.deepEqual(
    R.POST_REASONS.map(([, w]) => w),
    [...post.matchAll(/"([^"]+)"/g)].map((m) => m[1]),
  );
  const message = src("components/messages/report-dialog.tsx");
  for (const [k, w] of R.MESSAGE_REASONS) assert.ok(message.includes(`{ value: "${k}", label: "${w}" }`), `message reason ${w}`);
  assert.deepEqual(R.reasonsFor("profile").map(([k, w]) => ({ id: k, label: w })), P.REPORT_REASONS.map((r) => ({ id: r.id, label: r.label })));
});

test("REP-3 how a reported thing stands", () => {
  const rows = rowsOf();
  const at = (d) => Date.UTC(2026, 11, d, 12);
  const stamp = (d) => ({ at: at(d), by: R.ADMIN_NAME });
  const reports = [{ at: at(1) }, { at: at(2) }];
  assert.equal(R.statusOf(R.NO_STATE, reports), "new", "nothing done yet");
  const denied = { ...R.NO_STATE, denied: stamp(3), last: { ...stamp(3), kind: "denied" } };
  assert.equal(R.statusOf(denied, reports), "denied");
  assert.equal(R.statusOf(denied, [...reports, { at: at(4) }]), "new", "a report after the decision waits again");
  const appealed = { ...R.NO_STATE, removed: stamp(3), last: { ...stamp(3), kind: "removed" }, appeal: { at: at(4), against: "removed", reason: "Mine.", files: [], decision: null } };
  assert.equal(R.statusOf(appealed, reports), "appealed");
  assert.equal(R.statusOf({ ...appealed, appeal: { ...appealed.appeal, decision: { ...stamp(5), kind: "rejected" } } }, reports), "solved");

  // The Figma's details: earlier reports settled, a later one New.
  const mixed = one(rows, (c) => c.reports.some((r) => R.reportStatusOf(c, r).status === "new") && c.reports.some((r) => R.reportStatusOf(c, r).status === "denied"));
  assert.equal(mixed.status, "new");
  for (const r of mixed.reports) {
    const s = R.reportStatusOf(mixed, r);
    assert.equal(s.by === null, s.status === "new", "a settled report says who settled it");
  }
  // Appealed and solved samples carry their appeal.
  for (const c of rows.filter((x) => x.status === "appealed")) assert.equal(c.state.appeal?.decision, null);
  for (const c of rows.filter((x) => x.status === "solved")) assert.ok(c.state.appeal?.decision);
  assert.match(R.actionWords(one(rows, (c) => c.status === "solved" && c.state.appeal.decision.kind === "approved")), /^Appeal approved/);
});

test("REP-4 what the admin can do, held once it's done", () => {
  const rows = rowsOf();
  const held = (c, a) => R.menuOf(c).find((m) => m.action === a)?.held;
  const fresh = one(rows, (c) => c.status === "new" && R.REMOVABLE.has(c.source) && !c.state.last);
  assert.deepEqual(R.menuOf(fresh).map((m) => m.action), ["warn", "deny", "remove", "details"]);
  assert.ok(R.menuOf(fresh).every((m) => m.held === null));

  // A profile or a message can't be removed.
  for (const c of rows.filter((x) => x.source === "profile" || x.source === "message")) assert.ok(!R.menuOf(c).some((m) => m.action === "remove"));

  // Warn: held after; the reports read Warned.
  const warned = { ...fresh, state: R.actFor(fresh, "warn", NOW) };
  warned.status = R.statusOf(warned.state, warned.reports);
  assert.equal(warned.status, "warned");
  assert.ok(held(warned, "warn"));
  assert.ok(warned.reports.every((r) => R.reportStatusOf(warned, r).status === "warned" && R.reportStatusOf(warned, r).by === R.ADMIN_NAME));
  assert.equal(R.actFor(warned, "warn", NOW), null, "not twice");

  // Remove: held after; Deny puts it back.
  const removed = { ...fresh, state: R.actFor(fresh, "remove", NOW) };
  removed.status = R.statusOf(removed.state, removed.reports);
  assert.equal(removed.status, "removed");
  assert.ok(held(removed, "remove"));
  const back = R.actFor(removed, "deny", NOW + 1000);
  assert.equal(back.removed, null);
  assert.equal(R.statusOf(back, removed.reports), "denied");

  // An appeal waits: Appeal details is in the menu; approving a removal puts it back, rejecting keeps it.
  const appealed = one(rows, (c) => c.status === "appealed" && c.state.appeal.against === "removed");
  assert.ok(R.menuOf(appealed).some((m) => m.action === "appeal"));
  assert.ok(held(appealed, "remove"), "it is off the Newsfeed while the appeal waits");
  const approved = R.decideAppeal(appealed, "approved", NOW);
  assert.equal(approved.removed, null);
  assert.equal(R.statusOf(approved, appealed.reports), "solved");
  assert.ok(R.decideAppeal(appealed, "rejected", NOW).removed);
  // A warning's appeal approved withdraws the warning.
  const warning = one(rows, (c) => c.status === "appealed" && c.state.appeal.against === "warned");
  assert.equal(R.decideAppeal(warning, "approved", NOW).warned, null);
  // A decided appeal can't be decided again.
  const solved = one(rows, (c) => c.status === "solved");
  assert.equal(R.decideAppeal(solved, "approved", NOW), null);
});

test("REP-5 what the admin did is read back from this browser", () => {
  assert.equal(R.reportsStoreOf(null), R.EMPTY_REPORTS);
  assert.equal(R.reportsStoreOf({ states: "x" }), R.EMPTY_REPORTS);
  const rows = rowsOf();
  const c = one(rows, (x) => x.status === "new" && R.REMOVABLE.has(x.source));
  const state = R.actFor(c, "remove", NOW);
  const store = R.reportsStoreOf(JSON.parse(JSON.stringify({ v: 1, states: { [c.id]: state, bad: { last: { at: "x" } } } })));
  assert.deepEqual(store.states[c.id], state);
  assert.deepEqual(store.states.bad, R.NO_STATE, "a broken record is nothing done");
  assert.equal(byId(rowsOf(store), c.id).status, "removed");
});

test("REP-6 search and the three filters", () => {
  const rows = rowsOf();
  const c = rows[3];
  const reporter = c.reports[0].by.name;
  assert.ok(R.filterReports(rows, { ...R.NO_REPORT_FILTERS, q: reporter.toLowerCase() }).some((x) => x.id === c.id), "by who reported it");
  assert.deepEqual(R.filterReports(rows, { ...R.NO_REPORT_FILTERS, q: c.id }).map((x) => x.id), [c.id]);
  const comments = R.filterReports(rows, { ...R.NO_REPORT_FILTERS, source: "comment" });
  assert.ok(comments.length > 0 && comments.every((x) => x.source === "comment"));
  const two = R.filterReports(rows, { ...R.NO_REPORT_FILTERS, statuses: ["warned", "removed"] });
  assert.equal(two.length, rows.filter((x) => x.status === "warned" || x.status === "removed").length, "any of the statuses picked");
  const day = rows[0].lastDay;
  assert.ok(R.filterReports(rows, { ...R.NO_REPORT_FILTERS, range: { from: day, to: day } }).every((x) => x.lastDay === day));
  assert.ok(R.isFiltered({ ...R.NO_REPORT_FILTERS, statuses: ["new"] }));
  assert.ok(!R.isFiltered(R.NO_REPORT_FILTERS));
});

test("REP-7 a row's Report type: the reason given most, and how many others", () => {
  const mk = (list) => ({ reports: list.map(([reason, at, note = ""]) => ({ reason, type: R.reasonWord("project", reason), note, at })) });
  assert.deepEqual(R.mainTypeOf(mk([["stolen", 1], ["stolen", 2], ["misleading", 3]])), { type: "Stolen design", note: "", others: 1 });
  assert.deepEqual(R.mainTypeOf(mk([["spam", 1], ["misleading", 2]])), { type: "Misleading", note: "", others: 1 }, "a tie: the newest");
  const other = R.mainTypeOf(mk([["other", 1, "Copied from my blog."]]));
  assert.equal(R.typeWords(other), "Something else › Copied from my blog.");
});

test("REP-8 the page is the panel's own parts, with the Figma's words", () => {
  const list = src("components/admin/reports/reports-page.tsx");
  const parts = src("components/admin/reports/report-parts.tsx");
  const details = src("components/admin/reports/report-details.tsx");
  const nav = src("components/admin/nav.ts");
  assert.match(nav, /label: "Reports", slug: "users\/reports", icon: Flag01Icon, built: true/);
  assert.match(src("lib/support/page-context.ts"), /Super Admin › Users › Reports/);
  // Table, pager, menu and the three chips of one family.
  assert.match(list, /DataTable<AdminReport>/);
  assert.match(list, /<Pager /);
  assert.match(list, /mode="one"/);
  assert.match(list, /mode="many"/);
  assert.match(list, /<DateRangeFilter /);
  assert.match(list, /useHoverTip/);
  assert.match(list, /Sample reports/);
  assert.doesNotMatch(list, /hierarchy="primary"/, "the list has no main action");
  // The Figma's menu and dialogs.
  for (const w of ["Issue warning to user", "Deny report", "Remove from Newsfeed", "View details", "Appeal details"]) assert.ok(parts.includes(`"${w}"`), w);
  assert.match(parts, /<ConfirmDialog/);
  assert.match(parts, /title="Appeal details"/);
  assert.match(parts, />\s*Reject\s*</);
  assert.match(parts, />\s*Approve\s*</);
  for (const h of ["Reporter's name", "Report type", "Reporting date", "Solved by", "Status"]) assert.ok(details.includes(`label: "${h}"`), h);
  assert.match(details, /DataTable<OneReport>/);
  // Prototype only, said in the model.
  assert.match(src("lib/admin/reports.ts"), /Prototype only/);
});
