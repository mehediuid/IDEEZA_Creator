// Phase 7 of the phone AI flow (plan PmFmtziwaoe1eygG2KPnnD, "other places on the phone"): every phone place outside
// the run screen speaks the new flow — one price at Start, the picture included, no "1 credit a concept", no Start
// drawing, no Build bar — names the pieces as every screen does (D27: lib/ai-run/status.ts PIECE_NAME in PIECE_ORDER),
// and counts projects and drafts as the web does (CL-082). Read from the source, as the other phone guards do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const status = read("src/lib/ai-run/status.ts");

/** The literal list a source file gives a constant, as written. */
function listOf(src, name) {
  const m = src.match(new RegExp(`${name}[^=]*=\\s*\\[([^\\]]+)\\]`));
  assert.ok(m, `${name} not found`);
  return m[1].split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
}

test("the pure phone lists keep the web's one order and names of pieces (D27)", () => {
  const web = listOf(status, "export const PIECE_ORDER");
  assert.deepEqual(listOf(read("src/lib/manual/phone-product.ts"), "export const PIECE_ORDER"), web);
  const name = (k) => status.match(new RegExp(`(?:"${k}"|\\b${k}):\\s*"([^"]+)"`))[1];
  const faq = read("src/lib/support/faq.ts").match(/export const BUILD_PIECES = "([^"]+)"/)[1];
  const names = web.map(name);
  assert.equal(faq, `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
});

test("phone screens name pieces by PIECE_NAME, never the build table's labels", () => {
  for (const f of [
    "src/components/mobile/product/build-tab.tsx",
    "src/components/mobile/product/piece-screen.tsx",
    "src/components/mobile/product/sample-product.tsx",
    "src/components/mobile/ai/build-log-sheet.tsx",
    "src/components/mobile/ai/history.tsx",
  ]) {
    const src = read(f);
    assert.ok(!/\bITEM_LABELS\b/.test(src), `${f} still reads ITEM_LABELS`);
    assert.ok(src.includes("PIECE_NAME"), `${f} doesn't name pieces by PIECE_NAME`);
  }
});

test("no phone place outside the run screen teaches the old flow's words", () => {
  const files = [
    "src/components/mobile/guide/words.ts",
    "src/components/mobile/guide/guide-strip.tsx",
    "src/components/mobile/account/phone-tour.tsx",
    "src/components/mobile/plans/credit-screens.tsx",
    "src/components/mobile/project/products-tab.tsx",
    "src/lib/support/faq.ts",
    "src/lib/tutorials/content.ts",
  ];
  for (const f of files) {
    const src = read(f)
      .split("\n")
      .filter((l) => !/^\s*\/\//.test(l))
      .join("\n");
    for (const old of [/Start drawing/, /concept drawing/i, /\bCONCEPT_COST\b/, /1 credit (?:for each|a|per) concept/i, /Drawing a concept costs/]) {
      assert.ok(!old.test(src), `${f} still says ${old}`);
    }
  }
  assert.match(read("src/components/mobile/plans/credit-screens.tsx"), /products"\}\s*at Medium|at Medium/);
  assert.match(read("src/components/mobile/account/phone-tour.tsx"), /WHOLE_PRODUCT_COSTS/);
  assert.match(read("src/lib/support/faq.ts"), /charged once when you press Start/);
});

test("Add a product holds the box at one product's price, in the web's words", () => {
  const src = read("src/components/mobile/project/products-tab.tsx");
  assert.match(src, /const price = wholeProductCost\(quality\);/);
  assert.match(src, /You need \$\{price\} credits to start\. You have \$\{balance\}\./);
  assert.match(src, /beginRun/);
});

test("projects count once published and drafts have their own room, as on the web (CL-082)", () => {
  const mine = read("src/components/mobile/project/my-projects.tsx");
  assert.match(mine, /useDraftRoom/);
  assert.match(mine, /Projects: \{room\.held\} of \{room\.allowed\} used · Drafts: \{drafts\.held\} of \{drafts\.allowed\}/);

  const sheet = read("src/components/mobile/project/sheets.tsx");
  assert.match(sheet, /useProjectRoom/);
  assert.match(sheet, /<PublishLimitCard/);
  assert.match(sheet, /Publishing takes 1 of the \$\{room\.allowed\}/);

  const card = read("src/components/mobile/plans/upsell.tsx");
  assert.match(card, /export function PublishLimitCard/);
  for (const words of ["Keep it as a draft", "Free up a project", "stays a draft, with everything it has"]) assert.ok(card.includes(words), words);

  const plans = read("src/components/mobile/plans/plans-screen.tsx");
  assert.match(plans, /published \$\{p\.projects === 1 \? "project" : "projects"\} • \$\{n\(p\.projects \* DRAFTS_PER_PROJECT\)\} drafts/);
  assert.match(plans, /useProjectRoom/);
});

test("History lists a run by its engine words and opens its run screen", () => {
  const src = read("src/components/mobile/ai/history.tsx");
  for (const fn of ["useAiRuns", "runNameOf", "runStatusOf", "runUnsaved"]) assert.ok(src.includes(fn), fn);
  assert.match(src, /\/m\/ai\/chat\/\$\{encodeURIComponent\(b\.chatId\)\}/);
  assert.match(src, /Not saved/);
});
