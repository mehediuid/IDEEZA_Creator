// The phone opens an IDEEZA AI run on the run screen and never charges twice (phone AI flow, phase 0): the chat route
// picks by record, the old CL-008 chat refuses a run, both places that start a phone idea begin a run, the old
// results screen hands a run back to its run screen, and a chat holds one live build at a time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

test("ROUTE-1 the chat page renders the route, which picks the run screen by record", () => {
  const page = read("app/m/ai/chat/[chatId]/page.tsx");
  assert.match(page, /MAiChatRoute/);
  assert.doesNotMatch(page, /<AiChat\b/);
  const route = read("components/mobile/ai/chat-route.tsx");
  assert.match(route, /useAiRun\(chatId\)/);
  assert.match(route, /run \? <RunScreen chatId=\{chatId\} \/> : <AiChat chatId=\{chatId\} \/>/);
});

test("ROUTE-2 the old chat refuses a run (its Build would book a second build)", () => {
  const chat = read("components/mobile/ai/chat.tsx");
  assert.match(chat, /export function AiChat\b[\s\S]{0,400}useAiRun\(chatId\)[\s\S]{0,200}if \(!hydrated \|\| run\) return null/);
});

test("ROUTE-3 both phone starts begin a run right after the chat is made", () => {
  for (const f of ["components/mobile/ai/start.tsx", "components/mobile/project/products-tab.tsx"]) {
    const src = read(f);
    assert.match(src, /createChat\([\s\S]{0,600}if \(PHONE_RUNS\) beginRun\(/, f);
  }
  assert.match(read("lib/mobile-ai/runs.ts"), /export const PHONE_RUNS = true/);
});

test("ROUTE-4 the old results screen sends a run back to its run screen", () => {
  const src = read("components/mobile/ai/deliverables.tsx");
  assert.match(src, /isWorkspaceChat\(job\.chatId\)/);
  assert.match(src, /router\.replace\(`\/m\/ai\/chat\/\$\{/);
});

test("ROUTE-5 a chat holds one live build: a second startBuild returns the one booked", () => {
  const src = read("lib/create/history.tsx");
  assert.match(src, /const bookedNow = new Map<string, BuildJob>\(\)/);
  assert.match(src, /buildsRef\.current\.find\(\(b\) => b\.chatId === input\.chatId && liveBuild\(b\)\) \?\?\s*bookedNow\.get\(input\.chatId\)/);
  assert.match(src, /bookedNow\.set\(input\.chatId, job\)/);
});

test("ROUTE-6 the phone engine never builds by itself before Start (D5: the plan shows even with no questions)", () => {
  const keeper = read("components/mobile/ai/run/keeper.tsx");
  assert.match(keeper, /useRun\(chatId, \{ autoStart: false \}\)/);
  const engine = read("components/ai-workspace/use-run.ts");
  assert.match(engine, /const autoStart = opts\?\.autoStart !== false/);
});
