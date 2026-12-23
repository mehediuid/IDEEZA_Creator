// Super Admin › Success Story (Figma Super Admin V2 › Success Story): the sample stories and how they agree
// with Users › Projects & Products, the statuses (one Featured, Pause / Approve, Delete), the row menu by
// status, the picker, writing and editing, User Analytics' "Success stories" total, and the pages drawn
// from the panel's own parts and the creator blog's own writing and reading parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const S = await import("../../.tmp-test/lib/admin/success-stories.js");
const P = await import("../../.tmp-test/lib/admin/projects.js");
const B = await import("../../.tmp-test/lib/blog/doc.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const TODAY = "2026-12-22";
const projects = P.projectsOf(P.EMPTY_PROJECTS, TODAY);
const doc = (text) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

test("STORY-1 samples are about the Innovations samples, in real words, one Featured, four Paused", () => {
  const rows = S.storiesOf(S.EMPTY_STORIES);
  assert.equal(rows.length, 20);
  assert.equal(new Set(rows.map((s) => s.id)).size, 20);
  assert.equal(rows.filter((s) => s.status === "featured").length, 1);
  assert.equal(rows[0].status, "featured", "the featured story first");
  assert.equal(rows.filter((s) => s.status === "paused").length, 4);
  for (let i = 2; i < rows.length; i += 1) assert.ok(rows[i - 1].publishedAt >= rows[i].publishedAt, "then newest first");
  for (const s of rows) {
    const about = S.subjectOf(projects, s.subject);
    assert.ok(about, `${s.title} is about a project on Projects & Products`);
    assert.equal(about.project.status, "active", "never a removed project");
    assert.equal(s.category === "product", !!s.subject.productId, "category follows what it is about");
    if (s.subject.productId) assert.ok(about.productName);
    assert.ok(s.day >= "2025-07-01" && s.day <= TODAY, "after the samples were shared, before today");
    assert.ok(s.day >= about.project.createdOn, "after the project was made");
    assert.ok(s.picture && s.picture.startsWith("/"));
    const words = B.blockTexts(s.doc).join(" ");
    assert.ok(!/lorem|ipsum|annex evokes/i.test(words + s.title), "no placeholder words");
    assert.ok(words.includes(about.project.creator.name.split(" ")[0]), `${s.title} names its creator`);
    assert.ok(s.topics.length >= 1 && s.topics.length <= S.TOPICS_MAX);
  }
  assert.deepEqual(
    S.storiesOf(S.EMPTY_STORIES).map((s) => s.day),
    rows.map((s) => s.day),
    "the same days on every load",
  );
});

test("STORY-2 the row menu follows the status (Figma frames 4–5)", () => {
  const words = (st) => S.storyActionsOf(st).map((a) => S.ACTION_WORD[a.action]);
  assert.deepEqual(words("published"), ["View", "Pause", "Edit", "Featured Story", "Delete"]);
  assert.deepEqual(words("paused"), ["View", "Approve", "Edit", "Featured Story", "Delete"]);
  const held = (st) => S.storyActionsOf(st).find((a) => a.action === "feature").held;
  assert.equal(held("published"), null);
  assert.match(held("paused"), /Approve it first/);
  assert.match(held("featured"), /featured story/);
});

test("STORY-3 one Featured at a time; pausing or deleting it leaves none; Approve publishes again", () => {
  let st = S.EMPTY_STORIES;
  st = S.withFeatured(st, "story-1003");
  let rows = S.storiesOf(st);
  assert.deepEqual(
    rows.filter((s) => s.status === "featured").map((s) => s.id),
    ["story-1003"],
  );
  assert.equal(rows.find((s) => s.id === "story-1001").status, "published", "the old one is unfeatured");
  st = S.withPaused(st, "story-1003", true);
  rows = S.storiesOf(st);
  assert.equal(rows.find((s) => s.id === "story-1003").status, "paused");
  assert.equal(rows.filter((s) => s.status === "featured").length, 0);
  st = S.withPaused(st, "story-1005", false);
  assert.equal(S.storiesOf(st).find((s) => s.id === "story-1005").status, "published", "Approve");
  st = S.withoutStory(S.EMPTY_STORIES, "story-1001");
  assert.equal(S.featuredIdOf(st), null);
  assert.equal(S.storiesOf(st).length, 19);
  // The record survives a round trip through the browser.
  assert.deepEqual(S.storiesStoreOf(JSON.parse(JSON.stringify(st))), st);
  assert.deepEqual(S.storiesStoreOf("nonsense"), S.EMPTY_STORIES);
});

test("STORY-4 the picker lists Active projects and their products, by category", () => {
  const all = S.subjectOptionsOf(projects, null);
  const live = projects.filter((p) => p.status === "active");
  assert.equal(all.filter((o) => o.category === "project").length, live.length);
  assert.equal(
    all.filter((o) => o.category === "product").length,
    live.reduce((n, p) => n + p.products.length, 0),
  );
  assert.ok(!all.some((o) => o.subject.projectId === "p2" || o.subject.projectId === "p8"), "removed projects are left out");
  assert.ok(S.subjectOptionsOf(projects, "product").every((o) => o.category === "product"));
  const hub = all.find((o) => o.value === "p12/hub");
  let f = S.withSubject(S.EMPTY_STORY_FORM, hub);
  assert.equal(f.category, "product");
  assert.equal(f.picture, "/innovations/smart-plant-watering-hub.png", "its picture is the thumbnail until one is chosen");
  f = S.withCategory(f, "project");
  assert.equal(f.subject, null, "a product lets go when the category is Project");
});

test("STORY-5 Publish needs a title and a story; an edit keeps its day; new ids never repeat", () => {
  assert.equal(S.storyHeldReason(S.EMPTY_STORY_FORM, false), "To publish, add a title and write the story.");
  assert.equal(S.storyRecordOf(S.EMPTY_STORY_FORM, "story-2000", 1, null), null);
  const form = { ...S.EMPTY_STORY_FORM, title: "  A new story ", doc: doc("Words.") };
  assert.equal(S.storyHeldReason(form, true), null);
  const r = S.storyRecordOf(form, S.nextStoryIdOf(S.EMPTY_STORIES), 1000, null);
  assert.equal(r.id, "story-1021");
  assert.equal(r.title, "A new story");
  let st = S.withStory(S.EMPTY_STORIES, r);
  assert.equal(S.storiesOf(st).find((s) => s.id === r.id).status, "published");
  const before = S.SAMPLE_STORIES[1];
  const edited = S.storyRecordOf({ ...S.storyFormOf(before), title: "Changed" }, before.id, 9e12, before);
  assert.equal(edited.publishedAt, before.publishedAt);
  assert.equal(edited.updatedAt, 9e12);
  st = S.withoutStory(st, r.id);
  assert.equal(S.nextStoryIdOf(st), "story-1022", "a deleted story's id isn't reused");
  assert.deepEqual(S.publishWordsOf(false), { question: "Do you want to publish your story?", button: "Publish Now", done: "Story published." });
  assert.equal(S.publishWordsOf(true).button, "Update Now");
});

test("STORY-6 User Analytics' Success stories = the stories published in the period", () => {
  const rows = S.storiesOf(S.EMPTY_STORIES).filter((s) => s.status !== "paused");
  const in2026 = rows.filter((s) => s.day.startsWith("2026")).length;
  assert.equal(S.storiesPublishedIn("2026-01-01", "2026-12-31"), in2026);
  assert.equal(S.storiesPublishedIn("2025-01-01", TODAY), rows.length);
  assert.equal(S.storiesPublishedIn("2026-01-01", "2026-12-31", S.withoutStory(S.EMPTY_STORIES, "story-1013")), in2026 - 1, "a deleted story leaves the count");
  const page = src("components/admin/users/users-page.tsx");
  assert.ok(page.includes("storiesPublishedIn(range.from, range.to, stories, projects)"));
  assert.ok(!src("lib/admin/users-data.ts").includes("successStories"), "the old sample metric is gone from the totals");
});

test("STORY-7 the pages: routes, Figma words, panel parts, the blog's writing parts", () => {
  for (const r of ["success-story/page.tsx", "success-story/new/page.tsx", "success-story/[storyId]/page.tsx", "success-story/[storyId]/edit/page.tsx"])
    assert.ok(existsSync(new URL(`../../src/app/(admin)/admin/${r}`, import.meta.url)), r);
  const list = src("components/admin/stories/stories-page.tsx");
  for (const w of ["Manage Stories", "Search by Title", "Add New", "No success stories found", "Please create a new story.", "Clear filters", "DataTable", "StateCard", "Skeleton"])
    assert.ok(list.includes(w), w);
  const parts = src("components/admin/stories/story-parts.tsx");
  for (const w of ["Featured Alert", "Yes, Proceed", "Delete Success Story", "Yes, Delete", "ConfirmDialog", "DiamondIcon"]) assert.ok(parts.includes(w), w);
  const editor = src("components/admin/stories/story-editor.tsx");
  for (const w of [
    "Create New Story",
    "Select Category",
    "Select Project or Product",
    "Select Project/Product",
    "(Optional)",
    "Thumbnail",
    "Change Image",
    "CoverPicker",
    "TopicsField",
    "ACCESS_WORD",
    "CheckRow",
    "HelpTip",
    "Story Preview",
    "Close Preview",
    "body-editor",
  ])
    assert.ok(editor.includes(w), w);
  assert.ok(src("components/admin/stories/story-view.tsx").includes("Close View"));
  assert.ok(src("components/admin/stories/use-stories.ts").includes("useRecord"), "the panel's record hook");
  assert.ok(!list.includes("actions={"), "Add New sits on the toolbar row with the search, as the Figma places it");
  assert.ok(!editor.includes("Prototype only: pictures"), "no extra notes in the publish popup");
  for (const f of ["stories-page", "story-parts", "story-editor", "story-reader", "story-view"]) {
    const s = src(`components/admin/stories/${f}.tsx`);
    assert.ok(!/font-normal|#[0-9a-f]{6}\b|gradient|backdrop-blur/i.test(s), `${f}: DS values only`);
    assert.ok(!/<button|<select\b|text-\[|leading-\[|tracking-\[/.test(s), `${f}: DS controls and type only`);
  }
});
