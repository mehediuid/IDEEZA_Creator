// Super Admin › Investor › News & Update (Figma Super Admin V2 › News & Update): the sample updates and
// how they agree with Investor › Analytics' rounds, who publishes (the Super Admin at once, an Admin
// after approval), search and the two filters, writing and editing, the review, and the pages drawn
// from the panel's own parts and the creator blog's own writing and reading parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const N = await import("../../.tmp-test/lib/admin/investor-news.js");
const I = await import("../../.tmp-test/lib/admin/investors-data.js");
const D = await import("../../.tmp-test/lib/admin/documents.js");
const B = await import("../../.tmp-test/lib/blog/doc.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const doc = (text) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const FORM = { ...N.EMPTY_FORM, title: "  Q4 2026 investor report ", category: "report", tagLink: "ideeza.com/investors", topics: ["Report"], doc: doc("What shipped this quarter.") };

test("NEWS-1 fourteen sample updates by IDEEZA, launch to 17 Dec 2026, newest first, in real words", () => {
  const posts = N.postsOf(N.EMPTY_NEWS);
  assert.equal(posts.length, 14);
  assert.equal(new Set(posts.map((x) => x.id)).size, 14, "one id each");
  for (let i = 1; i < posts.length; i += 1) assert.ok(posts[i - 1].postedAt >= posts[i].postedAt, "newest first");
  assert.equal(posts[posts.length - 1].day, "2025-01-01", "the first one on launch day");
  assert.equal(posts[0].day, "2026-12-17", "the newest on 17 Dec");
  const words = (x) => B.blockTexts(x.doc).join(" ");
  for (const x of posts) {
    assert.ok(x.sample && x.cover === null, "samples have no cover");
    assert.ok(N.CATEGORIES.includes(x.category));
    assert.ok(x.title.trim() && x.title.length <= N.TITLE_MAX);
    const heads = B.headingsOf(x.doc);
    assert.ok(heads.length >= 2 && heads.length <= 3, `${x.title}: 2–3 headed sections`);
    assert.ok(!/lorem|ipsum/i.test(words(x)), "no lorem ipsum");
    assert.ok(B.imagesOf(x.doc).length === 0, "no pictures in the samples");
    // No totals raised and no investor counts: those live on Analytics.
    assert.ok(!/\$\s?\d[\d,.]*\s?(k|m|million|billion)\b|raised \$|\d[\d,]* investors/i.test(words(x)), `${x.title} names no totals`);
  }
  // Every category is used.
  assert.deepEqual([...new Set(posts.map((x) => x.category))].sort(), [...N.CATEGORIES].sort());
  assert.deepEqual(N.postsOf(N.EMPTY_NEWS).map((x) => x.id), posts.map((x) => x.id), "the same on every visit");
});

test("NEWS-2 the funding posts agree with Investor › Analytics' rounds", () => {
  const posts = N.postsOf(N.EMPTY_NEWS);
  const priceOf = (id) => `$${I.ROUNDS.find((r) => r.id === id).price.toFixed(2)}`.replace("$1.00", "$1");
  const say = (x) => B.blockTexts(x.doc).join(" ");
  const byTitle = (t) => posts.find((x) => x.title === t);
  assert.match(say(byTitle("IDEEZA launches")), new RegExp(`Pre-seed.*\\${priceOf("pre-seed")}`));
  const seed = byTitle("The Seed round opens");
  assert.equal(seed.day, I.ROUNDS.find((r) => r.id === "seed").from);
  assert.ok(say(seed).includes(priceOf("seed")) && say(seed).includes("31 March"));
  assert.equal(byTitle("The Seed round closes today").day, I.ROUNDS.find((r) => r.id === "seed").to);
  const a = byTitle("The Series A round is open");
  assert.ok(a.day >= I.ROUNDS.find((r) => r.id === "series-a").from && say(a).includes(priceOf("series-a")));
  // Series B and the IPO haven't opened: no post says they have.
  for (const x of posts) assert.ok(!/Series B (is open|opens today)|IPO (is open|opens)/i.test(say(x)));
  // Every post that names a round's price names the one that was open that day.
  for (const x of posts) {
    const open = I.roundOn(x.day);
    if (x.category === "funding" && open && x.writer === "super") assert.ok(say(x).includes(priceOf(open.id)) || x.day === "2025-12-31", `${x.title}`);
  }
});

test("NEWS-3 the Super Admin publishes at once; an Admin's post waits, then is approved or rejected", () => {
  const posts = N.postsOf(N.EMPTY_NEWS);
  const admin = posts.filter((x) => x.writer === "admin");
  assert.equal(admin.length, 2, "two by an Admin");
  assert.equal(posts[0].writer, "admin");
  assert.equal(posts[0].status, "waiting", "the newest waits for approval");
  const rejected = admin.find((x) => x.status === "rejected");
  assert.ok(rejected && rejected.reason && rejected.decidedAt > rejected.postedAt, "one rejected, with its reason");
  assert.ok(posts.filter((x) => x.writer === "super").every((x) => x.status === "published"));
  // Approve, then reject; the last word counts, and Undo takes it back.
  const id = posts[0].id;
  assert.equal(N.decisionOf(id, "reject", 5, "   "), null, "a rejection needs a reason");
  assert.equal(N.reasonProblem(""), "Say why, so the Admin knows what to change.");
  const ok = N.decisionOf(id, "approve", 10);
  let store = { ...N.EMPTY_NEWS, decisions: [ok] };
  assert.equal(N.postOf(N.postsOf(store), id).status, "published");
  const no = N.decisionOf(id, "reject", 20, " Needs the hackathon dates. ");
  store = { ...store, decisions: [ok, no] };
  const now = N.postOf(N.postsOf(store), id);
  assert.equal(now.status, "rejected");
  assert.equal(now.reason, "Needs the hackathon dates.");
  assert.equal(N.dateLineOf(now), `Sent ${N.dayWords(now.postedAt)} · Rejected ${N.dayWords(20)}`);
  assert.equal(N.postOf(N.postsOf(N.EMPTY_NEWS), id).status, "waiting", "Undo = the word taken out");
  // The words: the status set and the Creator column's roles, as Documents' Owner column says them.
  assert.deepEqual(N.STATUS_WORD, { published: "Published", waiting: "Waiting for approval", rejected: "Rejected" });
  assert.equal(N.OWNER_WORD, D.OWNER_WORD);
});

test("NEWS-4 search by title, Created by and the days", () => {
  const posts = N.postsOf(N.EMPTY_NEWS);
  const by = (f) => N.filterPosts(posts, { ...N.NO_NEWS_FILTERS, ...f });
  assert.equal(by({}).length, 14);
  assert.ok(!N.isFiltered(N.NO_NEWS_FILTERS));
  assert.deepEqual(by({ q: "  investor REPORT " }).map((x) => x.title).sort(), ["Q1 2026 investor report", "Q2 2026 investor report", "Q3 2026 investor report"]);
  assert.equal(by({ writer: "admin" }).length, 2);
  assert.equal(by({ writer: "super" }).length, 12);
  const range = { from: "2025-01-01", to: "2025-12-31" };
  assert.equal(by({ range }).length, 3, "launch, Seed opens, Seed closes");
  assert.ok(N.isFiltered({ ...N.NO_NEWS_FILTERS, range }));
  assert.equal(by({ q: "nothing like this" }).length, 0);
});

test("NEWS-5 writing: held while something is missing, then kept; an edit keeps its day and writer", () => {
  assert.deepEqual(N.missingOf(N.EMPTY_FORM), ["category", "title", "body"]);
  assert.equal(N.heldReason(N.EMPTY_FORM), "To publish, choose a category, add a title and write the update.");
  assert.equal(N.heldReason({ ...FORM, title: "" }), "To publish, add a title.");
  assert.deepEqual(N.missingOf({ ...FORM, tagLink: "example.com/x" }), ["link"], "the tag link is an ideeza.com address");
  assert.equal(N.heldReason(FORM), null);
  assert.equal(N.recordOf(N.EMPTY_FORM, "news-1015", 1, null), null);
  // A new post: the next id, written by the Super Admin, published at once.
  assert.equal(N.nextIdOf(N.EMPTY_NEWS), "news-1015");
  const rec = N.recordOf(FORM, N.nextIdOf(N.EMPTY_NEWS), Date.UTC(2026, 11, 18, 9), null);
  assert.equal(rec.title, "Q4 2026 investor report");
  assert.equal(rec.tagLink, "https://ideeza.com/investors");
  assert.equal(rec.writer, "super");
  assert.equal(rec.updatedAt, null);
  let store = N.storeOf(JSON.parse(JSON.stringify({ ...N.EMPTY_NEWS, saved: [rec, { id: 3 }, null] })));
  assert.equal(store.saved.length, 1, "junk dropped");
  assert.deepEqual(N.storeOf("nope"), N.EMPTY_NEWS);
  let posts = N.postsOf(store);
  assert.equal(posts[0].id, "news-1015");
  assert.equal(posts[0].status, "published");
  assert.equal(posts[0].sample, false);
  // Edit a sample: same id, day and writer, "Updated" added; it stays published.
  const seed = posts.find((x) => x.title === "The Seed round opens");
  const edited = N.recordOf({ ...N.formOf(seed), title: "The Seed round opens at $1 a share" }, seed.id, Date.UTC(2026, 11, 18, 10), seed);
  assert.equal(edited.postedAt, seed.postedAt);
  assert.equal(edited.writer, "super");
  store = { ...store, saved: [...store.saved, edited] };
  posts = N.postsOf(store);
  const now = N.postOf(posts, seed.id);
  assert.equal(now.title, "The Seed round opens at $1 a share");
  assert.equal(now.status, "published");
  assert.match(N.dateLineOf(now), /^Posted 1 Apr 2025 · Updated 18 Dec 2026$/);
  assert.equal(posts.length, 15);
  // The form round-trips and notices changes.
  assert.ok(N.sameForm(N.formOf(seed), N.formOf(seed)));
  assert.ok(!N.sameForm(N.formOf(seed), { ...N.formOf(seed), topics: ["x"] }));
  assert.equal(N.formOf(posts.find((x) => x.tagLink)).tagLink.startsWith("ideeza.com"), true, "the field shows the address as typed");
  // Delete, Undo, and ids never reused.
  store = { ...store, deleted: ["news-1015"] };
  assert.equal(N.postOf(N.postsOf(store), "news-1015"), null);
  assert.equal(N.nextIdOf(store), "news-1016", "a deleted post's id (and its pictures) is never reused");
  // The publish dialog's words.
  assert.equal(N.publishWords(null).title, "Publish this update?");
  assert.equal(N.publishWords(null).button, "Publish now");
  assert.equal(N.publishWords({ status: "waiting" }).button, "Save changes");
});

test("NEWS-6 the pages are the panel's own parts and the blog's own writing and reading parts", () => {
  const list = src("components/admin/news/news-page.tsx");
  const editor = src("components/admin/news/news-editor.tsx");
  const post = src("components/admin/news/news-post.tsx");
  const reader = src("components/admin/news/news-reader.tsx");
  const parts = src("components/admin/news/news-parts.tsx");
  for (const part of ["<DataTable<NewsPost>", "<Pager", "<DateRangeFilter", "<SearchInput", "<StateCard", "<Skeleton", "PostToastProvider", 'placeholder="Search by title"']) assert.ok(list.includes(part), part);
  assert.deepEqual(
    [...list.slice(list.indexOf("const COLUMNS"), list.indexOf("type RowAction")).matchAll(/label: "([^"]+)"/g)].map((m) => m[1]),
    ["News Title", "Creator", "Category", "Status", "Date"],
    "the Figma's columns and the added Status",
  );
  assert.deepEqual([...list.matchAll(/<FilterMenu\s+name="([^"]+)"/g)].map((m) => m[1]), ["Created by"]);
  assert.deepEqual([...list.matchAll(/\{ id: "(\w+)", label: "(\w+)"/g)].map((m) => m[2]), ["View", "Edit", "Delete"], "the Figma's row menu");
  assert.match(list, /title="No updates yet"/);
  assert.match(list, /Write the first update/);
  assert.match(parts, /<ConfirmDialog/);
  assert.match(parts, /toast\("Update deleted\.", \(\) => api\.restore/);
  // One brand fill on each screen.
  assert.equal((list.match(/hierarchy: "primary"|hierarchy="primary"/g) ?? []).length, 1, "list: Add New");
  assert.equal((post.match(/hierarchy="primary"/g) ?? []).length, 1, "post: Approve");
  // The editor reuses the blog's body editor, thumbnail picker and topics; the reader the blog's body and contents.
  for (const part of ['import("@/components/blog/editor/body-editor")', "<BodyLoaded", "ensureArticle={() => id}", "<CoverPicker", "<TopicsField", '"Publish this update?"'.slice(1, -1)]) {
    assert.ok(editor.includes(part) || src("lib/admin/investor-news.ts").includes(part), part);
  }
  for (const part of ["<ArticleBody", "<ContentsList", "<ContentsDisclosure", "useScrollSpy", "<CoverImage"]) assert.ok(reader.includes(part), part);
  assert.match(editor, /aria-disabled=\{!!held \|\| undefined\}/, "held, still focusable");
  assert.match(editor, /beforeunload/);
  assert.match(editor, /title="Leave without publishing\?"/);
  assert.match(editor, /search\.get\("preview"\) === "1"/, "the preview is inside the editor page");
  assert.ok(!/Give access to IDEEZA/.test(editor), "the creator's reuse consent is left out");
  assert.ok(!/Rejected"|Approved"/.test(post.replace(/STATUS_WORD|"Rejected" \/ "Approved"/g, "")), "the review buttons are actions");
  assert.match(post, />\s*Reject\s*</);
  assert.match(post, />\s*Approve\s*</);
  assert.match(post, /<Textarea/);
  for (const f of [list, editor, post, reader, parts]) {
    assert.ok(!/#[0-9a-f]{3,6}\b/i.test(f), "no colours of its own");
    assert.ok(!/font-normal/.test(f), "font-regular, never font-normal");
  }
  // The routes.
  for (const r of ["", "/new", "/[postId]", "/[postId]/edit"]) assert.ok(existsSync(new URL(`../../src/app/(admin)/admin/investor/news${r}/page.tsx`, import.meta.url)), r || "list");
});
