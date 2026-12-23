// Super Admin › Blog (Figma Super Admin V2 › Blog): the sample blogs by the creators on User Management
// about their own projects, the IDEEZA team's own blogs, this browser's creator blogs handed to the team
// (an Approve or Reject here is the review round its writer reads, before the demo check), Users ›
// Reports' blog cases, one Featured blog with its 24-hour hold, Post to Medium, the menus by status,
// search and filters, writing a team blog, and the pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const B = await import("../../.tmp-test/lib/admin/blog.js");
const R = await import("../../.tmp-test/lib/admin/reports.js");
const P = await import("../../.tmp-test/lib/admin/projects.js");
const A = await import("../../.tmp-test/lib/blog/article.js");
const S = await import("../../.tmp-test/lib/blog/status.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const rowsOf = (store = B.EMPTY_BLOG_ADMIN, creator = null, reports = R.EMPTY_REPORTS) => B.blogsOf({ store, creator, reports, today: TODAY });
const doc = (text) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const META = { title: "My first build log", categoryId: "story", topics: ["Robotics"], projectId: null, cover: null };
const article = (over = {}) => ({
  id: "blog-c1",
  createdAt: 1,
  updatedAt: 1,
  draft: META,
  live: null,
  submission: { at: 100, decideAt: 10_000, kind: "first" },
  reviews: [],
  reuse: { allowed: true, at: 1, sharedOn: null },
  featured: false,
  takenDown: null,
  ...over,
});
const CREATOR = (articles) => ({ data: { v: 1, articles }, name: "Maya Karim", slugOf: (a) => a.id });

test("BLOG-1 sample blogs are by the creators on User Management, about their own projects, newest first", () => {
  const rows = rowsOf();
  const projects = P.projectsOf(P.EMPTY_PROJECTS, "2026-12-13");
  const samples = rows.filter((b) => b.origin === "sample");
  assert.equal(samples.length, 27);
  assert.equal(new Set(rows.map((b) => b.id)).size, rows.length, "one id each");
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1].at >= rows[i].at, "newest first");
  for (const b of samples) {
    const p = projects.find((x) => x.id === b.projectId);
    assert.ok(p, `${b.title} is about a sample project`);
    assert.equal(b.writer.name, p.creator.name, "its writer made the project");
    assert.equal(b.writer.kind, "User");
    assert.ok(B.CATEGORY_OPTIONS.some((c) => c.value === b.categoryId));
    assert.ok(b.picture || b.cover || b.id === "blog-1017", "a picture, except the one without");
    assert.ok(!/lorem|ipsum/i.test(JSON.stringify(b.doc)));
  }
  // Every status the Figma draws is there.
  const statuses = new Set(rows.map((b) => b.status));
  for (const s of ["featured", "approved", "pending", "resubmitted", "rejected", "draft", "removed"]) assert.ok(statuses.has(s), `has ${s}`);
  // An approved sample is approved by one of Payroll's Admins; a waiting one by no one.
  assert.ok(samples.filter((b) => b.status === "approved").every((b) => b.approvedBy && b.approvedBy !== B.ADMIN_NAME));
  assert.ok(samples.filter((b) => b.status === "pending").every((b) => !b.approvedBy));
  assert.deepEqual(rowsOf().map((b) => b.id), rows.map((b) => b.id), "the same on every visit");
});

test("BLOG-2 Users › Reports' blog cases are blogs here with the same titles; a removal reads Removed", () => {
  const titles = B.sampleBlogTitles().map((x) => x.title);
  const cases = R.reportsOf(R.EMPTY_REPORTS, TODAY).filter((c) => c.source === "blog");
  assert.ok(cases.length >= 3);
  for (const c of cases) assert.ok(titles.includes(c.target.name), `“${c.target.name}” is a blog`);
  const removedCase = cases.find((c) => c.state.removed);
  const row = rowsOf().find((b) => b.title === removedCase.target.name);
  assert.equal(row.status, "removed");
  assert.ok(row.removed.reasons.length);
  // Exactly the one blog Users › Reports took off the Newsfeed.
  const back = R.EMPTY_REPORTS;
  assert.equal(B.removedByReports(back, TODAY).size, 1);
});

