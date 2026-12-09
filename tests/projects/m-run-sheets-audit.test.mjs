// Phone AI run, round 3 audit (2026-12-09) on the sheets, the setup screens and the run off its own screen: the
// Decision sheet says what waits once (M5), no toast repeats an answer (H2), Steps and costs names the product only
// with several (M15), the setup screens show progress once with the step forward as the one brand fill (M18, L1), the
// Save sheet names the product once (L5), the AI tab's pieces leave Assembly out (M14). And the owner's newest word on
// the Feed: nothing over the clip — the run shows on the AI orb (a thin ring, the DS Badge) and, on other tabs, as a
// full-bleed bar flush on the tab bar (M11), the name alone over its state, the build's overall % (M1), a question in
// brand and an issue in warning (M16). This reads the sources and the compiled pure words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = new URL("../../src/", import.meta.url);
const read = (path) => readFileSync(new URL(path, SRC), "utf8");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\w])\/\/.*$/gm, "$1");

const F = await import("../../.tmp-test/lib/mobile-ai/flow.js");

test("SHEETS-1 the Decision sheet: the topic as its title, Recommended as a plain row, no foot line, no toast (M5, H2)", () => {
  const src = code(read("components/mobile/ai/run/sheets.tsx"));
  assert.doesNotMatch(src, /Nothing waits for you now/, "no toast saying the answer again");
  assert.doesNotMatch(src, />Suggested</, "the setup's word: Recommended");
  assert.match(src, /text-text-brand"\)\}>Recommended</);
  assert.doesNotMatch(src, /"Included"/);
  assert.doesNotMatch(src, /\{q\.waits\}/, "the foot line repeated the conversation");
  assert.match(src, /needs\.length > 1 \? `\$\{i \+ 1\} of \$\{needs\.length\}` : null/, "1 of n only with several waiting");
  assert.match(src, /many \? \(need\.kind === "question" \? need\.q\.productName : need\.row\.productName\) : null/);
  assert.match(src, /cn\(CARD, "border-border bg-bg-surface"\)/, "the recommended part as a plain row, not a brand-tint card");
  assert.match(src, /askOf\(q\.text, q\.productName\)/);
  assert.match(src, /filter\(\(k\) => k !== "assembly"\)/, "Fix it never names Assembly (M14)");
});

test("SHEETS-2 Steps and costs: the product named only with several, credits in words (M15)", () => {
  const src = code(read("components/mobile/ai/run/sheets.tsx"));
  assert.match(src, /const many = r\.products\.length > 1;/);
  assert.match(src, /\{labelOf\(l\.label\)\}/);
  assert.match(src, /l\.credits \? creditsWords\(l\.credits\) : "No credits"/);
  assert.match(src, /`\$\{creditsWords\(spent\)\} spent`/);
  assert.doesNotMatch(src, /`\$\{l\.credits\} credits`|`\$\{spent\} credits spent`/);
});

test("SHEETS-3 the setup screens: no status under the name, progress once, Choose the rest a ghost on the left (M18, L1)", () => {
  const src = code(read("components/mobile/ai/run/setup-steps.tsx"));
  assert.doesNotMatch(src, /status="Waiting for your answers"|status="Ready to start"|status=\{label\}/);
  assert.match(src, /<Button hierarchy="ghost" size="lg" onClick=\{rest\}>\s*Choose the rest for me/);
  assert.match(src, /<Button size="lg" className="ml-auto" disabled=\{!canGo\} onClick=\{go\}>/);
  assert.doesNotMatch(src, /\{count\.at \+ 1\} of \{count\.of\}\s*<\/p>/, "the segmented bar alone, its words for screen readers");
  assert.match(src, /role="progressbar"/);
  assert.doesNotMatch(src, /<Checkbox checked decorative disabled/, "no checkbox that does nothing on the main product");
});

test("SHEETS-4 Save names the product once; the AI tab's pieces leave Assembly out (L5, M14)", () => {
  const save = code(read("components/mobile/ai/save-sheet.tsx"));
  assert.match(save, /single \? "Save" : `Save \$\{count\} products`/);
  assert.match(save, /"It becomes the project's first product\."/);
  assert.match(save, /"It joins the project as a new product\."/);
  assert.doesNotMatch(save, /`\$\{product\} becomes its first product\.`|`\$\{product\} joins it as a new product\.`/);
  const start = code(read("components/mobile/ai/start.tsx"));
  assert.match(start, /PIECE_ORDER\.filter\(\(k\) => k !== "assembly"\)\.map/);
});

test("BAR-1 the Feed: nothing over the clip; the run's bar only docks flush on the tab bar", () => {
  const feed = code(read("components/mobile/feed/feed-home.tsx"));
  assert.doesNotMatch(feed, /<QueuePill/, "no queue pill over the clip");
  const pill = code(read("components/mobile/ai/build-pill.tsx"));
  assert.match(pill, /if \(!shown \|\| !slot\) return null;/, "no slot (the Feed): no floating card");
  assert.doesNotMatch(pill, /fixed inset-x-0|rounded-xl|shadow-2|motion-safe:animate-spin|Loading03Icon|Spinner/, "no card, no shadow, no spinner");
  assert.match(pill, /border-t-\[length:var\(--border-width-1\)\] border-solid border-border-subtle bg-bg-page/, "a hairline on top, the tab bar's background");
  assert.match(pill, /<Button hierarchy="secondary" size="sm" className=\{HIT\} onClick=\{open\}>/);
  assert.match(pill, /size-\[32px\]/, "a plain 32 pt picture");
});

test("BAR-2 the orb: a thin determinate ring in DS ink where no bar is drawn, the Badge tone by what waits (M16)", () => {
  const bar = code(read("components/mobile/tab-bar.tsx"));
  assert.match(bar, /const ring = bar && !foot && bar\.pill\.tone === "working"/);
  assert.match(bar, /stroke="var\(--color-icon-brand\)"/);
  assert.match(bar, /stroke="var\(--color-border-subtle\)"/);
  assert.match(bar, /strokeWidth="2"/);
  assert.match(bar, /pathLength=\{100\}/);
  assert.match(bar, /motion-safe:transition-\[stroke-dashoffset\]/, "still with reduced motion");
  assert.doesNotMatch(bar, /drop-shadow|blur|gradient/i, "no glow");
  assert.match(bar, /!docked && "shadow-overlay"/, "bar and tabs read as one: no shadow between them");
});

test("BAR-3 the bar's words: the name alone over its state, the overall %, a question brand and an issue warning", () => {
  const b = F.runPillWords("VoxLamp", { kind: "building", percent: 62 });
  assert.equal(b.title, "VoxLamp");
  assert.equal(b.detail, "Building · 62 %");
  assert.equal(b.percent, 62);
  const q = F.runPillWords("VoxLamp", { kind: "question", topic: "Power", text: "Use Wall adapter?" });
  assert.deepEqual([q.title, q.detail, q.state, q.mark, q.act], ["VoxLamp", "Needs you · Power", "Needs you", "brand", "Answer"]);
  const i = F.runPillWords("VoxLamp", { kind: "issue", count: 1, place: "PCB", head: "Traces too close" });
  assert.deepEqual([i.detail, i.mark, i.act], ["Needs you · PCB", "warning", "Review"]);
  assert.equal(F.runPillWords("VoxLamp", { kind: "issue", count: 2, place: "PCB" }).detail, "Needs you · 2 issues");
  const r = F.runPillWords("VoxLamp", { kind: "ready" });
  assert.deepEqual([r.title, r.detail, r.act], ["VoxLamp", "Ready", "Open"]);
  assert.equal(F.runPillWords("VoxLamp", { kind: "stopped", percent: 93 }).detail, "Stopped · 93 %");
  for (const s of [b, q, i, r]) assert.doesNotMatch(`${s.title} ${s.detail}`, /free|the PCB ·|the BOM ·/i);
});
