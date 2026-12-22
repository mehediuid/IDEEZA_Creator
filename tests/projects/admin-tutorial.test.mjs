// Super Admin › Tutorial (Figma Super Admin V2 › Tutorial 2438:51563): the rows are the creators' tutorial
// pages, what the admin writes, edits, deletes and features is what the creators' Tutorials read
// (tutorialsWith), a page's waiting video slots survive an edit, and the pages are drawn from the panel's
// own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const t = await import("../../.tmp-test/lib/admin/tutorials.js");
const { TUTORIAL_CATEGORIES } = await import("../../.tmp-test/lib/tutorials/content.js");
const { pagesOf, findPage, videosOfPage, isAvailable } = await import("../../.tmp-test/lib/tutorials/catalog.js");

const NONE = t.NO_TUTORIALS_RECORD;
const doc = (...content) => ({ type: "doc", content });
const para = (text) => ({ type: "paragraph", content: [{ type: "text", text }] });
const h2 = (text) => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });
const form = (patch = {}) => ({
  ...t.EMPTY_TUTORIAL_FORM,
  title: "Ordering your first board",
  category: "code-tech",
  doc: doc(para("How an order goes.")),
  ...patch,
});

test("TUT-1 every creator page is a row, in the creators' order, with its category and thumbnail", () => {
  const rows = t.tutorialRowsOf(NONE);
  const pages = TUTORIAL_CATEGORIES.flatMap((c) => pagesOf(c).map((p) => ({ c, p })));
  assert.equal(rows.length, pages.length);
  rows.forEach((r, i) => {
    assert.equal(r.title, pages[i].p.page.title);
    assert.equal(r.description, pages[i].p.page.summary ?? "");
    assert.equal(r.categoryTitle, pages[i].c.title);
    assert.deepEqual(r.thumbnail, { kind: "url", src: pages[i].c.cover.src });
  });
  assert.deepEqual(
    rows.filter((r) => r.featured).map((r) => r.id),
    [t.SAMPLE_FEATURED],
    "one sample featured",
  );
  assert.deepEqual(
    t.tutorialsWith(NONE).map((c) => c.slug),
    TUTORIAL_CATEGORIES.map((c) => c.slug),
    "with no record the creators read the content",
  );
});

test("TUT-2 a new tutorial becomes a new page at the end of its category, with its heading and blocks", () => {
  const id = t.nextTutorialIdOf(NONE);
  assert.equal(id, "new-1");
  const w = t.writtenOf(
    NONE,
    form({
      heading: "How to order",
      doc: doc(h2("Steps"), para("Pick a maker."), { type: "bulletList", content: [{ type: "listItem", content: [para("Quote")] }] }),
    }),
    id,
    1000,
    null,
    [],
  );
  const r = t.withWritten(NONE, id, w);
  const cat = t.tutorialsWith(r).find((c) => c.slug === "code-tech");
  const last = pagesOf(cat).at(-1).page;
  assert.equal(last.slug, "ordering-your-first-board");
  assert.equal(last.title, "Ordering your first board");
  assert.equal(last.heading, "How to order");
  assert.deepEqual(last.blocks, [
    { kind: "heading", level: 2, text: "Steps" },
    { kind: "paragraph", text: "Pick a maker." },
    { kind: "list", items: ["Quote"] },
  ]);
  assert.equal(last.summary, "Pick a maker.");
  assert.ok(findPage(t.tutorialsWith(r), "code-tech", last.slug), "creators can open it");
  assert.equal(t.nextTutorialIdOf(r), "new-2");
});