test("BLOG-3 one Featured blog, held 24 hours after every change, with the Figma's tooltip words", () => {
  const rows = rowsOf();
  assert.equal(rows.filter((b) => b.status === "featured").length, 1);
  assert.equal(rows.find((b) => b.status === "featured").id, B.SAMPLE_FEATURED.id);
  const t = Date.parse("2026-12-20T12:00:00");
  const next = B.featuring(B.EMPTY_BLOG_ADMIN, "blog-1001", t);
  assert.ok(next);
  const after = rowsOf(next);
  assert.equal(after.find((b) => b.status === "featured").id, "blog-1001");
  assert.equal(after.find((b) => b.id === "blog-1004").status, "approved", "the old one is unfeatured");
  // Within 24 hours neither Feature nor Unfeature goes through, and the menus say when.
  assert.equal(B.featuring(next, "blog-1002", t + 3_600_000), null);
  assert.equal(B.featureHold(next, t + 3_600_000, "unfeature"), "You can unfeature this blog in 23 hours.");
  assert.equal(B.featureHold(next, t + 3_600_000, "feature"), "You can change the featured blog in 23 hours.");
  assert.equal(B.featureHold(next, t + B.FEATURE_HOLD_MS, "feature"), null);
  const menu = B.menuOf(after.find((b) => b.id === "blog-1002"), next, t + 60_000);
  assert.ok(menu.find((m) => m.action === "feature").held);
  // Unfeature leaves none.
  const none = B.featuring(next, null, t + B.FEATURE_HOLD_MS);
  assert.equal(rowsOf(none).filter((b) => b.status === "featured").length, 0);
});

test("BLOG-4 menus follow the status (Figma frames 8–16); held rows say why", () => {
  const rows = rowsOf();
  const now = Date.parse("2026-12-20T12:00:00");
  const acts = (b, page = false) => (page ? B.pageMenuOf(b, B.EMPTY_BLOG_ADMIN, now) : B.menuOf(b, B.EMPTY_BLOG_ADMIN, now)).map((m) => m.action);
  const by = (pred) => rows.find(pred);
  assert.deepEqual(acts(by((b) => b.status === "pending" && b.origin === "sample")), ["quick-view", "approve", "reject"]);
  assert.deepEqual(acts(by((b) => b.status === "approved" && !b.personal)), ["quick-view", "website", "feature", "medium"]);
  assert.deepEqual(acts(by((b) => b.status === "featured")), ["quick-view", "website", "unfeature", "medium"]);
  assert.deepEqual(acts(by((b) => b.status === "draft")), ["edit", "delete"]);
  assert.deepEqual(acts(by((b) => b.status === "approved" && b.personal)), ["quick-view", "website", "edit", "feature", "thumbnail", "medium", "delete"]);
  // The blog page: Pending has no ⋮ (b12), Re-Submitted has Delete (b15).
  assert.deepEqual(acts(by((b) => b.status === "pending"), true), []);
  assert.deepEqual(acts(by((b) => b.status === "resubmitted"), true), ["delete"]);
  // Post to Medium waits for the writer's access, and once posted.
  const noAccess = by((b) => b.status === "approved" && !b.reuse);
  assert.equal(B.mediumHold(noAccess), "The writer didn't give IDEEZA access to use this blog.");
  const posted = by((b) => b.medium);
  assert.match(B.mediumHold(posted), /^Posted on Medium on /);
  // A sample has no reading page: View to Website says so.
  assert.ok(B.menuOf(noAccess, B.EMPTY_BLOG_ADMIN, now).find((m) => m.action === "website").held);
});

