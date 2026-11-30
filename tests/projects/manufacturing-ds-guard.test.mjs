// Send to Manufacture's forms stay on the design system (owner, 2026-11-29: PCB Details "didn't
// follow our design system, and Yes / No didn't work"). Reads the source, so it needs no compile step.
// - A pick-one choice is the shared ChoiceChips (real role="radio" buttons with the DS Radio).
//   A visually hidden <input type="radio"> inside a <label> with no positioned parent sat outside
//   the page's scroll box, and picking it scrolled the whole window away: the page went blank.
// - Links are the DS Link (A03, brand ink), never the browser-blue text-link look.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../src/components/manufacturing/", import.meta.url));
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
  });
const read = (rel) => readFileSync(join(root, rel), "utf8");

test("the PCB, 3D and Request Quote forms draw their pick-one fields with ChoiceChips, no hidden radio inputs", () => {
  for (const rel of ["choice-chips.tsx", "pcb/fields.tsx", "pcb/pcb-spec-page.tsx", "print/radio-cards.tsx", "choose/request-page.tsx"]) {
    assert.doesNotMatch(read(rel), /type="radio"/, `${rel} has a hidden radio input`);
  }
  assert.match(read("pcb/fields.tsx"), /<ChoiceChips /);
  assert.match(read("print/radio-cards.tsx"), /<ChoiceChips /);
  assert.match(read("choose/request-page.tsx"), /<ChoiceChips /);
});

test("every chip shows the DS Radio and is a real radio button", () => {
  const src = read("choice-chips.tsx");
  assert.match(src, /role="radio"/);
  assert.match(src, /aria-checked=\{on\}/);
  assert.match(src, /<Radio checked=\{on\} disabled=\{off\} decorative/);
});

test("no screen of the feature uses the browser-blue link look", () => {
  for (const f of files(root)) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /text-text-link/, `${f} uses text-text-link instead of the DS Link`);
  }
});

test("greyed chips are Tab stops and their reasons are written for touch screens (U33)", () => {
  const src = read("choice-chips.tsx");
  assert.match(src, /tabIndex=\{off \|\| i === tabAt \? 0 : -1\}/);
  assert.match(src, /\[@media\(pointer:coarse\)\]:flex/);
});

test("the DS Toggle's off track has its own token, visible on dark cards (U38)", () => {
  const toggle = readFileSync(fileURLToPath(new URL("../../src/components/ideeza/toggle.tsx", import.meta.url)), "utf8");
  const tokens = readFileSync(fileURLToPath(new URL("../../src/styles/tokens.css", import.meta.url)), "utf8");
  assert.match(toggle, /--color-toggle-track-off\)/);
  assert.doesNotMatch(toggle, /bg-\[var\(--color-input-border\)\]/);
  assert.ok((tokens.match(/--color-toggle-track-off: var\(--color-gray-500\)/g) ?? []).length >= 2, "both dark blocks lift the track");
});
