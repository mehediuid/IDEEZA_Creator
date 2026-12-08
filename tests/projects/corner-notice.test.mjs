// CORNER (owner 2026-12-08, on the "Build ready to review · RC Car is ready · Open build" toast sitting over Home's
// heading and prompt: "weird; it shouldn't cover the content all at once; show it somewhere else, simply, minimal,
// premium"). The attention toast and the daily summary are one quiet card in the bottom-right corner, over the video
// renders' slot; "ready to review" goes to the bell by itself after a few seconds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), "utf8");

test("CORNER-1: the toast layer is the bottom-right corner, the attention slot over the renders', never top-centre", () => {
  const layout = read("app/layout.tsx");
  const layer = layout.slice(layout.indexOf("function ToastLayer()"), layout.indexOf("export default function RootLayout("));
  assert.match(layer, /fixed bottom-8 left-8 right-8 z-toast flex flex-col items-end gap-4 md:left-auto/);
  assert.ok(layer.indexOf('id="ideeza-toast-layer-attention"') < layer.indexOf('id="ideeza-toast-layer-render"'), "attention stands on top");
  assert.doesNotMatch(layer, /top-\[132px\]|--toast-main-left/, "no longer top-centre over the page");
  assert.doesNotMatch(read("components/create/attention-banner.tsx"), /useLayerOverMain|--toast-main/);
});

test("CORNER-2: one quiet card — a small mark, two lines, one action on the right, ✕; ready-to-review leaves by itself", () => {
  const card = read("components/notifications/corner-notice.tsx");
  assert.match(card, /rounded-xl border border-solid border-border bg-bg-surface py-3 pl-6 pr-3 shadow-3/);
  assert.match(card, /md:w-\[360px\]/);
  assert.doesNotMatch(card, /border-brand|bg-bg-brand-subtle|gradient/, "no coloured edge or tinted tile");
  assert.match(card, /\{action\}\s*<IconButton/, "the action, then ✕, on the right");
  assert.match(card, /export const CORNER_HIDE_MS = 8000;/);
  const banner = read("components/create/attention-banner.tsx");
  assert.match(banner, /<CornerNotice\s+key=/);
  assert.match(banner, /window\.setTimeout\(\(\) => dismissAttention\(toldId\), CORNER_HIDE_MS\)/);
  assert.match(banner, /if \(!toldId \|\| keep \|\| held \|\| !inView\) return;/, "kept by the setting, held while pointed at, counted only in view");
  assert.match(banner, /topAttention\?\.reason === "review" && shownJob\?\.failure !== "system"/, "only good news leaves by itself");
  const popups = read("components/notifications/notice-popups.tsx");
  assert.match(popups, /<CornerNotice\s+tone="info"/, "the daily summary is the same card");
  assert.doesNotMatch(popups, /w-\[540px\]/);
});