test("TUT-3 Edit keeps a page in place and its waiting video slots where they stood", () => {
  const cats = t.tutorialsWith(NONE);
  const placed = t.placedOf(cats, NONE).find((p) => p.id === "ideeza~introduction");
  const { form: f, slots } = t.tutorialFormOf(placed);
  assert.equal(f.title, "Introduction");
  assert.equal(f.category, "ideeza");
  assert.equal(slots.length, videosOfPage(placed.page).length, "the slots come back apart from the writing");
  const w = t.writtenOf(NONE, { ...f, title: "Welcome to IDEEZA" }, placed.id, 5, { categorySlug: "ideeza", pageSlug: "introduction" }, slots);
  const r = t.withWritten(NONE, placed.id, w);
  const page = t.tutorialsWith(r).find((c) => c.slug === "ideeza").topics[0];
  assert.equal(page.slug, "introduction", "same address");
  assert.equal(page.title, "Welcome to IDEEZA");
  assert.deepEqual(
    page.blocks.map((b) => b.kind),
    placed.page.blocks.map((b) => b.kind),
    "the same blocks in the same order, video slots included",
  );
  assert.equal(page.summary, placed.page.summary, "the original description stays");
});

test("TUT-4 an uploaded picture or video plays from the blog files and pays as any tutorial video", () => {
  const w = t.writtenOf(
    NONE,
    form({
      doc: doc(
        para("Watch this."),
        { type: "video", attrs: { fileKey: "f1", caption: "Ordering" } },
        { type: "image", attrs: { fileKey: "f2", alt: "A board", caption: "", decorative: false, width: 0, height: 0 } },
      ),
    }),
    "new-1",
    1,
    null,
    [],
  );
  const page = pagesOf(t.tutorialsWith(t.withWritten(NONE, "new-1", w)).find((c) => c.slug === "code-tech")).at(-1).page;
  const [video] = videosOfPage(page);
  assert.equal(video.fileKey, "f1");
  assert.equal(video.reward, "2");
  assert.ok(isAvailable(video));
  assert.deepEqual(page.blocks.at(-1), { kind: "image", src: "", alt: "A board", fileKey: "f2" });
  assert.deepEqual(t.tutorialRowsOf(t.withWritten(NONE, "new-1", w)).at(-1).thumbnail, { kind: "file", fileKey: "f2" }, "its first picture is the thumbnail");
});

test("TUT-5 Delete takes a page out of the creators' Tutorials; one featured at a time, its category first", () => {
  let r = t.withoutTutorial(NONE, "ideeza~introduction");
  assert.ok(
    !t
      .tutorialsWith(r)
      .find((c) => c.slug === "ideeza")
      .topics.some((p) => p.slug === "introduction"),
  );
  assert.equal(t.featuredIdOf(r), null, "deleting the featured one leaves none");
  r = t.withFeatured(r, "code-tech~introduction");
  assert.equal(t.tutorialsWith(r)[0].slug, "code-tech", "the featured tutorial's category is the Tutorials home's first card");
  r = t.withFeatured(r, "set-up-ideeza~creator-profile");
  assert.deepEqual(
    t
      .tutorialRowsOf(r)
      .filter((x) => x.featured)
      .map((x) => x.id),
    ["set-up-ideeza~creator-profile"],
  );
  const row = t.tutorialRowsOf(r).find((x) => x.featured);
  assert.ok(t.tutorialActionsOf(row).find((a) => a.action === "feature").held, "Make Featured waits on the featured one");
  // A category with nothing left isn't shown.
  let empty = NONE;
  for (const { page } of pagesOf(TUTORIAL_CATEGORIES[1])) empty = t.withoutTutorial(empty, t.originalIdOf(TUTORIAL_CATEGORIES[1].slug, page.slug));
  assert.ok(!t.tutorialsWith(empty).some((c) => c.slug === TUTORIAL_CATEGORIES[1].slug));
});

test("TUT-6 the form holds Preview and Publish until title, category and body are there; a link must be a link", () => {
  assert.deepEqual(t.tutorialMissingOf(t.EMPTY_TUTORIAL_FORM), ["title", "category", "body"]);
  assert.ok(t.tutorialHeldReason(t.EMPTY_TUTORIAL_FORM, false));
  assert.equal(t.tutorialHeldReason(form(), false), null);
  assert.deepEqual(t.tutorialMissingOf(form({ link: "not a link" })), ["link"]);
  assert.deepEqual(t.tutorialMissingOf(form({ link: "ideeza.com/admin/dashboard/tutorial/add-new" })), []);
  assert.equal(t.writtenOf(NONE, t.EMPTY_TUTORIAL_FORM, "new-1", 1, null, []), null);
});

