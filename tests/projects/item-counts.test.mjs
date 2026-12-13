// Gap 15 (2026-12-13): views and appreciations on project and product pages and cards. One count per
// item (its thread id), shared by the post, the cards and the pages; a view once a day per item, never
// the maker's own; demo projects and samples start from a seeded base, so nothing reads all zero.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const C = await import("../../.tmp-test/lib/innovations/item-counts.js");
const R = await import("../../.tmp-test/lib/innovations/reactions.js");
const T = await import("../../.tmp-test/lib/innovations/threads.js");

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));

test("a demo project starts with a steady seeded base; any other project of yours at zero", () => {
  for (const id of ["proj_demo_plant", "proj_demo_lamp", "proj_demo_band", "proj_demo_logger"]) {
    const b = C.ownProjectBaseOf(id);
    assert.ok(b.views >= 640 && b.views < 2840, `${id} views ${b.views}`);
    assert.ok(b.appreciations >= 1 && b.appreciations < b.views / 10, `${id} appreciations ${b.appreciations}`);
    assert.deepEqual(C.ownProjectBaseOf(id), b, "the same id, the same numbers");
  }
  assert.deepEqual(C.ownProjectBaseOf("proj_mvx81k"), { views: 0, appreciations: 0 });
});

test("a product's base is a steady share of its project's, never more", () => {
  const project = C.ownProjectBaseOf("proj_demo_plant");
  const a = C.productBaseOf(project, T.productThreadId(T.projectThreadId("proj_demo_plant"), "prd_a"));
  assert.ok(a.views > 0 && a.views <= project.views);
  assert.ok(a.appreciations <= project.appreciations);
  assert.deepEqual(C.productBaseOf({ views: 0, appreciations: 0 }, "product:mine:x:y"), { views: 0, appreciations: 0 });
});

test("a view counts once a day per item, and an older single view still counts", () => {
  let r = R.NO_REACTIONS;
  r = R.withViewed(r, "mine:p1", "2026-12-13");
  r = R.withViewed(r, "mine:p1", "2026-12-13");
  assert.equal(R.countsOf(r, "mine:p1", { views: 10, appreciations: 0 }).views, 11);
  r = R.withViewed(r, "mine:p1", "2026-12-14");
  assert.equal(R.countsOf(r, "mine:p1", { views: 10, appreciations: 0 }).views, 12);
  // Seen before days were kept: that view stays, the next day adds one.
  let old = R.reactionsIn({ viewed: ["sample:p7"] });
  assert.equal(R.viewsBy(old, "sample:p7"), 1);
  old = R.withViewed(old, "sample:p7", "2026-12-13");
  assert.equal(R.viewsBy(old, "sample:p7"), 2);
  // Kept across a read.
  assert.deepEqual(R.reactionsIn(JSON.parse(JSON.stringify(r))).days, { "mine:p1": { n: 2, last: "2026-12-14" } });
  // The browser's day, local time.
  assert.match(C.dayKeyOf(Date.UTC(2026, 11, 13, 12)), /^2026-12-1[234]$/);
});

test("the post, the cards and the pages read one base for your own project", () => {
  assert.match(read("lib/innovations/mine-post.ts"), /base: ownProjectBaseOf\(project\.id\)/);
  assert.match(read("lib/innovations/clips.ts"), /base: ownProjectBaseOf\(input\.projectId\)/);
  assert.match(read("lib/innovations/share-items.ts"), /base: ownProjectBaseOf\(input\.projectId\)/);
  assert.match(read("components/marketplace/marketplace-page.tsx"), /countsOf\(reactions, postIdOfProject\(projectId\), ownProjectBaseOf\(projectId\)\)/);
  assert.match(read("components/marketplace/market-rail.tsx"), /countsOf\(reactions, postId, ownProjectBaseOf\(project\.id\)\)/);
});

test("the counts line sits on every page and card the gap names", () => {
  // Project header (owner's page and Explore marketplace's buyer view; a visit counts only there).
  assert.match(read("components/projects/details/header.tsx"), /<ProjectCountsLine project=\{project\} view=\{view\} countView=\{context === "market"\} \/>/);
  // Product header, every context; a visit counts on Explore marketplace.
  assert.match(read("components/projects/product/product-page.tsx"), /<ProductCountsLine project=\{project\} view=\{view\} productId=\{product\.id\} countView=\{market\} \/>/);
  // Product cards on the Products tab, and a sample's.
  assert.match(read("components/projects/details/products-tab.tsx"), /counted=\{counts \? ownProductItem\(projectId, pp\.id\) : null\}/);
  assert.match(read("components/marketplace/sample-products.tsx"), /<ItemCountsLine item=\{sampleProductItem\(post, p\.id\)\}/);
  // My projects cards, only while others can see the project.
  assert.match(read("components/projects/project-card.tsx"), /threadOpenFor\(summary\.status, summary\.showcase !== null\) && <ItemCountsLine item=\{ownProjectItem\(summary\.id\)\}/);
  // A sample's pages count the visit.
  assert.match(read("components/marketplace/sample-market-page.tsx"), /<ItemCountsLine item=\{sampleProjectItem\(post\)\} countView \/>/);
  assert.match(read("components/marketplace/sample-product-page.tsx"), /<ItemCountsLine item=\{sampleProductItem\(post, product\.id\)\} countView \/>/);
});

test("Appreciate on Explore marketplace's pages is the post's control, quiet, never the maker's", () => {
  const counts = read("components/innovations/item-counts.tsx");
  assert.match(counts, /<AppreciateButton[\s\S]*tone="quiet"/);
  assert.match(counts, /toggle\("appreciated", item\.id\)/);
  const rail = read("components/innovations/post-rail.tsx");
  assert.match(rail, /hierarchy=\{on \|\| tone === "quiet" \? "secondary" : "primary"\}/);
  assert.match(read("components/marketplace/market-header.tsx"), /<AppreciateToggle item=\{ownProjectItem\(project\.id\)\} \/>/);
  assert.match(read("components/projects/product/product-page.tsx"), /<AppreciateToggle item=\{ownProductItem\(project\.id, product\.id\)\} \/>/);
  assert.match(read("components/marketplace/sample-market-page.tsx"), /<AppreciateToggle item=\{sampleProjectItem\(post\)\} \/>/);
  assert.match(read("components/marketplace/sample-product-page.tsx"), /<AppreciateToggle item=\{sampleProductItem\(post, product\.id\)\} \/>/);
  // The owner's project and product headers have none.
  assert.doesNotMatch(read("components/projects/details/header.tsx"), /AppreciateToggle/);
});

test("counts use the app's short numbers and DS sizes", () => {
  const counts = read("components/innovations/item-counts.tsx");
  assert.match(counts, /formatCount/);
  assert.match(counts, /text-sm leading-sm text-text-secondary/);
  assert.match(counts, /<Icon icon=\{ViewIcon\} size=\{14\}/);
  assert.match(counts, /<Icon icon=\{FavouriteIcon\} size=\{14\}/);
});
