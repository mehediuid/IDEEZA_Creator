// The phone's IDEEZA AI run screen, round 3 (owner 2026-12-09: fonts inconsistent everywhere, the Start toast, a Stop
// bar that pushes, the chat box doing nothing, the conversation behind ⋯, spend shown loudly; judge spec S1–S28):
// one scroll with the product on top and the conversation under it, the AI tab's chat box in every state with Stop in
// its send slot, the strip over it when something waits, and three sizes of type.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const RUN = ["components/mobile/ai/run/run-screen.tsx", "components/mobile/ai/run/run-view.tsx", "components/mobile/ai/run/conversation.tsx"];

test("RUN-1 the run screen uses only the three sizes (16/600 titles, 14 reading, 12 meta; the box's field 16)", () => {
  const banned = /\bT\.(hero|amountHero|display|title|bodyStrong|rowTitle|name|caption|micro|label|overline)\b/;
  for (const f of RUN) {
    const src = read(f);
    const hit = src.match(banned);
    assert.equal(hit, null, `${f}: ${hit?.[0]}`);
    assert.doesNotMatch(src, /<Tag[^>]*size="lg"/, `${f}: Tag lg`);
    // A price is said inside its button only on a priced go-ahead (Make the change, owner 2026-12-10).
    assert.equal((src.match(/<CreditBadge/g) ?? []).length, f.endsWith("conversation.tsx") ? 1 : 0, `${f}: credit badges`);
  }
});

test("RUN-2 no Start toast, no Stop bar, no 'You can leave anytime': Start is said once in the conversation", () => {
  const screen = read("components/mobile/ai/run/run-screen.tsx");
  assert.doesNotMatch(screen, /Started\. You can leave/);
  assert.doesNotMatch(screen, /<BottomBar/);
  assert.doesNotMatch(screen, /You can leave anytime/);
  assert.match(read("components/mobile/ai/run/conversation.tsx"), /Started\. You can leave: I'll send a notice when I need you or when it's ready\./);
});