test("TUT-7 the record keeps only what it can read; filters search by name and category", () => {
  const raw = {
    written: { "new-1": { category: "nope", slug: "x", title: "X" }, "new-2": { category: "ideeza", slug: "ok", title: "Okay", doc: doc(para("Hi")) } },
    deleted: ["a", 3],
    featured: 7,
  };
  const r = t.tutorialsRecordOf(raw);
  assert.deepEqual(Object.keys(r.written), ["new-2"]);
  assert.deepEqual(r.deleted, ["a"]);
  assert.equal(r.featured, undefined);
  const rows = t.tutorialRowsOf(NONE);
  assert.ok(t.filterTutorials(rows, { q: "routing", category: null }).every((x) => /routing/i.test(x.title)));
  assert.ok(t.filterTutorials(rows, { q: "", category: "code-tech" }).every((x) => x.categorySlug === "code-tech"));
});

test("TUT-8 the creators' screens read the tutorials through the one hook", () => {
  for (const f of [
    "src/components/tutorials/topic-page.tsx",
    "src/components/tutorials/tutorial-list.tsx",
    "src/components/tutorials/category-redirect.tsx",
    "src/components/mobile/help/tutorials.tsx",
    "src/components/mobile/earn-coin/earn-home.tsx",
    "src/components/mobile/feed/use-search-index.ts",
  ]) {
    const s = readFileSync(f, "utf8");
    assert.match(s, /useTutorialCategories/, `${f} reads the admin's changes`);
    assert.doesNotMatch(s, /TUTORIAL_CATEGORIES/, `${f} doesn't read the content alone`);
  }
});

test("TUT-9 the pages are drawn from the panel's parts, DS values only, nothing the Figma doesn't draw", () => {
  const dir = "src/components/admin/tutorial";
  for (const f of ["tutorials-page.tsx", "tutorial-editor.tsx", "tutorial-view.tsx", "tutorial-parts.tsx"]) {
    const s = readFileSync(`${dir}/${f}`, "utf8");
    const code = s.replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(code, /<(?:button|input|select|textarea)\b/, `${f}: DS controls only`);
    assert.doesNotMatch(code, /\b(?:text|leading|tracking)-\[/, `${f}: DS type only`);
    assert.doesNotMatch(code, /\b(?:bg|border|ring|text)-\[(?:var\(--color|#|rgb)/, `${f}: DS colour classes only`);
    assert.doesNotMatch(code, /#[0-9a-f]{3,6}\b|rgb\(|style=\{/i, `${f}: no colours or inline styles of our own`);
    assert.doesNotMatch(code, /Prototype only|description=/, `${f}: no lines the Figma doesn't draw`);
  }
  const list = readFileSync(`${dir}/tutorials-page.tsx`, "utf8");
  for (const w of ["Manage Tutorial", "Search by tutorial name", "Add New Tutorial", "Tutorial Title", "Thumbnail Image", "DataTable", "FilterMenu"])
    assert.ok(list.includes(w), w);
  const editor = readFileSync(`${dir}/tutorial-editor.tsx`, "utf8");
  for (const w of [
    "Enter tutorial title here",
    "Select Tutorial Category",
    "External Link (Optional)",
    "Enter external link here",
    "Keywords",
    "Close Preview",
    "Change Image",
  ])
    assert.ok(editor.includes(w), w);
  assert.doesNotMatch(editor.replace(/^\s*\/\/.*$/gm, ""), /Give access to IDEEZA/, "the access tick is left out for IDEEZA's own tutorial");
  const parts = readFileSync(`${dir}/tutorial-parts.tsx`, "utf8");
  for (const w of ["Featured Tutorial", "Featured Alert", "Yes, Proceed", "Delete Tutorial?", "Yes, Delete"]) assert.ok(parts.includes(w), w);
});
