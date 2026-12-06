// DS Banner (M01) and Textarea, as redrawn on 2026-12-05 (owner, on the AI workspace: "the warning
// design looks very bad — improve it, we'll update the design system if needed"; "quality and Send are
// best inside the text box"). Reads the source, so it needs no compile step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../src/components/ideeza/", import.meta.url));
const read = (f) => readFileSync(join(root, f), "utf8");

test("Banner: a faint wash of the tone, a soft tone edge, the tone in the icon only", () => {
  const b = read("banner.tsx");
  for (const [border, icon] of [
    ["success", "success"],
    ["warning", "warning"],
    ["blue", "blue"],
    ["error", "error"],
  ]) {
    assert.ok(
      b.includes(`border-[color:color-mix(in_srgb,var(--color-border-${border})_calc(var(--opacity-disabled)*100%),transparent)]`),
      `${border}: the edge is the tone's border at the DS disabled opacity`,
    );
    assert.ok(
      b.includes(`bg-[color:color-mix(in_srgb,var(--color-icon-${icon})_calc(var(--opacity-pressed)*100%),transparent)]`),
      `${icon}: the fill is the tone's colour at the DS pressed opacity`,
    );
  }
  assert.doesNotMatch(b, /bg-\[var\(--color-bg-(success|warning|info|error)-subtle\)\]/, "no full-strength subtle slab");
  assert.doesNotMatch(b, /rounded-full/, "no solid disc behind the icon");
  assert.match(b, /items-start/, "the icon sits on the title's first line, not in the middle of a long message");
  assert.match(b, /<Icon icon=\{t\.glyph\} size=\{18\} \/>/);
});

test("Textarea: a footer for controls inside the box", () => {
  const t = read("text-input.tsx");
  assert.match(t, /footer\?: React\.ReactNode;/);
  assert.match(t, /\(footer != null \|\| header != null\) && "flex-col"/, "the box stacks the text over its controls (and a header over the text)");
  assert.match(t, /header\?: React\.ReactNode;/, "a header slot above the text, inside the box (a picked part's tag)");
  assert.match(t, /\{footer != null && <div className="flex items-center/, "the controls render inside the same box");
});
