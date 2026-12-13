// The product's label beside its name on the owner's page (dev team's gap list, item 29, 2026-12-13): Draft while
// the project or the product is a draft, else Public (on Innovations or Explore marketplace) or Private.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const P = await import("../../.tmp-test/lib/manual/product-label.js");
const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));

const base = { status: "minted", showcased: false, mainListed: false, copiesListed: false, publishedAt: 100, addedAt: 50 };

test("LABEL-1: Draft, Public, Private", () => {
  assert.equal(P.productLabelOf({ ...base, status: "draft" }), "Draft");
  assert.equal(P.productLabelOf({ ...base, addedAt: 150 }), "Draft", "added after the project was published");
  assert.equal(P.productLabelOf(base), "Private");
  assert.equal(P.productLabelOf({ ...base, showcased: true }), "Public");
  assert.equal(P.productLabelOf({ ...base, mainListed: true }), "Public");
  assert.equal(P.productLabelOf({ ...base, copiesListed: true }), "Public");
});

test("LABEL-2: only on the owner's product page, beside the name", () => {
  const page = read("components/projects/product/product-page.tsx");
  assert.match(page, /viewer\.kind === "local-owner" && <ProductLabelChip project=\{project\} view=\{view\} product=\{product\} \/>/);
  assert.doesNotMatch(read("components/marketplace/market-project-page.tsx"), /ProductLabelChip/);
});