test("RUN-3 the chat box is there in every state of the run, and its send turns into Stop while work runs", () => {
  const screen = read("components/mobile/ai/run/run-screen.tsx");
  const main = screen.slice(screen.indexOf("function RunMain"));
  assert.match(main, /footer=\{[\s\S]{0,1600}<PromptBox[\s\S]{0,400}onStop=\{onStop\}/);
  assert.match(main, /const onStop = thinking \? \(\) => r\.stopChange\(thinking\.id\) : r\.working && !r\.paused \? \(\) => r\.stop\(\) : undefined/);
  // Words typed during a build stay in the box, as on the web.
  assert.match(main, /Changes open once this build finishes\. Your words are kept\./);
  const box = read("components/mobile/ai/prompt-box.tsx");
  assert.match(box, /onStop && !trimmed \?/);
  assert.match(box, /enhanceOnText && !trimmed/);
});

test("RUN-4 the conversation is on the run screen: no IDEEZA AI sheet, no ⋯ row for it, a change priced inline", () => {
  const screen = read("components/mobile/ai/run/run-screen.tsx");
  assert.match(screen, /<Conversation\b/);
  assert.doesNotMatch(screen, /AiSheet|label: "IDEEZA AI"/);
  assert.doesNotMatch(read("components/mobile/ai/run/sheets.tsx"), /export function AiSheet/);
  const conv = read("components/mobile/ai/run/conversation.tsx");
  assert.match(conv, /Make the change/);
});

test("RUN-9 the run reads in time order: the work where it started, the newest above the chat box (owner 2026-12-09)", () => {
  const screen = read("components/mobile/ai/run/run-screen.tsx");
  // No picture or tiles pinned at the top: the work is in the conversation.
  assert.doesNotMatch(screen, /<Hero\b|<PieceTiles\b|<ProductChips\b/);
  assert.match(screen, /<div ref=\{logRef\} className="flex min-h-full flex-col justify-end/, "short runs sit at the foot, by the chat box");
  assert.match(screen, /if \(root\) root\.scrollTop = root\.scrollHeight;/, "opens on the newest");
  assert.match(screen, /if \(endRef\.current\) root\.scrollTop = root\.scrollHeight;/, "follows what comes while you are at the end");
  assert.match(screen, /New below/, "scrolled up, a DS button says something new came");
  assert.match(screen, /\bquiet\b/, "the chat box at rest is not lit");
  const conv = read("components/mobile/ai/run/conversation.tsx");
  // One full grid, at the newest point where work ended in a version (owner 2026-12-10, "after a change").
  assert.match(conv, /case "build":\s+return latest === "build" \? <CurrentWork \{\.\.\.work\} \/> : <BuildFolded /);
  assert.match(conv, /\{c\.status === "running" && <ChangeProgress /);
  assert.doesNotMatch(conv, /Show \{hidden\} earlier|LATEST = /, "a chat scrolls; only older versions fold");
  // An older version keeps its own picture in its row; a new look that didn't come out never takes it away (audit H1).
  assert.match(conv, /picture=\{v1\?\.conceptImageUrl \|\| main\.imageUrl \|\| null\}/);
  assert.match(read("components/mobile/ai/run/run-view.tsx"), /if \(!built && product\.conceptStatus === "failed"\)/);
});

test("RUN-5 no spend on the page: Steps and costs and Versions live in ⋯; no Tracker, Pieces list or Needs card", () => {
  const screen = read("components/mobile/ai/run/run-screen.tsx");
  const view = read("components/mobile/ai/run/run-view.tsx");
  assert.doesNotMatch(view, /credits spent/);
  assert.doesNotMatch(view, /export function (Tracker|PiecesList|NeedsCard|InfoRows)\b/);
  assert.match(screen, /label: "Versions"/);
  assert.match(screen, /label: "Steps and costs"/);
  // Six tiles: the Concept and the five pieces, no Assembly tile (Assembly is a step).
  const grid = read("components/mobile/ai/run/piece-grid.tsx");
  assert.match(grid, /const GRID_ORDER = PIECE_ORDER\.filter\(\(k\) => k !== "assembly"\);/);
  assert.match(grid, /kind="concept"/);
});

test("RUN-6 one brand fill, always the step forward; every other button small and quiet (owner 2026-12-09)", () => {
  const screen = read("components/mobile/ai/run/run-screen.tsx");
  assert.match(screen, /<Button size="md" hierarchy="primary" onClick=\{\(\) => setSheet\(\{ kind: "save" \}\)\}>/, "Save is always the brand fill");
  assert.doesNotMatch(screen, /quietTop|quiet=\{/, "Save no longer steps back for the strip");
  assert.doesNotMatch(screen, /key: "draw"/, "a picture that didn't come out is said once, on the picture");
  const view = read("components/mobile/ai/run/run-view.tsx");
  assert.match(view, /<Button size="sm" hierarchy="secondary" className=\{cn\(HIT, "shrink-0"\)\} onClick=\{it\.go\}>/, "the strip's action");
  assert.match(view, /<Button hierarchy="secondary" size="sm" className=\{cn\(HIT, "mt-2"\)\} onClick=\{onRetry\}>/, "the picture's Try again");
  for (const f of ["run-view.tsx", "conversation.tsx", "view-model.tsx"]) {
    const src = read("components/mobile/ai/run/" + f);
    assert.doesNotMatch(src, /hierarchy="primary"|<Button size="(lg|xl)"(?![^>]*hierarchy)/, f + ": no brand fill on the page");
  }
  // The viewer's own buttons (its sheets keep their one footer primary, M09).
  const viewer = read("components/mobile/ai/run/viewer.tsx");
  assert.match(viewer, /<Button hierarchy="secondary" size="sm" className=\{HIT\} onClick=\{\(\) => r\.redraw\(productId\)\}>/);
  assert.match(viewer, /<Button hierarchy="secondary" size="sm" className=\{HIT\} onClick=\{onRetry\}>/);
  assert.match(viewer, /<Button hierarchy="secondary" size="sm" className=\{cn\(HIT, "ml-auto shrink-0"\)\} onClick=\{\(\) => onAsk\(\{ piece \}\)\}>/);
  assert.match(read("components/mobile/ai/run/buttons.ts"), /after:-inset-y-3/, "a 32 pt button keeps a 44 pt touch area");
});

test("RUN-8 answers are one bubble of lines (no caption over a bubble); IDEEZA AI says what it picked", () => {
  const conv = read("components/mobile/ai/run/conversation.tsx");
  assert.match(conv, /const items = arrange\(r, turnsOf\(r\)\);/);
  assert.match(conv, /<dl aria-label="Your answers"/);
  assert.match(conv, /I picked the rest: \{t\.picks\}\./);
  assert.doesNotMatch(conv, /my pick</, "IDEEZA AI's picks never in your bubble");
  assert.doesNotMatch(conv, /\{t\.reply && <span/, "no caption over a bubble");
});

test("RUN-7 a part or piece asked about from the viewer is a chip inside the box", () => {
  const screen = read("components/mobile/ai/run/run-screen.tsx");
  assert.match(screen, /chips=\{attachedLabel \? <PartChip label=\{attachedLabel\} onRemove=\{\(\) => setAttached\(null\)\} \/> : undefined\}/);
  assert.match(screen, /`Ask about \$\{/);
});

test("RUN-10 the run's chat box reads at 14 like its conversation; iPhone never zooms into it (owner 2026-12-09)", () => {
  const box = read("components/mobile/ai/prompt-box.tsx");
  assert.match(box, /className=\{cn\(T\.body, "min-h-\[20px\] text-text-primary", "block w-full/, "every phone box reads at 14");
  assert.match(read("components/ideeza/text-input.tsx"), /const s = text === "md" \? \{ \.\.\.SIZES\[size\], text: SIZES\.md\.text, lh: SIZES\.md\.lh \} : SIZES\[size\];/);
  assert.match(read("components/ideeza/search-input.tsx"), /const bigText = size === "xl" && fieldText === "step";/);
  assert.match(read("components/mobile/mobile-root.tsx"), /<FieldTextContext\.Provider value="md">/, "the phone's fields, all at 14; the web keeps each size's own");
  assert.match(read("components/mobile/mobile-root.tsx"), /useIOSNoZoom\(\);/);
  const zoom = read("components/mobile/ios-no-zoom.ts");
  assert.match(zoom, /maximum-scale=1/);
  assert.match(zoom, /if \(!isIOS\(navigator\.userAgent, navigator\.maxTouchPoints\)\) return;/, "other phones keep their viewport");
});

test("RUN-11 the run's ⋯ is about this run only; credits are asked for above the chat box; pieces and thinking look tappable (owner 2026-12-09)", () => {
  const screen = read("components/mobile/ai/run/run-screen.tsx");
  for (const gone of ['label: "History"', 'label: "New idea"', 'label: "Buy credits"']) assert.ok(!screen.includes(gone), `${gone} is not in the run's ⋯`);
  assert.match(screen, /const credit = creditItemOf\(r, lowAt, /, "the strip above the chat box says when credits are short, out or low");
  const view = read("components/mobile/ai/run/run-view.tsx");
  assert.match(view, /export function creditItemOf\(/);
  assert.match(view, /action: "Buy credits",\n    go: \(\) => buy\(need \?\? 0\),/);
  // Each piece is a picture of itself you tap to open (owner 2026-12-10, direction B): never a bare name.
  const grid = read("components/mobile/ai/run/piece-grid.tsx");
  assert.match(grid, /aria-label=\{`Open the \$\{name\}\. \$\{words\}/, "each tile says it opens and what state it is in");
  const talk = read("components/mobile/ai/run/conversation.tsx");
  assert.match(talk, /function ThoughtSteps\(/);
  assert.match(talk, /aria-expanded=\{open\}/, "'Thought about it · 3 steps' opens its steps");
});


test("RUN-12 the results are pictures: one full grid of what you have now, older versions fold, a change is a small card (owner 2026-12-10, B + D2–D5)", () => {
  const grid = read("components/mobile/ai/run/piece-grid.tsx");
  // The pieces' own pictures: the Schematic and the PCB drawn as the viewer draws them, the 3D Module a still kept
  // once per version, the BOM and the Firmware their real first lines.
  assert.match(grid, /sheetPictureOf\(job, bp, version\)/);
  assert.match(grid, /boardPictureOf\(job, bp, version\)/);
  assert.match(grid, /onSnapshot=\{\(url\) => keepStill\(stillKey, url\)\}/);
  assert.match(grid, /requestIdleCallback/, "drawn after the screen, never in the way of a tap");
  // D5: what the version redid is marked; D4: while a change runs the version you have keeps its pictures.
  assert.match(grid, /Updated\n\s*<\/Badge>/);
  assert.match(grid, /const frozen = \(k: BuildItemKind\) => !!running && !!own && running\.redoes\.includes\(k\);/);
  assert.match(grid, /pieces being redone/);
  assert.match(grid, /piece stays as it is" : `\$\{left\} pieces stay as they are`/);
  // D2: several products = one switcher over the same grid, whole names, a row that scrolls.
  assert.match(grid, /role="radiogroup"\s+aria-label="Products"/);
  // Older versions fold to one row with Restore (when it isn't the current one) and View.
  assert.match(grid, /export function FoldedVersion\(/);
  const conv = read("components/mobile/ai/run/conversation.tsx");
  assert.match(conv, /if \(b\.kind === "decision" && RESTORED\.test\(b\.text\)\) return b\.id;/, "a restore brings the full grid to the bottom");
  assert.match(conv, /Restored Version \$\{restored\[1\]\}\. No credits were used\./);
  // A change that didn't come out: said truthfully (its credits were refunded) and asked again in one tap.
  assert.match(conv, /Version \$\{n\} stays\. Your credits are back\./);
  assert.match(conv, /r\.talk\(c\.ask, \{ productId: c\.productId \}\)/);
  assert.doesNotMatch(conv, /Restore Version \{/, "no inline Restore link: the folded row has it");
});

test("RUN-13 a change says its price inside a white Make the change, as the web's card (owner 2026-12-10)", () => {
  const conv = read("components/mobile/ai/run/conversation.tsx");
  assert.match(conv, /<Button hierarchy=\{white\} size="sm" className=\{HIT\} onClick=\{onConfirm\}>\s*Make the change\s*<CreditBadge credits=\{change\.credits\} \/>/);
  assert.doesNotMatch(conv, /you'll have \$\{/, "the price is not said again under the plan");
  const buttons = read("components/mobile/ai/run/buttons.ts");
  assert.match(buttons, /resolvedTheme === "dark" \? "inverse" : "secondary"/, "the DS white button: inverse on dark, white with its edge on light");
});