test("BLOG-5 Post to Medium: fails only without a thumbnail or over Medium's title length", () => {
  assert.equal(B.mediumProblem({ cover: null, picture: "/x.png", title: "Fine" }), null);
  assert.match(B.mediumProblem({ cover: null, picture: null, title: "Fine" }), /no thumbnail/);
  assert.match(B.mediumProblem({ cover: null, picture: "/x.png", title: "x".repeat(B.MEDIUM_TITLE_MAX + 1) }), /takes up to 100/);
  const store = B.postedToMedium(B.EMPTY_BLOG_ADMIN, "blog-1001", 5);
  const row = rowsOf(store).find((b) => b.id === "blog-1001");
  assert.deepEqual(row.medium, { at: 5 });
  assert.equal(B.filterBlogs(rowsOf(store), { ...B.NO_BLOG_FILTERS, reuse: "medium" }).some((b) => b.id === "blog-1001"), true);
});

test("BLOG-6 approve / reject a sample: reasons are the writer's reasons or Other with words", () => {
  const rows = rowsOf();
  const waiting = rows.find((b) => b.status === "pending" && b.origin === "sample");
  assert.equal(B.rejectProblem(null, ""), "Select a reason.");
  assert.match(B.rejectProblem(B.OTHER, "  "), /Describe the reason/);
  assert.equal(B.rejectProblem("needs-detail", ""), null);
  assert.deepEqual(B.rejectReasonsOf(B.OTHER, " Too short. "), [{ id: B.OTHER, detail: "Too short." }]);
  assert.equal(B.REJECT_OPTIONS.at(-1).value, B.OTHER);
  const rejected = B.decided(B.EMPTY_BLOG_ADMIN, waiting, "reject", [{ id: "off-topic", detail: "" }], 9);
  const r = rowsOf(rejected).find((b) => b.id === waiting.id);
  assert.equal(r.status, "rejected");
  assert.equal(r.rounds.at(-1).reasons[0].id, "off-topic");
  assert.equal(B.decided(B.EMPTY_BLOG_ADMIN, waiting, "reject", [], 9), null, "a rejection needs a reason");
  const approved = rowsOf(B.decided(B.EMPTY_BLOG_ADMIN, waiting, "approve", [], 9)).find((b) => b.id === waiting.id);
  assert.equal(approved.status, "approved");
  assert.equal(approved.approvedBy, B.ADMIN_NAME);
  // Only a blog that waits.
  assert.equal(B.decided(B.EMPTY_BLOG_ADMIN, rows.find((b) => b.status === "approved"), "approve", [], 9), null);
  assert.equal(B.reasonLine({ id: "needs-detail", detail: "Add the battery life." }).endsWith("Add the battery life."), true);
});

test("BLOG-7 a creator's blog handed to the team: the team's decision is the writer's review round, before the demo check", () => {
  const a = article();
  const listed = rowsOf(B.EMPTY_BLOG_ADMIN, CREATOR([a, article({ id: "blog-c2", submission: null })])).filter((b) => b.origin === "creator");
  assert.equal(listed.length, 1, "a creator's own draft is never listed");
  assert.equal(listed[0].status, "pending");
  assert.equal(listed[0].writer.name, "Maya Karim");
  // The team rejects at t=500, before decideAt (10,000).
  const data = B.adminDecide({ v: 1, articles: [a] }, a.id, "reject", [{ id: "needs-detail", detail: "More photos, please." }], 500);
  const after = data.articles[0];
  assert.equal(after.submission, null);
  assert.equal(after.reviews.length, 1);
  assert.equal(after.reviews[0].demo, false, "the team's word, not the demo's");
  assert.equal(after.reviews[0].outcome, "changes");
  assert.equal(S.displayStatusOf(after), "rejected", "the writer reads it as rejected");
  // Later, the demo check finds nothing to decide.
  const settled = A.settleReviews(data, 20_000, () => doc("x"));
  assert.equal(settled.data.articles[0].reviews.length, 1);
  assert.deepEqual(settled.approved, []);
  const row = rowsOf(B.EMPTY_BLOG_ADMIN, CREATOR(data.articles)).find((b) => b.id === a.id);
  assert.equal(row.status, "rejected");
  assert.equal(row.rounds[0].by, B.ADMIN_NAME);
  // Approve goes live, approved by the Super Admin.
  const ok = B.adminDecide({ v: 1, articles: [a] }, a.id, "approve", [], 500).articles[0];
  assert.ok(ok.live);
  assert.equal(rowsOf(B.EMPTY_BLOG_ADMIN, CREATOR([ok])).find((b) => b.id === a.id).approvedBy, B.ADMIN_NAME);
  // Posted on Medium (the writer's sharedOn) and reuse read from the writer's tick.
  const medium = { ...ok, reuse: { allowed: true, at: 1, sharedOn: { where: "Medium", at: 7 } } };
  assert.deepEqual(rowsOf(B.EMPTY_BLOG_ADMIN, CREATOR([medium])).find((b) => b.id === a.id).medium, { at: 7 });
});

