// The Super Admin panel at every width (2026-12-23): what keeps its pages inside the screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

test("RESP-1 the panel's tables sit closer on a laptop and keep the row menu in view when they scroll", () => {
  assert.ok(src("components/admin/admin-shell.tsx").includes("<DenseTables.Provider value>"));
  const kit = src("components/freelance/kit.tsx");
  assert.ok(kit.includes("createContext(false)"), "the creator's own tables stay as they were");
  assert.ok(kit.includes("sticky right-0 z-sticky"), "the menu column is held at the right edge");
});

test("RESP-2 the sidebar starts folded from 768 to 1280 px, and that never changes the kept choice", () => {
  const hook = src("components/dashboard/sidebar-collapsed.ts");
  const adaptive = hook.slice(hook.indexOf("const NARROW"));
  assert.ok(adaptive.includes("(min-width: 768px) and (max-width: 1279.98px)"));
  assert.ok(!adaptive.includes("localStorage"));
  assert.ok(src("app/globals.css").includes('aside[data-admin-sidebar][data-collapsed="false"]:not([data-narrow-open])'));
});

test("RESP-3 a page header's actions wrap instead of pushing the page sideways", () => {
  assert.ok(src("components/ideeza/page-header.tsx").includes("max-w-full shrink-0 flex-wrap"));
});

test("RESP-4 a dialog's title never runs under its close button", () => {
  assert.ok(src("components/ideeza/dialog.tsx").includes("pr-[var(--touch-min)]"));
});
