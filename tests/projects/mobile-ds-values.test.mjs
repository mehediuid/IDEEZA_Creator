// Design-system values only on the phone (/m). Owner, 2026-12-01: "use the design system's colours,
// nothing of your own" — then the audit (context/handoff/ds-audit-2026-12-01.md) found colours,
// opacities, layers and motion of our own, and Tailwind's own scale beside the DS's. The rules are
// shared with the web guard (web-ds-values.test.mjs) in ds-values-rules.mjs.
//
// Box sizes up to 96 px (owner 2026-12-01, "Yes, snap them") are a size the DS itself uses.
// Pictures, charts and skeletons above 96 px are content sizes and not checked.
// Kept as they are, on purpose: the splash and the onboarding art (CL-009, the owner's design),
// and the drawn phone status bar and home indicator.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLASS_RULES, filesUnder, ownMixes, ownSizes, violations } from "./ds-values-rules.mjs";

/** The owner's approved art and the drawn device chrome keep their own values. */
const ART = new Set([
  "components/mobile/account/onboarding.tsx",
  "components/mobile/account/parts.tsx",
  "components/mobile/status-bar.tsx",
  "components/mobile/home-indicator.tsx",
]);

const FILES = [...filesUnder("components/mobile"), ...filesUnder("app/m")].filter((p) => !ART.has(p));

test("/m uses design-system colours, opacities, layers, shadows, motion, breakpoints and box sizes only", () => {
  const bad = [];
  for (const path of FILES) for (const v of violations(path)) bad.push(`${path}: ${v}`);
  assert.deepEqual(bad, [], `values outside the design system:\n${bad.join("\n")}`);
});

test("the rules catch what they are for", () => {
  const sample = (cls) => CLASS_RULES.some(([, rx]) => new RegExp(rx.source, rx.flags).test(cls));
  for (const cls of ["bg-gray-800", "text-white", "bg-black/50", "opacity-50", "z-10", "-z-10", "shadow-sm", "backdrop-blur-sm", "duration-300", "ease-out", "leading-none", "rounded-[10px]", "lg:flex"]) {
    assert.ok(sample(cls), `${cls} should be caught`);
  }
  for (const cls of ["bg-bg-page", "opacity-0", "opacity-[var(--opacity-muted)]", "z-sticky", "-z-sticky", "shadow-1", "shadow-modal", "duration-fast", "ease-decelerate", "leading-md", "rounded-full", "md:flex", "w-1/2"]) {
    assert.ok(!sample(cls), `${cls} is the DS's own`);
  }
  for (const cls of ["h-[56px]", "min-h-[52px]", "size-[38px]", "w-[88px]", "h-14", "h-[1px]", "size-14"]) assert.equal(ownSizes(cls).length, 1, `${cls} should be caught`);
  for (const cls of ["h-[48px]", "size-[28px]", "min-h-[44px]", "w-[64px]", "h-24", "w-[240px]", "h-full", "w-1/2", "h-[var(--border-width-1)]"]) assert.equal(ownSizes(cls).length, 0, `${cls} is the DS's own`);
  assert.equal(ownMixes("color-mix(in_srgb,var(--color-bg-page)_calc(var(--opacity-muted)*100%),transparent)").length, 0);
  assert.equal(ownMixes("color-mix(in_srgb,var(--color-black)_70%,transparent)").length, 1);
});
