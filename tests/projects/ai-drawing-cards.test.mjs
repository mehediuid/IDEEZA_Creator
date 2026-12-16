// DRAW (owner 2026-12-08, on the AI workspace's four "Drawing … · 1 min 53 s" cards: "these don't look good here
// either; a minimal animation in every card would be nice — and concept generation keeps failing"). The free image
// service's queue swings from seconds to minutes; a render is now waited for up to ten minutes (render-wait.ts) and
// one given up is cancelled on the horde. Each card is the finished concept card's shape with the reading canvas's
// dot field where its picture will be (drawing-card.tsx).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const W = await import("../../.tmp-test/lib/create/render-wait.js");

test("DRAW-1: a render waits up to ten minutes, the pages a little longer, and a render given up is cancelled on the horde", () => {
  assert.equal(W.RENDER_BUDGET_MS, 10 * 60_000);
  assert.ok(W.RENDER_POLL_CEILING_MS > W.RENDER_BUDGET_MS, "the server gives up first and says why");
  assert.equal(W.RENDER_SLOW_MS, 60_000);
  const gen = read("src/lib/create/image-gen.ts");
  assert.match(gen, /const HORDE_BUDGET_MS = RENDER_BUDGET_MS;/);
  assert.doesNotMatch(gen, /HORDE_BUDGET_MS = 120_000/);
  assert.match(gen, /export async function pollRender\(job: RenderJob\)/);
  assert.match(gen, /if \(job\.provider === "aihorde" && job\.ref\) await hordeCancel\(job\.ref\);\s*throw new RenderError\("busy"/);
  assert.match(gen, /hordeFetch\(`\/generate\/status\/\$\{ref\}`, \{ method: "DELETE"/);
  for (const page of ["src/components/mobile/ai/use-concept-flow.ts", "src/components/create/concept-chat.tsx"]) {
    const src = read(page);
    assert.match(src, /const POLL_CEILING_MS = RENDER_POLL_CEILING_MS;/, page);
    assert.doesNotMatch(src, /POLL_CEILING_MS = 180_000/, page);
  }
});

test("DRAW-2: the workspace canvas gives each product one frame in the picture's shape, the field moving inside it, the picture landing in it", () => {
  // Owner 2026-12-08, on the card with a small dot slot beside the name: "in Google Flow the card always keeps its
  // size and the animation runs inside it, the words lightly on it or under it".
  const canvas = read("src/components/ai-workspace/canvas.tsx");
  assert.match(canvas, /<ConceptFrame\s+key=\{id\}\s+productId=\{id\}/);
  assert.match(canvas, /index=\{ids\.indexOf\(id\)\}/, "each frame keeps its own time");
  assert.match(canvas, /kind: "ready", imageUrl: t\.imageUrl/, "the picture lands in the same frame");
  assert.doesNotMatch(canvas, /<ImageTurn|<BuiltFrom|<DrawingCard/, "no old card in the workspace canvas");
  const card = read("src/components/ai-workspace/drawing-card.tsx");
  // The frame is the card: the picture's shape, a hairline, no box round a slot.
  assert.match(card, /const FRAME =\s*"relative isolate flex aspect-\[16\/10\] w-full [^"]*rounded-2xl border border-solid border-border-subtle bg-bg-surface"/);
  assert.doesNotMatch(card, /bg-bg-surface p-6|w-\[200px\]/, "no outer box, no small slot beside the name");
  // The field across the whole frame: moving while it draws, at rest once it didn't come out; own time per frame.
  assert.match(card, /<DotField around=\{middle\} phase=\{index \* PHASE_STEP\} rest=\{failed\} \/>/);
  const field = read("src/components/ai-workspace/reading-field.tsx");
  assert.match(field, /export function DotField\(\{\s*around,\s*phase = 0,\s*rest = false,/);
  assert.match(field, /\(\(\(t \+ phase\) \/ RING \+ k\) \/ 2\) % 1/);
  assert.match(field, /const still = \(\) => rest \|\| reduced\.matches;/);
  // The picture fades in inside the frame; nothing grows.
  assert.match(card, /absolute inset-0 size-full object-cover transition-opacity/);
  // One quiet caption under the frame: name, a few words, the seconds on the right; no spinner, no pill.
  const caption = card.slice(card.indexOf("The caption"));
  assert.ok(card.indexOf("const FRAME") < card.indexOf("The caption"));
  assert.match(caption, /<h3 className="truncate text-sm font-semibold/);
  assert.match(caption, /text-sm leading-sm tabular-nums text-text-tertiary">\{elapsedLabel\(state\.since, now\)\}/);
  assert.match(card, /"Drawing the picture"/);
  assert.match(card, /"The image service is busy, still drawing"/);
  assert.doesNotMatch(card, /<Spinner|30–60 seconds|rounded-full border/);
  // Didn't come out: what happened in the picture's place, Try again on the right of the caption.
  assert.ok(card.indexOf('"Couldn\'t draw the picture"') < card.lastIndexOf("Try again"), "the action sits after the words, on the right");
  assert.match(card, /<Button id=\{productRetryId\(productId\)\} size="sm" hierarchy="secondary" className="shrink-0" onClick=\{onRetry\}>\s*Try again\s*<\/Button>/);
  for (const reason of ["busy", "unreachable", "filtered", "storage", "provider-credit", "pool-off", "parent-lost", "credits", "cap"]) {
    assert.match(card, new RegExp(`(^|\\s)"?${reason}"?: "`, "m"), reason);
  }
});

test("DRAW-4: a build card's progress is a thin line where its rule would be (owner 2026-12-08: \"so thick in such a small place\")", () => {
  const bar = read("src/components/ideeza/progress-bar.tsx");
  assert.match(bar, /size = "md"/, "the DS bar keeps its Figma size by default");
  assert.match(bar, /size === "sm" \? "h-\[var\(--border-width-2\)\] bg-border-subtle"/);
  const turns = read("src/components/ai-workspace/turns.tsx");
  const bars = turns.match(/<ProgressBar [^>]*\/>/g) ?? [];
  assert.equal(bars.length, 3, "the build of one product, of several, and a change");
  for (const b of bars) assert.match(b, /size="sm"/, b);
  assert.doesNotMatch(turns, /<div className="px-5 pb-4">\s*<ProgressBar/, "no padded thick bar");
  // The line stands where the rule would be: no second rule under it.
  assert.match(turns, /\{!bar && <Divider \/>\}/);
  assert.match(turns, /ruled=\{i === 0 && bar\}/);
});

test("DRAW-3: Try again never carries a Free tag (owner 2026-12-08: \"who told you to put Free on Try again?\"); the credits are said in words", () => {
  const files = ["drawing-card.tsx", "turns.tsx", "product-view.tsx", "agent-chat.tsx", "conversation.tsx"].map((f) => [f, read(`src/components/ai-workspace/${f}`)]);
  for (const [f, src] of files) {
    assert.doesNotMatch(src, /Try again\s*<CreditBadge/, `${f}: no tag beside Try again`);
    assert.doesNotMatch(src, /label: "Try again", credits: 0/, `${f}: no tag on the inline Try again`);
    assert.doesNotMatch(src, /Try again · Free|it's free/, `${f}: no "free" with Try again`);
  }
  // What really happened to the credits: a picture that didn't come out took none (a product's credits go when its
  // build starts); a piece that didn't finish is tried again without taking more.
  const card = read("src/components/ai-workspace/drawing-card.tsx");
  assert.match(card, /busy: "The free image service was too busy to finish\. No credits were used\."/);
  assert.doesNotMatch(card, /CreditBadge/);
  const run = read("src/components/ai-workspace/use-run.ts");
  assert.match(run, /the picture didn't come out\. No credits were used\. Press Try again on its card\./);
  assert.match(run, /didn't finish\. Trying it again on its tab uses no more credits\./);
  assert.doesNotMatch(run, /it's free/);
  assert.match(read("src/components/ai-workspace/product-view.tsx"), /Trying again uses no more credits\./);
  // The build card still hides the piece line it shows itself, old wording and new.
  assert.match(read("src/components/ai-workspace/turns.tsx"), /\/: the \.\+ didn't finish\\\. Try\/,/);
});

test("QA 2026-12-15: a poll the network drops doesn't fail a picture still being drawn", () => {
  // One dropped poll (a reload, a restart, a phone between masts) turned a render still going on the
  // server into "didn't come out". Both pages now ask again next round; only RENDER_POLL_NET_TRIES
  // drops in a row count as unreachable.
  const wait = readFileSync("src/lib/create/render-wait.ts", "utf8");
  assert.match(wait, /export const RENDER_POLL_NET_TRIES = 5;/);
  for (const file of ["src/components/mobile/ai/use-concept-flow.ts", "src/components/create/concept-chat.tsx"]) {
    const src = readFileSync(file, "utf8");
    const poll = src.slice(src.indexOf("async function pollUntilReady"), src.indexOf("async function pollUntilReady") + 1200);
    assert.match(poll, /let dropped = 0;/, file);
    assert.match(poll, /try \{\s*res = await fetch\(/, file);
    assert.match(poll, /if \(dropped >= RENDER_POLL_NET_TRIES\) throw new FailedRender\("unreachable"\);/, file);
    assert.match(poll, /dropped = 0;/, file);
  }
});