test("BLOG-8 search and filters: title or writer, reuse access, written by (By Me), status, dates", () => {
  const rows = rowsOf();
  const f = (over) => B.filterBlogs(rows, { ...B.NO_BLOG_FILTERS, ...over });
  assert.equal(f({}).length, rows.length);
  assert.ok(f({ q: "hexapod" }).every((b) => /hexapod/i.test(b.title)));
  const writer = rows.find((b) => b.origin === "sample").writer.name;
  assert.ok(f({ q: writer.toLowerCase() }).every((b) => b.writer.name === writer));
  assert.ok(f({ reuse: "allow" }).every((b) => b.reuse));
  assert.ok(f({ reuse: "not" }).every((b) => !b.reuse));
  assert.ok(f({ writer: "me" }).length > 0 && f({ writer: "me" }).every((b) => b.mine));
  assert.ok(f({ statuses: ["resubmitted"] }).every((b) => b.status === "resubmitted"));
  assert.ok(f({ range: { from: "2026-12-01", to: "2026-12-31" } }).length > 0);
  assert.equal(f({ q: "no such blog anywhere" }).length, 0);
  assert.ok(B.isFiltered({ ...B.NO_BLOG_FILTERS, q: "x" }));
  assert.ok(B.writersOf(rows).length >= 8);
  assert.equal(B.ROWS_PER_PAGE, 14);
});

test("BLOG-9 the team writes: a draft keeps itself, publishing needs every field and a thumbnail, delete with undo", () => {
  const store = B.EMPTY_BLOG_ADMIN;
  const id = B.nextTeamIdOf(store);
  assert.match(id, /^blog-team-\d+$/);
  const form = { ...B.EMPTY_FORM, title: "  Shipping your first batch ", categoryId: "mfg", doc: doc("Start with ten.") };
  assert.deepEqual(B.missingOf(B.EMPTY_FORM), ["category", "title", "body"]);
  assert.match(B.heldReason(B.EMPTY_FORM), /^To publish, choose a blog category, add a title and write the blog\.$/);
  assert.equal(B.missingOf({ ...form, tagLink: "example.com" })[0], "link");
  const draft = B.teamRecordOf(form, id, 10, null, false);
  let s = B.savingTeam(store, draft);
  let row = rowsOf(s).find((b) => b.id === id);
  assert.equal(row.status, "draft");
  assert.ok(row.mine && row.personal);
  assert.equal(B.teamRecordOf(form, id, 20, draft, true), null, "no thumbnail, no publish");
  const cover = { fileKey: "k", x: 50, y: 50, zoom: 1, alt: "" };
  const pub = B.teamRecordOf({ ...form, cover }, id, 20, draft, true);
  s = B.savingTeam(s, pub);
  row = rowsOf(s).find((b) => b.id === id);
  assert.equal(row.status, "approved", "the team's own blog goes live at once");
  assert.equal(row.title, "Shipping your first batch");
  assert.equal(B.publishWords(pub).button, "Update");
  assert.equal(B.publishWords(draft).button, "Save and Publish");
  const gone = B.deleting(s, id);
  assert.ok(!rowsOf(gone).some((b) => b.id === id));
  assert.notEqual(B.nextTeamIdOf(gone), id, "a deleted id is never reused");
  // The store reads anything.
  assert.deepEqual(B.blogAdminStoreOf(null), B.EMPTY_BLOG_ADMIN);
  assert.deepEqual(B.blogAdminStoreOf({ v: 9 }), B.EMPTY_BLOG_ADMIN);
});

