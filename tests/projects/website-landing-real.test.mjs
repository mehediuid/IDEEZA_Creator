// The landing page shows the real product (owner 2026-12-06): every section
// main had stays, in main's order; the hero's product window sits right under
// the prompt bar; What You Can Do, Ownership and Manufacturing lead with real
// IDEEZA screens that exist on disk, with the honest lines (AI concept, test
// network, sample manufacturers) and without the invented proof they had.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("every section main had is still on the landing page, in main's order, with the additions among them", () => {
  const page = read("src/app/landing/page.tsx");
  const order = [
    "<LandingNav />",
    "<LandingHero />",
    "<BackedBy />",
    "<ForEveryone />",
    "<WhatYouCanDo />",
    "<ProblemSolution />",
    "<Ownership />",
    "<CreatorCommunity />",
    "<Manufacturing />",
    "<Ecosystem />",
    "<Events />",
    "<MobileApp />",
    "<StartFree />",
    "<Questions />",
    "<FinalCta />",
    "<LandingFooter />",
  ];
  let at = -1;
  for (const tag of order) {
    const next = page.indexOf(tag);
    assert.ok(next > at, `${tag} is on the page after the section before it`);
    at = next;
  }
});

const SECTIONS = ["hero.tsx", "what-you-can-do.tsx", "ownership.tsx", "manufacturing.tsx"];

test("every real screen the landing page names exists, and each section says what it is", () => {
  const files = Object.fromEntries(SECTIONS.map((f) => [f, read(`src/components/landing/${f}`)]));
  const srcs = new Set(Object.values(files).flatMap((f) => [...f.matchAll(/"(\/landing\/real\/[a-z-]+\.webp)"/g)].map((m) => m[1])));
  assert.ok(srcs.size >= 16, `found ${srcs.size} real screens`);
  for (const src of srcs) assert.ok(existsSync(new URL(`../../public${src}`, import.meta.url)), `${src} exists`);

  assert.match(files["what-you-can-do.tsx"], /before anything is charged/);
  assert.match(files["ownership.tsx"], /Selling runs on a test network today\./);
  assert.match(files["manufacturing.tsx"], /The manufacturers shown are samples\./);
});

test("the sections no longer carry invented proof or the Figma typo", () => {
  const manufacturing = read("src/components/landing/manufacturing.tsx");
  const drawn = manufacturing.replace(/^\/\/.*$/gm, "");
  for (const made of ["Piter Anderson", "$12.40", "94 / 100", "AI Generated"]) {
    assert.ok(!drawn.includes(made), `manufacturing draws no "${made}"`);
  }
  assert.doesNotMatch(drawn, /\b0\.\d ?s\b/, "manufacturing claims no generation speed");
  const ownership = read("src/components/landing/ownership.tsx").replace(/^\/\/.*$/gm, "");
  assert.doesNotMatch(ownership, /nft-card\.webp|Passive Income|Protected IP/);
  assert.doesNotMatch(read("src/components/landing/what-you-can-do.tsx").replace(/^\/\/.*$/gm, ""), /firmware a matching/);
});

test("the hero's window comes right after the prompt bar, and the drone stage after the window", () => {
  const hero = read("src/components/landing/hero.tsx");
  const bar = hero.indexOf("<HeroPromptBar />");
  const window = hero.indexOf("<ProductStages />");
  const drone = hero.indexOf("drone.png");
  assert.ok(bar > 0 && window > bar && drone > window, "prompt bar → product window → drone");
  assert.match(hero, /usePrefersReducedMotion/);
  assert.match(hero, /useOnScreen/);
  assert.match(hero, /function HeroPromptBar/);
});

test("the hero has one prompt bar and no caption; the run's six stages sit under the screen", () => {
  const hero = read("src/components/landing/hero.tsx");
  const drawn = hero.replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  assert.doesNotMatch(drawn, /WindowPromptBar/, "no second prompt bar in the window (owner 2026-12-06)");
  assert.doesNotMatch(drawn, /Real screens/i, "no caption saying they are real screens");
  assert.equal((drawn.match(/<form\b/g) ?? []).length, 1, "one prompt form");
  const stages = [...hero.matchAll(/label: "([A-Za-z0-9 ]+)",\n\s+src: "\/landing\/real\//g)].map((m) => m[1]);
  assert.deepEqual(stages, ["Idea", "Schematic", "Board", "Code", "3D Module", "Marketplace"]);
  assert.doesNotMatch(drawn, /padStart/, "the stages carry no numbers (owner 2026-12-06)");
  assert.match(drawn, /\.animate\(\[\{ transform: "translateX\(-100%\)" \}/, "the shown stage's line fills over time");
  assert.match(drawn, /run\.onfinish = \(\) => setActive/, "the next stage comes when the line is full");
  const panel = drawn.indexOf('role="tabpanel"');
  const list = drawn.indexOf('role="tablist"');
  assert.ok(panel > 0 && list > panel, "the stages come under the screen, not under the prompt bar");
});

test("Ownership's deck and Manufacturing's steps play only from 1280 with motion allowed, and stack below it", () => {
  assert.match(read("src/components/landing/use-media.ts"), /min-width: 1280px/);
  const ownership = read("src/components/landing/ownership.tsx");
  assert.match(ownership, /useMediaQuery\(WIDE\)/);
  assert.match(ownership, /useMediaQuery\(REDUCED_MOTION\)/);
  assert.match(ownership, /h-\[300vh\]/, "the deck has a track to land over");
  assert.match(ownership, /sticky top-0/, "the deck's stage stays pinned while the cards land");
  const manufacturing = read("src/components/landing/manufacturing.tsx");
  assert.match(manufacturing, /useMediaQuery\(WIDE\)/);
  assert.match(manufacturing, /xl:hidden/);
});

test("What You Can Do shows six capabilities, each a made-for-the-page render with a real screen on it", () => {
  const src = read("src/components/landing/what-you-can-do.tsx");
  for (const title of ["AI Design Generation", "Engineer Mode", "Digital Ownership", "Sell on the Marketplace", "Hire Freelancers", "Get It Manufactured"]) {
    assert.ok(src.includes(`title: "${title}"`), title);
  }
  const stages = [...src.matchAll(/stage: \{ src: `\$\{ASSETS\}\/(stage-[a-z]+\.webp)`/g)].map((m) => m[1]);
  assert.equal(stages.length, 6, "six stages");
  for (const f of stages) assert.ok(existsSync(new URL(`../../public/landing/what-you-can-do/${f}`, import.meta.url)), `${f} exists`);
  for (const kind of ["main", "physical", "virtual"]) {
    assert.ok(existsSync(new URL(`../../public/landing/ownership/kind-${kind}.webp`, import.meta.url)), `kind-${kind}.webp exists`);
  }
});

test("Start Free and Questions take their numbers from the plan data, never typed in", () => {
  for (const f of ["start-free.tsx", "questions.tsx"]) {
    const src = read(`src/components/landing/${f}`);
    assert.match(src, /from "@\/lib\/create\/plans"/, f);
    assert.match(src, /WHOLE_PRODUCT_COSTS/, f);
    assert.doesNotMatch(src, /\$(8|10|20)\b/, `${f} types no plan price`);
  }
});
