// Super Admin › Feedback (Figma Super Admin V2 › Feedback, 1819:13411): every feedback is a Report a
// problem report — the samples from people on User Management and Service Providers, and the reports
// this browser sent — with the report's own category, priority, title, page and images, the admin's
// status, the search and the five filters, and the page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const F = await import("../../.tmp-test/lib/admin/feedback.js");
const PR = await import("../../.tmp-test/lib/support/problem-report.js");
const U = await import("../../.tmp-test/lib/admin/user-management.js");
const S = await import("../../.tmp-test/lib/admin/service-providers.js");
const D = await import("../../.tmp-test/lib/data/reports.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const rows = (store = F.EMPTY_FEEDBACK, sent = null) => F.feedbackOf(store, sent);

test("FB-1 the samples are reports from our people, with the report's own fields", () => {
  const all = rows();
  assert.equal(all.length, 28);
  const users = new Map(U.usersOf(U.EMPTY_STORE, "2026-12-13").map((u) => [u.id, u]));
  const providers = new Map(S.providersOf(S.EMPTY_PROVIDERS, "2026-12-13").map((p) => [p.id, p]));
  for (const f of all) {
    assert.ok(f.sender, f.id);
    if (f.userType === "user") assert.equal(users.get(f.sender.userId)?.name, f.sender.name, `${f.id}: on User Management`);
    else assert.equal(providers.get(f.sender.providerId)?.name, f.sender.name, `${f.id}: on Service Providers`);
    assert.equal(f.title, PR.titleOf(f.details, f.kind), `${f.id}: titleOf`);
    assert.equal(f.priority, f.kind === "idea" ? null : PR.PRIORITY_OF[f.impact], `${f.id}: PRIORITY_OF its impact`);
    assert.ok(f.images.length <= PR.IMAGES_MAX);
    assert.equal(new Set(f.images).size, f.images.length, "no picture twice");
    assert.match(f.ref, /^R-[0-9A-F]{6}$/);
    assert.ok(f.at < Date.UTC(2026, 11, 14) && f.at > Date.UTC(2025, 0, 1), "after launch, before the sample day");
  }
  for (const s of F.STATUSES) assert.ok(all.some((f) => f.status === s), `a ${s} sample`);
  for (const k of F.CATEGORIES) assert.ok(all.some((f) => f.kind === k), `a ${k} sample`);
  for (const t of F.USER_TYPES) assert.ok(all.some((f) => f.userType === t));
  assert.ok(all.some((f) => f.images.length === 3), "the Figma's three pictures");
  assert.ok(all.some((f) => f.sender.role === "Freelancer") && all.some((f) => f.sender.role === "Manufacturer"));
  for (let i = 1; i < all.length; i++) assert.ok(all[i - 1].at >= all[i].at, "newest first");
  assert.equal(F.priorityWords(all.find((f) => f.kind === "idea")), "—");
  assert.deepEqual(F.CATEGORIES.map((c) => F.CATEGORY_WORD[c]), PR.KINDS.map((k) => k.label), "one list: the report's own");
});

test("FB-2 a report sent from this browser shows with what was kept; an old copy says it wasn't", () => {
  const at = Date.UTC(2026, 11, 20, 10);
  const sent = [
    { ref: "R-ABC123", kind: "slow", title: "The 3D view is slow", at, impact: "blocked", details: "The 3D view is slow. It stutters.", page: "Product page · Lamp", by: { name: "Maya Karim", email: "maya@demo.test" }, images: ["data:image/jpeg;base64,AAAA"] },
    { ref: "R-OLD001", kind: "idea", title: "An idea", at: at - 86_400_000 },
    { ref: "R-NOPAGE", kind: "bug", title: "Broken", at: at - 2 * 86_400_000, impact: "fyi", details: "Broken.", page: null, by: null, images: [] },
  ];
  const all = rows(F.EMPTY_FEEDBACK, sent);
  assert.equal(all.length, 31);
  const a = all[0];
  assert.equal(a.id, "sent-R-ABC123");
  assert.equal(a.here, true);
  assert.equal(a.status, "pending", "every report starts Pending");
  assert.equal(a.priority, "high");
  assert.equal(a.sender.name, "Maya Karim");
  assert.equal(a.images.length, 1);
  assert.equal(F.pageWords(a), "Product page · Lamp");
  const old = F.feedbackById(all, "sent-R-OLD001");
  assert.equal(old.details, null);
  assert.equal(F.pageWords(old), "Not kept");
  assert.equal(old.priority, null);
  assert.equal(F.pageWords(F.feedbackById(all, "sent-R-NOPAGE")), "Not sent");
  assert.equal(F.senderLine(F.feedbackById(all, "sent-R-NOPAGE")), "Sent from this browser, signed out");
});

test("FB-3 the browser's copy keeps the words, the page, the sender and small images; the oldest lose their images", () => {
  const list = D.normalizeSentReports([{ ref: "R-1", kind: "bug", title: "T", at: 5, impact: "slowed", details: "D", page: "Home", by: { name: "A", email: "a@b.c" }, images: ["data:image/jpeg;base64,x", "http://evil/x.png", 4] }]);
  assert.deepEqual(list[0], { ref: "R-1", kind: "bug", title: "T", at: 5, impact: "slowed", details: "D", page: "Home", by: { name: "A", email: "a@b.c" }, images: ["data:image/jpeg;base64,x"] });
  const many = Array.from({ length: D.SENT_IMAGES_KEPT + 3 }, (_, i) => ({ ref: `R-${i}`, kind: "bug", title: "t", at: i, images: ["data:image/jpeg;base64,x"] }));
  const kept = D.normalizeSentReports(many);
  assert.equal(kept.filter((r) => r.images).length, D.SENT_IMAGES_KEPT);
  assert.ok(kept[0].images && !kept[kept.length - 1].images, "the newest keep theirs");
});

test("FB-4 the status is the admin's, with the record kept and read back", () => {
  const s = F.withStatus(F.EMPTY_FEEDBACK, "sample-1", "complete");
  assert.equal(F.feedbackById(rows(s), "sample-1").status, "complete");
  assert.deepEqual(F.feedbackStoreOf({ statuses: { a: "complete", b: "nope" } }), { v: 1, statuses: { a: "complete" } });
  assert.deepEqual(F.feedbackStoreOf("x"), F.EMPTY_FEEDBACK);
  assert.equal(F.statusToast({ title: "Slow" }, "progress"), "“Slow” is now In progress.");
});

test("FB-5 the search and the five filters", () => {
  const all = rows();
  const by = (f) => F.filterFeedback(all, { ...F.NO_FEEDBACK_FILTERS, ...f });
  assert.equal(by({}).length, all.length);
  assert.ok(by({ userType: "provider" }).every((f) => f.userType === "provider"));
  assert.ok(by({ priority: "high" }).every((f) => f.priority === "high"));
  assert.ok(by({ status: "ignored" }).every((f) => f.status === "ignored"));
  assert.ok(by({ category: "idea" }).every((f) => f.kind === "idea" && f.priority === null));
  assert.ok(by({ q: "precisioncircuit" }).length === 1, "by the sender");
  assert.ok(by({ q: all[3].ref.toLowerCase() }).some((f) => f.id === all[3].id), "by the reference");
  assert.ok(by({ q: "GaN charger" }).length >= 1, "by the page or title");
  const r = by({ range: { from: "2026-12-10", to: "2026-12-13" } });
  assert.ok(r.length > 0 && r.length < all.length);
  assert.equal(by({ q: "zebra" }).length, 0);
  assert.ok(F.isFiltered({ ...F.NO_FEEDBACK_FILTERS, q: " x" }) && !F.isFiltered(F.NO_FEEDBACK_FILTERS));
});

test("FB-6 the page keeps the Figma's words and the panel's parts; the dialogs keep a copy of what they send", () => {
  const page = src("components/admin/feedback/feedback-page.tsx");
  const details = src("components/admin/feedback/feedback-details.tsx");
  const status = src("components/admin/feedback/status-dialog.tsx");
  for (const w of ['"User Type"', '"Page Name"', '"Category"', '"Title"', '"Attachment"', '"Priority"', '"Status"', '"Date"', "View Details", "Update status", '"User type"']) assert.ok(page.includes(w), w);
  for (const w of ["Feedback Details", "Description:", "Attachment:", "FileViewer", "Page Name"]) assert.ok(details.includes(w), w);
  for (const w of ["Want to change the status?", "Update Status", "Cancel", "Save"]) assert.ok(status.includes(w), w);
  assert.match(page, /<DataTable<Feedback>/);
  assert.match(page, /usePagedBy\(shown, FEEDBACK_A_PAGE/);
  assert.match(page, /<DateRangeFilter/);
  assert.equal((page.match(/<FilterMenu/g) ?? []).length, 4);
  assert.match(page, /<StateCard/);
  assert.match(status, /toast\(statusToast\(f, to\), \(\) => restore\(before\)\)/, "a toast with Undo");
  for (const s of [page, details, status]) {
    assert.doesNotMatch(s, /<(?:button|input|select|textarea)\b/, "DS controls only, no hand-drawn ones");
    assert.doesNotMatch(s, /(?:text|leading|tracking)-\[/, "DS type pairs only");
  }
  assert.doesNotMatch(details, /"Reference"|See profile/, "only the Figma's facts");
  for (const s of [page, details, status]) assert.doesNotMatch(s, /font-normal|#[0-9a-fA-F]{3,6}\b|rgba?\(/, "DS values only");
  for (const f of ["components/support/report-problem.tsx", "components/mobile/help/report-screen.tsx"]) {
    const s = src(f);
    assert.match(s, /smallCopiesOf\(/, `${f}: small copies of the images`);
    assert.match(s, /details: payload\.details/, `${f}: the words`);
    assert.match(s, /page: payload\.context \? placeLine\(payload\.context\) : null/, `${f}: the page only when its details were sent`);
  }
});
