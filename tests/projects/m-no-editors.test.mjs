// No manual edit on the phone (owner 2026-12-09, phone AI flow v2.1): nothing the phone app loads reaches the PCB,
// 3D or code editors, and the phone never offers "Edit manually"; "Edit on a computer" is the only mention, and
// "Build manually" is said only where it explains that it works on a computer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const BANNED = ["components/pcb/pcb-app.tsx", "components/3d/three-app.tsx", "components/code/code-app.tsx"];
const EXT = [".tsx", ".ts", "/index.tsx", "/index.ts"];

function files(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.(tsx?|mts)$/.test(name)) out.push(p);
  }
  return out;
}

function resolveSpec(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = join(ROOT, spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null;
  if (existsSync(base) && statSync(base).isFile()) return base;
  for (const e of EXT) if (existsSync(base + e)) return base + e;
  return null;
}

// Runtime imports only: `import type …` and `export type …` pull nothing in; a dynamic import() counts.
function importsOf(file) {
  const src = readFileSync(file, "utf8");
  const out = [];
  const re = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^'"]*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
  for (let m; (m = re.exec(src)); ) {
    if (m[2]) continue;
    const spec = m[3] ?? m[4];
    const to = resolveSpec(file, spec);
    if (to) out.push(to);
  }
  return out;
}

test("NOEDIT-1 nothing the phone loads reaches an editor", () => {
  const starts = [...files(join(ROOT, "app/m")), ...files(join(ROOT, "components/mobile"))];
  const seen = new Map(starts.map((f) => [f, null]));
  const queue = [...starts];
  while (queue.length) {
    const f = queue.shift();
    for (const to of importsOf(f)) {
      if (seen.has(to)) continue;
      seen.set(to, f);
      queue.push(to);
    }
  }
  for (const b of BANNED) {
    const target = join(ROOT, b);
    if (!seen.has(target)) continue;
    const path = [];
    for (let at = target; at; at = seen.get(at)) path.unshift(relative(ROOT, at));
    assert.fail(`${b} is reached from the phone: ${path.join(" → ")}`);
  }
});

test("NOEDIT-2 the phone never offers Edit manually; Build manually only where it says it works on a computer", () => {
  for (const f of files(join(ROOT, "components/mobile"))) {
    const src = readFileSync(f, "utf8");
    assert.doesNotMatch(src, /["'>]Edit manually\b/, relative(ROOT, f));
    if (/["'>]Build manually\b/.test(src)) assert.match(relative(ROOT, f), /project\/products-tab\.tsx$/, relative(ROOT, f));
  }
});
