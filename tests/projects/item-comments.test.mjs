// Gap 6 (2026-12-13): comments on project and product pages. One thread per project, one per product:
// a project's thread is its Innovations post's id, so the post, the project page and its Explore
// marketplace page show the same comments; a product's is `product:<project thread>:<product>`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const T = await import("../../.tmp-test/lib/innovations/threads.js");
const S = await import("../../.tmp-test/lib/innovations/slug.js");

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));

test("a project's thread is its post's, so sharing never moves a comment", () => {
  assert.equal(T.projectThreadId("proj_demo_plant"), S.postIdOfProject("proj_demo_plant"));
  assert.equal(T.sampleThreadId("p7"), S.postIdOfSample("p7"));
});

test("a product's thread can't meet a post id, and is its own per product", () => {
  const a = T.productThreadId(T.projectThreadId("proj_1"), "prd_a");
  const b = T.productThreadId(T.projectThreadId("proj_1"), "prd_b");
  assert.equal(a, "product:mine:proj_1:prd_a");
  assert.notEqual(a, b);
  assert.ok(!a.startsWith("mine:") && !a.startsWith("sample:"));
  assert.equal(T.productThreadId(T.sampleThreadId("p7"), "hub"), "product:sample:p7:hub");
});

test("the maker's rules follow their own project's and products' threads, never a sample's", () => {
  assert.equal(T.isOwnThread("mine:proj_1"), true);
  assert.equal(T.isOwnThread("product:mine:proj_1:prd_a"), true);
  assert.equal(T.isOwnThread("sample:p7"), false);
  assert.equal(T.isOwnThread("product:sample:p7:hub"), false);
  assert.equal(T.isOwnThread(null), false);
  assert.match(read("lib/innovations/comments-store.ts"), /const mine = isOwnThread\(postId\)/);
});

test("a Draft or a Private project has no thread unless it is shared", () => {
  assert.equal(T.threadOpenFor("draft", false), false);
  assert.equal(T.threadOpenFor("private", false), false);
  assert.equal(T.threadOpenFor("draft", true), true);
  for (const s of ["listed", "paused", "sold", "minted", "given"]) assert.equal(T.threadOpenFor(s, false), true);
});

test("the project page and Explore marketplace's page end with the project's Comments", () => {
  const shell = read("components/projects/details/shell.tsx");
  assert.match(shell, /slots\.afterTabs\?\.map/);
  const page = read("components/projects/details/project-page.tsx");
  assert.match(page, /afterTabs: \[\s*ProjectCommentsSlot,\s*\]/);
  assert.match(page, /<ProjectComments project=\{project\} view=\{view\} viewer=\{viewer\} \/>/);
  assert.match(read("components/marketplace/market-slots.tsx"), /afterTabs: SLOTS\.afterTabs/);
  const item = read("components/innovations/comments/item-comments.tsx");
  // The project's thread; the maker (local owner) hides and deletes; nothing on a Draft.
  assert.match(item, /threadId=\{projectThreadId\(project\.id\)\}/);
  assert.match(item, /owner=\{viewer\.kind === "local-owner"\}/);
  assert.match(item, /if \(!threadOpenFor\(view\.summary\.status, typeof project\.showcasedAt === "number"\)\) return null;/);
  // The post's own DS M100 section, with the post page's toast.
  assert.match(item, /<PostToastProvider>/);
  assert.match(item, /<PostComments key=\{threadId\}/);
});

test("every product page ends with the product's own thread", () => {
  const product = read("components/projects/product/product-page.tsx");
  assert.match(product, /<ProductComments project=\{project\} view=\{view\} viewer=\{viewer\} productId=\{product\.id\} context=\{context\} \/>/);
  // The post context's links count the product's thread, which sits on this page.
  assert.match(product, /useCommentCount\(post \? productThreadId\(postIdOfProject\(id\), productId\) : null, NO_SEED\)/);
  const bits = read("components/innovations/post-product-bits.tsx");
  assert.doesNotMatch(bits, /postHref\(post\.slug\)\}#comments/);
  assert.match(bits, /href="#comments"/);
  assert.match(read("components/innovations/post-product-page.tsx"), /<SampleProductComments post=\{post\} productId=\{product\.id\}/);
  assert.match(read("components/marketplace/sample-product-page.tsx"), /<SampleProductComments post=\{post\} productId=\{product\.id\}/);
});

test("a sample's Explore marketplace page shows its post's seeded conversation", () => {
  const sample = read("components/marketplace/sample-market-page.tsx");
  assert.match(sample, /<ItemComments threadId=\{post\.id\} creator=\{post\.creator\} owner=\{false\} seed=\{sampleSeedOf\(post\.id\)\}/);
});

test("the header's Shared chip counts the same thread the page shows", () => {
  assert.match(read("components/innovations/shared-post-chip.tsx"), /useCommentCount\(postIdOfProject\(project\.id\)/);
});

test("a page's thread links to the page it is on", () => {
  const post = read("components/innovations/comments/post-comments.tsx");
  assert.match(post, /linkPath \?\? \(post\.slug \? postHref\(post\.slug\) : window\.location\.pathname\)/);
  assert.match(post, /Share what you think about this \$\{about\}\./);
});

test("the comments section is a positioned box, so the composer's screen-reader-only parts never make the window scroll", () => {
  const src = readFileSync(new URL("../../src/components/innovations/comments/item-comments.tsx", import.meta.url), "utf8");
  assert.match(src, /const SECTION = "relative /);
});

test("the app's main scroll box is positioned, so hidden absolute text inside any page never makes the window scroll", () => {
  const shell = readFileSync(new URL("../../src/components/dashboard/app-shell.tsx", import.meta.url), "utf8");
  assert.match(shell, /id="main-content"\s+tabIndex=\{-1\}\s+className="relative min-h-0 flex-1 overflow-y-auto/);
});
