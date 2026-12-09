// Phone AI run, round 3 (owner 2026-12-09: "every screen has font-size problems"; the viewer's facts "stuck to each
// other"; the bar on other tabs "just put there"): the setup screens and the piece viewer read from five type roles
// only (S1), the viewer's foot is laid out as S21–S22 say, the bar above the tabs and the AI orb follow S20, and the
// kit's toast title is 14 in primary ink app-wide (S25). This reads the sources, so it needs no compile step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const SRC = new URL("../../src/", import.meta.url);
const read = (path) => readFileSync(new URL(path, SRC), "utf8");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\w])\/\/.*$/gm, "$1");

const RUN = "components/mobile/ai/run/";
const VIEWER_FILES = readdirSync(new URL(RUN, SRC)).filter((f) => f === "viewer.tsx" || /^view-.*\.tsx$/.test(f));
const ALLOWED = new Set(["screenTitle", "section", "bodyLg", "body", "meta"]);

test("the setup screens and the viewer use only the five type roles (S1)", () => {
  for (const f of ["setup-steps.tsx", ...VIEWER_FILES]) {
    const src = code(read(RUN + f));
    const used = new Set([...src.matchAll(/\bT\.(\w+)/g)].map((m) => m[1]));
    const banned = [...used].filter((r) => !ALLOWED.has(r));
    assert.deepEqual(banned, [], `${f} uses ${banned.join(", ")}`);
    assert.doesNotMatch(src, /<Badge\b|<CreditBadge\b/, `${f}: no 11 px badge, no credit badge in a button`);
  }
  // The box field is the only 16/400 text: no other run screen reads at bodyLg.
  for (const f of ["setup-steps.tsx", ...VIEWER_FILES]) assert.doesNotMatch(code(read(RUN + f)), /T\.bodyLg/, f);
});

test("the question and the plan: Recommended in brand ink, the cost said once on Start (S3, S4)", () => {
  const src = code(read(RUN + "setup-steps.tsx"));
  assert.match(src, /cn\(T\.meta, "text-text-brand"\)\}>Recommended</);
  assert.match(src, /`Start · \$\{creditsWords\(cost\)\}`/);
  assert.match(src, /You have \$\{creditsWords\(balance\)\}\./);
  assert.doesNotMatch(src, /credits after|1 product · |products · \$\{creditsWords/);
  // One name: the top bar's, unless the main product of several is named apart.
  assert.match(src, /own\.toLowerCase\(\) === name\.toLowerCase\(\) \? name : own/);
});

test("the viewer: the pieces are tabs, the title the product (its switcher when several); the foot is verdict · numbers · control and Ask (S21, S22)", () => {
  const src = code(read(RUN + "viewer.tsx"));
  assert.match(src, /onAsk: \(what: \{ part: PickedPart \} \| \{ piece: ViewerPiece \}\) => void;/);
  assert.match(src, /onAsk\(\{ piece \}\)/);
  assert.match(src, /onAsk\(\{ part: tagOf\(picked, productId, "3d"\) \}\)/);
  assert.match(src, /`Ask about the \$\{nameOf\(piece\)\}`/);
  // A case part by its name, an electronic part by its BOM ref (round 3 audit M9; m-run-viewer-audit.test.mjs).
  assert.match(src, /`Ask about \$\{pickedWords\?\.short\}`/);
  assert.doesNotMatch(src, /Ask about this/);
  assert.doesNotMatch(src, /\} of \$\{pieces\.length\}/, "no foot switcher, no \"2 of 7\"");
  // Owner 2026-12-10: "PCB ▾" made every switch two taps — the pieces are M14 tabs that scroll, the dropdown is the product's.
  assert.match(src, /<MobileTabs[\s\S]*?onChange=\{onPiece\}[\s\S]*?scroll/);
  assert.match(src, /<div data-no-swipe>/, "scrolling the tabs never swipes to another piece");
  assert.match(src, /const several = !!onProduct && r\.products\.length > 1;/);
  assert.match(src, /onClick=\{\(\) => setPopup\("products"\)\}/);
  assert.doesNotMatch(src, /"pieces"|Switch product/, "no piece dropdown, no product row in ⋯");
  // Owner 2026-12-10: the Concept is no tab once there is a 3D Module; a small button on the 3D view opens it, and back.
  assert.match(src, /const tabPieces = hasModule \? pieces\.filter\(\(p\) => p !== "concept"\) : pieces;/);
  assert.match(src, /onClick=\{\(\) => onPiece\("concept"\)\}>\s*Concept\s*<\/Button>/);
  assert.match(src, /onClick=\{\(\) => onPiece\("3d"\)\}>\s*3D Module\s*<\/Button>/);
  // "Smaller, and regular — not medium everywhere": tabs at 12 regular, the foot's words and numbers at 12.
  assert.match(src, /scroll\s+size="sm"/);
  assert.match(code(read("components/mobile/kit/tabs.tsx")), /size === "sm" \? T\.meta : T\.rowTitle/);
  assert.doesNotMatch(src, /<dd className=\{cn\(T\.body/);
  assert.match(code(read(RUN + "view-check.tsx")), /<span className=\{cn\(T\.meta, "min-w-0 flex-1 truncate", ok \|\| notRun/);
  // Parts are picked on the 3D Module only.
  assert.match(src, /const pickable = is3d && piece !== "pcb";/);
  // Each piece's facts under their labels.
  for (const label of ["Parts", "Nets", "Size", "Case", "Files", "Board"]) assert.ok(src.includes(`label: "${label}"`), label);
  assert.ok(!/factsLine/.test(src), "no run-on facts line");
  // A building piece opens on its forming drawing.
  assert.match(src, /if \(item\.status !== "ready"\) return <Forming /);
});

test("a picked 3D part is ringed in the web's selection look, without its filled halo (S22)", () => {
  const src = code(read(RUN + "view-model.tsx"));
  assert.match(src, /import \{ Rings \} from "@\/components\/create\/model-panel\/model-overlays";/);
  assert.doesNotMatch(src, /<Grounds/, "the web's halo filled a phone's view with a violet glow");
  assert.match(src, /onBoxes=\{setBoxes\}/);
  assert.match(src, /<Rings selected=\{boxes\.selected\} \/>/);
});

test("the bar above the tabs: words in primary ink, an error mark only; the orb a DS Badge count (S20)", () => {
  const pill = code(read("components/mobile/ai/build-pill.tsx"));
  assert.doesNotMatch(pill, /text-text-error|bg-bg-error-subtle|bg-bg-warning-subtle/, "never red words on a red wash");
  assert.match(pill, /const act = pill\.act \?\? null;/);
  const bar = code(read("components/mobile/tab-bar.tsx"));
  assert.match(bar, /<Badge tone=\{attentionTone === "warning" \? "warning" : "brand-solid"\}/, "a question brand, only issues warning (M16)");
  assert.doesNotMatch(bar, /bg-bg-error/, "no red dot on the orb");
  assert.match(bar, /\["asks", "plan", "q", "issue", "change", "paused"\]/);
});

test("the kit's toast title is Body 14 in primary ink, app-wide (S25)", () => {
  const src = code(read("components/mobile/kit/toast.tsx"));
  assert.match(src, /<p className=\{cn\(T\.body, "text-text-primary"\)\}>\{toast\.title\}<\/p>/);
  assert.doesNotMatch(src, /T\.bodyStrong/);
});