test("BLOG-10 the pages: routes, panel parts, one brand fill, the store through the panel's slot", () => {
  for (const p of ["app/(admin)/admin/blog/page.tsx", "app/(admin)/admin/blog/new/page.tsx", "app/(admin)/admin/blog/[blogId]/page.tsx", "app/(admin)/admin/blog/[blogId]/edit/page.tsx"]) {
    assert.ok(existsSync(new URL(`../../src/${p}`, import.meta.url)), p);
  }
  const list = src("components/admin/blog/blog-page.tsx");
  assert.match(list, /DataTable/);
  assert.match(list, /Search by blog title or user name/);
  assert.match(list, /"Reuse Access"/);
  assert.match(list, /Written by/);
  assert.match(list, /Create a New Blog/);
  assert.match(list, /Clear filters/);
  assert.match(list, /StateCard/);
  assert.equal((list.match(/hierarchy="primary"/g) ?? []).length, 1, "one brand fill on the list");
  const parts = src("components/admin/blog/blog-parts.tsx");
  for (const words of ["Delete Blog?", "Featured Alert", "Confirm Before Publishing", "Published Successfully!", "Publishing Failed", "Rejected Reason", "Select Reason", "Describe Reason"]) {
    assert.ok(parts.includes(words), words);
  }
  const editor = src("components/admin/blog/blog-editor.tsx");
  for (const words of ["Blog Category", "Tag Link", "Drafted", "Close Preview", "Do you want to publish your blog?", "CoverPicker", "TopicsField", "ReuseField", "BodyEditorProps"]) assert.ok(editor.includes(words), words);
  const details = src("components/admin/blog/blog-details.tsx");
  for (const words of ["Blog Details", "Reject Reason", "aria-expanded", "useBody"]) assert.ok(details.includes(words), words);
  const hook = src("components/admin/blog/use-admin-blog.ts");
  assert.match(hook, /slot<AdminBlogStore>\(BLOG_ADMIN_KEY/);
  assert.match(hook, /adminDecide/);
  assert.equal(B.BLOG_ADMIN_KEY, "ideeza:admin:blog");
  // Design system only (owner 2026-12-22): no hand-drawn fields, no colours, type or inline styles of our own,
  // nothing the Figma doesn't draw (no "Prototype only" lines, no notices on the blog page).
  for (const f of ["blog-page.tsx", "blog-parts.tsx", "blog-details.tsx", "blog-editor.tsx", "blog-reader.tsx"]) {
    const s = src(`components/admin/blog/${f}`);
    assert.ok(!/#[0-9a-f]{3,6}\b/i.test(s), `${f}: no hex colours`);
    assert.ok(!/\b(?:text|leading|tracking)-\[/.test(s), `${f}: DS type only`);
    assert.ok(!/\b(?:bg|border|ring)-\[(?:var\(--color|#|rgb)/.test(s), `${f}: DS colour classes only`);
    assert.ok(!/<(?:input|select|textarea)\b/.test(s), `${f}: DS fields only`);
    assert.ok(!/\bstyle=\{/.test(s), `${f}: no inline styles`);
    assert.ok(!/Prototype only:/.test(s.replace(/^\s*\/\/.*$/gm, "")), `${f}: no prototype lines on screen`);
  }
  assert.ok(!/notice=/.test(details), "the blog page draws no notice of its own");
  assert.match(parts, /IconButton/);
  assert.match(list, /FilterMenu/);
});
