// The AI workspace keeps BOTH the dev flow's requirements and the panel's design
// (owner 2026-12-03, angry: "one time the UI comes and the requirements don't,
// the next time the requirements come and the UI doesn't"). Reads the source,
// so it needs no compile step. Each test names the dev-flow screen part or the
// client list's fix (#n, context/artifacts/DpTQwHZbhdLUyrM65LxgU2.md) it guards.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../src/", import.meta.url));
const read = (rel) => readFileSync(join(root, rel), "utf8");
const ws = (f) => read(`components/ai-workspace/${f}`);
/** A file's code without its comment lines. */
const code = (src) =>
  src
    .split("\n")
    .filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l))
    .join("\n");

test("header: every part of the dev flow's top bar, with its fixes (s2 s3 #3 #4 #5 #10 #13 #14 #20 #21)", () => {
  const h = ws("header.tsx");
  assert.match(h, /"All products"/, "the product switcher (All products + each) is gone");
  // Owner 2026-12-05: the ring with its percent and the status line ("100% · Needs you · confirm …") are not
  // needed there (the needs badge, the product tabs' marks and the card above the composer say it); the build's
  // facts move up beside the name, so the header is one line and the product has the room.
  assert.doesNotMatch(h, /ProgressRing|splitStatus|role="status"/, "no ring and no status line in the header (owner 2026-12-05)");
  assert.match(h, /md:\[grid-template-areas:'name_actions'\]/, "one line: name, the build's facts | actions");
  assert.match(h, />\s*Steps and costs\s*</, "Steps and costs must be a named link beside the name (#21)");
  assert.match(h, /builtInOf\(r\.job, r\.run\)/, "the build time says how long it waited for you (#3)");
  // Owner 2026-12-05: no quality (each change is drawn at the chat box's quality), no "n credits spent" (each turn
  // says what it used; the total is in Steps and costs), no credits left or Buy credits (the account menu has them;
  // the chat box warns when they run low or out).
  assert.doesNotMatch(h, /QUALITY_INFO|quality`/, "the header names no quality");
  assert.doesNotMatch(h, /credits"\} spent|credits left|<InfoTip|BuyCreditsButton/, "the header says nothing of credits");
  const t = ws("turns.tsx");
  assert.match(t, /<AiHead at=\{turn\.at\} used=\{usedIn\(turn, r\)\} \/>/, "each IDEEZA AI turn says what it used");
  assert.match(t, /credits"\} used`/);
  assert.match(t, /costLines\(null, r\.job\)\.spent/, "the build as charged, the same lines Steps and costs adds up");
  assert.match(
    ws("steps-drawer.tsx"),
    /\[builtInOf\(r\.job, r\.run\), waitedOf\(r\.run\), `\$\{credits\(spent\)\} spent`\]/,
    "the total is in Steps and costs, not the balance",
  );
  const c = ws("conversation.tsx");
  assert.match(c, /<CreditNotice r=\{r\} \/>\s*<Textarea/, "the credit notice sits right on top of the chat box");
  assert.match(c, /-mb-\[var\(--radius-xl\)\]/, "tucked under the box's rounded top");
  assert.match(c, /runningLow\(r\.balance, lowAt\)/, "low = your Running low at number");
  assert.match(c, /BANNER_TONES\[need !== null \|\| out \? "error" : "attention"\]/, "the DS Banner's tones");
  assert.match(c, /<BuyCreditsButton/, "one way out: Buy credits");
  assert.doesNotMatch(c + t, /OutOfCreditsLine/, "no second out-of-credits line in a card or under the box");
  assert.match(h, /HandIcon/, 'the dev flow\'s "1 needs you" button (#6)');
  assert.match(h, /\{needsWordsOf\(needs\)\}/, '"n need you": every product\'s questions and issues as one list (owner 2026-12-05)');
  assert.match(ws("needs.ts"), /n === 1 \? "1 needs you" : `\$\{n\} need you`/);
  assert.match(h, /downloadAllFiles/, "the dev flow's Download: every ready file in one .zip");
  assert.match(h, />\s*Save\s*</);
  assert.match(h, /<SaveStep/, "Save opens the save step (New project / A project I have)");
  assert.match(h, />\s*Publish\s*</, "Publish, after Save (#10)");
  assert.match(h, /<PublishDialog/, "Publish opens the project page's own Publish choices");
  assert.match(h, /Publish waits until the build finishes\./, "#13");
  assert.match(h, /const one = !many \|\| productId !== "all"/, "All products shows only the run's own parts (s2)");
});

test("IDEEZA AI rail: named, your idea first, question and change cards (priced), the composer (#1 #2 #6 #7 #9 #16 #22)", () => {
  const c = ws("conversation.tsx");
  const t = ws("turns.tsx");
  // The conversation keeps its name (owner 2026-12-06: the chat keeps its design); only the agent transcript (H11) says
  // "Conversation".
  assert.match(c, /SHOW\.agentChat \? "Conversation" : "IDEEZA AI"/);
  assert.match(c, /<Conversation r=\{r\} acts=\{acts\} \/>/, "the conversation itself is turns.tsx");
  assert.match(t, /function YourIdea/);
  assert.match(c, /Use this part/);
  assert.match(c, /Pick another part/);
  assert.match(c, /Why this one\?/);
  assert.match(t, /Make the change/);
  assert.match(t, /Change cancelled\. Nothing was charged\./);
  assert.match(c, /<Textarea\b/, "the composer is the DS Textarea, as the web Messages composer (owner 2026-12-04)");
  for (const f of [c, t]) assert.doesNotMatch(f, /AI-generated/, '#22: no "AI-generated · n credits" line; status notes are free (#2)');
  // Laid out as AI builders lay out their work (owner 2026-12-04: "one card after another looks bad",
  // then "basic — make it beautiful, a better UX, show the information a better way").
  assert.match(t, /function YouSaid/, "your words in a bubble on the right");
  assert.match(t, /items-end gap-2 pl-10/);
  assert.match(t, /export function turnsOf/, "the messages grouped into turns: yours, then IDEEZA AI's");
  assert.match(t, /const TURN_GAP = 10 \* 60_000/, "a reply long after the last starts a new turn with its own time");
  assert.match(t, /function AiHead/, "IDEEZA AI's mark, name and time once per turn");
  assert.match(t, /function BuildCard/, "ONE build card for the run, not a line per piece");
  assert.match(t, /const BUILD_LINES = \[/, "the lines the build card shows for itself are not said again");
  assert.match(t, /<ProgressBar size="sm" value=\{t\.progress\}/, "a bar while it builds: a thin line (owner 2026-12-08)");
  assert.match(t, /function PieceList/, "its pieces as a list, each one's state in a DS Badge");
  assert.match(t, /Didn&apos;t finish<\/Badge>\s*\{row\.retry && \(\s*<Button[^>]*onClick=\{row\.retry\}>\s*Try again\s*<\/Button>/, "a piece that didn't finish can be tried again from its row, with no price tag (owner 2026-12-08)");
  assert.match(t, /function ProductTask/, "several products: a row per product, each opening its pieces");
  assert.match(
    t,
    /const needs = working \|\| failed \|\| tasks\.some\(\(t\) => t\.issues > 0\)/,
    "open while it works or waits on the maker, folded once all is done",
  );
  assert.match(t, /function VersionCard/, "a change ends in the version it made");
  assert.match(t, /Restore/);
  assert.match(t, /function RunningChange/, "a change at work shows the pieces it redoes, with a bar");
  assert.match(t, /function Decision/, "what was decided is said back in one small row");
  assert.match(t, /function Suggestions/, "once nothing waits, changes to try, each a priced card");
  assert.doesNotMatch(t, /function Folded|function Steps/, "no card per message, no generic steps line");
  assert.match(c, /<QualityMenu value=\{r\.changeQuality\}/, "the dev flow's quality menu beside the box");
  assert.match(c, /aria-label="Steps and costs"/, "the dev flow's build-details button, named (#21)");
});

test("the conversation column is drawn from the design system's parts (owner 2026-12-04: \"the text box isn't from the DS, most of the chat is outside it — why?\")", () => {
  const c = ws("conversation.tsx");
  const t = ws("turns.tsx");
  // The composer: the DS Textarea and DS buttons, no hand-drawn field or toolbar.
  assert.doesNotMatch(c, /<textarea\b/, "no raw textarea: the DS Textarea");
  // Owner 2026-12-05: quality and Send sit inside the text box, under the words (the DS Textarea's footer).
  assert.match(
    c,
    /footer=\{[\s\S]*?<QualityMenu[\s\S]*?aria-label="Steps and costs"[\s\S]*?SentIcon[\s\S]*?\}\s*\/>/,
    "quality, Steps and costs and Send live in the Textarea's footer",
  );
  assert.doesNotMatch(c, /PromptBar/, "not the old chat page's hand-drawn composer");
  assert.match(c, /variant="button"/, "the quality menu opens from a DS Button");
  // The question and the issue: DS Banners (M01) with DS Buttons.
  assert.match(c, /<Banner\s+tone="attention"/, "an issue is the DS Banner's attention tone");
  assert.match(c, /<Banner\s+tone="info"/, "a question waiting on you is the DS Banner's info tone");
  // The chat: the Messages bubble, the DS Avatar, Badges, Dividers, Tags, Banner; no hand-drawn dots, tiles or lines.
  assert.match(t, /bubbleClass\(true, true\)/, "your words in the panel's chat bubble (Messages)");
  assert.match(t, /<Avatar initials="AI"/, "IDEEZA AI's mark is the DS Avatar");
  assert.match(
    t,
    /<Badge tone="warning" icon=\{<Icon icon=\{AlertCircleIcon\} size=\{12\} \/>\}>\s*\{issuesWords\(row\.issues \?\? 1\)\}/,
    'a piece with an issue: "⚠ 1 issue", then Review',
  );
  assert.match(t, /<Banner tone="error"/, "a change whose drawing failed is the DS Banner's error");
  assert.match(t, /<Tag key=\{t\} size="md" onClick/, "things to try are DS Tags");
  assert.doesNotMatch(t, /function PieceDot|function Stack/, "no hand-drawn status dots or overlapped pictures");
  // Inside the conversation a line between parts is the DS Divider (the column's own edges are layout, as every rail's).
  assert.doesNotMatch(t, /border-t border-solid|border-b border-solid/, "a line between parts is the DS Divider");
  for (const [name, src] of [
    ["conversation.tsx", c],
    ["turns.tsx", t],
  ]) {
    assert.doesNotMatch(src, /size-\[(20|24|32)px\][^"]*rounded-(full|lg)[^"]*bg-bg-/, `${name}: no hand-drawn icon tiles`);
  }
  // The one kit card (the DS has no card for a step of work) is drawn once.
  assert.equal((t.match(/rounded-xl bg-bg-subtle/g) ?? []).length, 1, "one kit card, drawn once");
});

test("product view: the dev flow's tab row, no stepper, All products cards (s2 s3 #8 #18 #19 #23)", () => {
  const p = ws("product-view.tsx");
  assert.match(p, /function ProductGrid/);
  assert.match(p, /<ProgressBar/, "a product card shows a bar while it builds (#8)");
  assert.match(p, /p\.description/, "a product card says what the product is in one line");
  // Owner 2026-12-06: no "Draft" tag on a product's card or beside its tabs; a card says only what it needs.
  assert.doesNotMatch(code(p), />Draft</, "no Draft tag in the product view");
  assert.match(p, /if \(needs\.length === 0\) return null;/);
  // Each card marks the piece with an open issue (owner 2026-12-06: it went missing once).
  assert.match(p, /<PieceMark item=\{i\} review=\{review\.includes\(i\.kind\)\} \/>/);
  const st = read("lib/ai-run/status.ts");
  // The dev flow's Model · Schematic · Board · Picture, then Code · Parts (#19), in the owner's names (2026-12-06:
  // Board → PCB, 3D → 3D Module, Picture → Concept).
  const labels = [...st.slice(st.indexOf("export const TABS")).matchAll(/label: "([^"]+)"/g)].slice(0, 6).map((m) => m[1]);
  assert.deepEqual(labels, ["3D Module", "Schematic", "PCB", "Concept", "Code", "Parts"]);
  assert.match(p, /TABS\.filter/);
  // 2026-12-05: the panel's tab strip — one row that never wraps; where it can't show every tab, it fades at the edge
  // and a pointer gets ‹ › (the product page's own behaviour); the selected tab is always scrolled into view (#26).
  assert.match(p, /<TabStrip\b[\s\S]*?idOf=\{tabId\}[\s\S]*?panelOf=\{\(\) => panelId\}/, "the tabs label the one panel");
  assert.doesNotMatch(p, /ConceptThumb|FilesTab/, "the picture is its tab; the files are the dev flow's Downloads");
  // The stepper under the piece was REMOVED by the owner (2026-12-06, "Yes, remove it"): it repeated the tabs' marks;
  // the conversation's build card lists every piece (Assembly included) and Downloads counts the files (#23).
  assert.doesNotMatch(p, /function BuildStepper|Build steps of|function StepDot/, "no stepper under the piece");
  // One order on every list of pieces: the header tabs' (D2), Assembly last (owner 2026-12-09, "Yes, fix them": the
  // tabs and the build card listed the same pieces in two orders on one screen).
  assert.match(st, /STEP_ORDER[^\n]*\["wiring", "pcb", "3d", "concept", "parts", "code", "assembly"\]/, "the pieces' order");
  assert.match(st, /PIECE_ORDER[^\n]*\["wiring", "pcb", "3d", "parts", "code", "assembly"\]/, "the same order without the concept");
  assert.match(p, /Try again/);
  assert.match(ws("workspace.tsx"), /has3d \? "3d"/, "the build opens on the 3D model once there is one (#18)");
});

test("issues in plain words, versions free to restore, steps and costs named (#15 #16 #17 #21)", () => {
  const blocks = ws("review-blocks.tsx");
  assert.match(blocks, /Issues to review/);
  // Review 2026-12-06: "Credits aren't returned for issues" read as a defence; the lead says what a fix costs.
  assert.match(blocks, /lead="Every fix is priced before it runs\."/);
  assert.doesNotMatch(blocks, /Credits aren't returned/);
  assert.match(blocks, /What to do:/);
  assert.match(blocks, /Technical details/);
  assert.match(blocks, /Restore/);
  assert.match(blocks, /Every check passed\. Nothing to review\./, "the rail says when nothing needs review");
  const steps = ws("steps-drawer.tsx");
  assert.match(steps, /<Drawer/);
  assert.match(steps, /Spent on this idea/);
  assert.match(steps, /builtInOf\(r\.job, r\.run\), waitedOf\(r\.run\)/, "steps and costs say how long it waited for you (#3)");
  // Review 2026-12-06: the wait is said once, in Steps and costs, never in the header, and "Built in" is the first build only.
  assert.match(read("lib/ai-run/status.ts"), /waited \$\{spanWords\(waited\)\} for your answer/);
  assert.match(read("lib/ai-run/status.ts"), /const firsts = \(run\?\.versions \?\? \[\]\)\.filter\(\(v\) => v\.n === 1\)/);
  assert.doesNotMatch(ws("header.tsx"), /waitedOf/);
});

test("the dev flow's layout: header across, conversation | product | right rail, question pinned above the composer (S2 S3 #6 #7 #26)", () => {
  const w = ws("workspace.tsx");
  assert.match(w, /md:col-span-full md:row-start-1/, "the header runs across every column, as the dev flow's");
  assert.match(w, /md:grid-cols-\[var\(--chat-w\)_minmax\(0,1fr\)_var\(--layout-card-min\)\]/, "three columns with the right rail");
  // Owner 2026-12-05: Ready to explore fell under the product whenever the screen was a little smaller. From 768
  // the right rail is always a column beside the product, folded like the conversation: open, the product takes
  // what is left; hidden to a strip, the product has the whole width.
  assert.match(w, /const useColumns = \(\) => useMedia\("\(min-width: 768px\)"\)/, "from 768 the workspace is columns");
  // Review 2026-12-06: at 1024 the product got ~320 px; the right rail opens by itself only from 1280.
  assert.match(w, /const useRoomy = \(\) => useMedia\("\(min-width: 1280px\)"\)/);
  assert.match(w, /const railShown = railChoice \?\? roomy;/, "the rail starts hidden under 1280, the maker's own choice wins");
  assert.doesNotMatch(w, /useRoomForThree/, "the rail no longer drops under the product on a smaller screen");
  assert.match(w, /aria-label="Hide the side panel"/);
  assert.match(w, /aria-label="Show the side panel"/);
  assert.match(w, /md:grid-cols-\[64px_minmax\(0,1fr\)_64px\]/, "both sides hidden: the product takes the screen");
  assert.match(w, /if \(side\) showRail\(\);/, "Steps and costs opens the rail if it was hidden");
  assert.match(w, /<WorkspaceSide/);
  assert.match(w, /!side && <StepsDrawer/, "without the right rail (under 768), Steps and costs is a drawer");
  assert.match(w, /Show the conversation/, "the conversation can be folded and brought back");
  const side = ws("side-rail.tsx");
  assert.match(side, /<ReadyToExplore/, "the dev flow's Ready to explore");
  assert.match(side, /<Downloads/, "the dev flow's Downloads");
  assert.match(side, /<Issues/);
  assert.match(side, /<Versions/);
  assert.match(ws("explore.tsx"), /"See the picture"[\s\S]*"Turn the 3D model"[\s\S]*"Read the schematic"[\s\S]*"Inspect the board"/);
  assert.match(
    ws("downloads.tsx"),
    /\{issuesWords\(issues\)\}/,
    'a file\'s tag says "1 issue", never Draft (#11; owner 2026-12-05: short copy)',
  );
  assert.doesNotMatch(ws("downloads.tsx"), />Draft</);
  assert.match(w, /!\(many && productId === "all"\)/, "All products has no right rail (s2)");
  assert.match(side, /Steps and costs/);
  assert.match(side, /Escape/, "Esc closes Steps and costs in the rail");
  const c = ws("conversation.tsx");
  assert.match(c, /Hide the conversation/);
  assert.match(c, /const need = currentNeedOf\(needs, needFocus\)/);
  assert.match(c, /<QuestionCard key=\{need\.key\} q=\{need\.q\}/, "the open question is pinned above the composer");
  // Review 2026-12-06: "It's just below" was wrong on All products, where no card shows. The line says what waits
  // and its Answer link opens the product whose question it is; the build's end is worked out live (doneWords).
  const t = ws("turns.tsx");
  assert.match(t, /I need one answer from you\. Everything else carries on\./);
  assert.doesNotMatch(t, /It.s just below/);
  assert.match(t, /acts\.onGoTo\(b\.go/, "the question line's Answer opens the product whose question it is");
  assert.match(t, /function doneWords/, "the build's end line counts what still waits now, questions included");
  assert.match(c, /onGoTo/);
  assert.match(
    ws("canvas.tsx"),
    /!side && product && \([\s\S]{0,120}<ProductBlocks/,
    "the rail's blocks sit under the product only without the right rail",
  );
  // Owner 2026-12-05: one product fills its column, out of the box: tab strip on top, the 3D model and the picture
  // edge to edge under it; the scroll box is a size container for the column's height.
  assert.match(w, /\[container-type:size\]/, "the product column is a size container");
  const pv = ws("product-view.tsx");
  assert.match(
    pv,
    /<section\s+id=\{productPanelId\(product\.id\)\}\s+aria-label=\{product\.name\}\s+className=\{cn\("flex w-full flex-col \[container-type:inline-size\]", nested \? "min-h-0 flex-1" : "h-\[100cqh\] min-h-\[480px\]"\)\}/,
    "one product takes the column's height, no card (under the products' tabs, the rest of it)",
  );
  assert.doesNotMatch(pv, /<section aria-label=\{product\.name\} className=\{CARD\}/, "no box round one product");
  // Then ("Change more"): the tab row is the panel's own tab strip (the product page's: one row that scrolls, never
  // wraps), in a row whose hairline runs on from the conversation's head (both 40 px since the compact pass, owner
  // 2026-12-08); "Needs review" is the link.
  assert.match(pv, /<TabStrip\b/, "the tab row is the panel's tab strip");
  assert.match(
    pv,
    /flex h-\[40px\] shrink-0 items-end border-b border-solid border-border/,
    "40 px, one hairline with the conversation's head",
  );
  assert.match(ws("conversation.tsx"), /h-\[40px\] shrink-0 items-center gap-2 border-b/, "the conversation's head is 40 px too");
  assert.match(pv, /<PieceMark item=\{item\} review=\{review\.includes/, "a tab whose piece needs review says so");
  assert.match(
    read("components/create/model-panel/model-panel.tsx"),
    /quiet=\{fill\}/,
    "the edge-to-edge viewer's toolbar is the quiet one",
  );
  assert.match(pv, /<ModelFill[\s\S]*?\bbare\b[\s\S]*?\bfill\b/, "the 3D model fills the space, edge to edge");
  assert.match(ws("header.tsx"), /AiMagicIcon/, "the header's tile: the product's picture, else the AI mark");
});

test("the panel's design: a compact 40 px header, DS parts, Chat · Product below 768 (#25 #26)", () => {
  const w = ws("workspace.tsx");
  assert.match(w, /md:grid-cols-\[var\(--chat-w\)_minmax\(0,1fr\)\]/);
  assert.match(w, /\["chat", "Chat"\]/);
  assert.match(w, /\["work", "Product"\]/);
  assert.match(ws("header.tsx"), /min-h-\[40px\]/); // compact (owner 2026-12-08: "the top bar as small as it can be")
  assert.match(ws("conversation.tsx"), /h-\[40px\]/, "the conversation's own head sits under the header");
  for (const f of [
    "header.tsx",
    "product-view.tsx",
    "steps-drawer.tsx",
    "review-blocks.tsx",
    "side-rail.tsx",
    "conversation.tsx",
    "workspace.tsx",
  ]) {
    const src = ws(f);
    assert.match(src, /@\/components\/ideeza/, `${f} draws with the design system`);
    assert.doesNotMatch(src, /#[0-9a-fA-F]{6}\b/, `${f} has a colour of its own`);
  }
});

test("the rest of the dev screens: run switcher, card description, tab icons, step notes, Download all, products in History (S1–S4)", () => {
  const h = ws("header.tsx");
  assert.match(h, /switch to another AI run/, 'the name opens your other AI runs, as the dev flow\'s "Name ▾"');
  assert.match(h, /See all in History/);
  const p = ws("product-view.tsx");
  assert.match(ws("use-run.ts"), /description: booked\?\.description/);
  assert.match(p, /KIND_ICON\[t\.key as BuildItemKind\]/, "each tab carries its piece's icon");
  const steps = ws("steps-drawer.tsx");
  assert.match(steps, /function StepNotes/, 'a step\'s check notes fold under it ("Show n notes")');
  assert.match(steps, /Hide notes/);
  assert.match(read("lib/ai-run/status.ts"), /piece: "pcb" as const/);
  const files = ws("downloads.tsx");
  assert.match(files, /export async function downloadAllFiles/, "every ready file in one .zip (the header's Download)");
  assert.match(files, /makeZip/);
  assert.match(read("components/create/history-page.tsx"), /\{e\.products\} products/, "History says how many products a run builds");
});

test("nothing the dev screens or the fixes don't ask for (owner 2026-12-03: requirement only, then improvements)", () => {
  const p = ws("product-view.tsx");
  // The 3D view is the model with no side panel or fullscreen; Explode and picking a part came back by the
  // owner's word (2026-12-06), the pick going to the chat box as a tag.
  assert.match(p, /<ModelFill[\s\S]*?\bbare\b/, "the 3D view: no side panel or fullscreen");
  assert.doesNotMatch(p, /What this covers|coversFor|PartsSummary/, "no side column beside a piece");
  assert.doesNotMatch(p, /FirstBuildNudge/, "no upgrade nudge in the workspace");
  assert.doesNotMatch(p, /The engineered model may differ/);
  assert.doesNotMatch(p, /Open one to see its pieces and files/);
  const mp = read("components/create/model-panel/model-panel.tsx");
  assert.match(mp, /!fullscreen && !bare && rail\("side"\)/);
  assert.match(mp, /withFullscreen=\{!bare\}/, "no fullscreen in the workspace");
  const c = ws("conversation.tsx");
  assert.doesNotMatch(c, /Mic01Icon|MagicWand01Icon|Enhance/, "the composer is the box and Send, as the dev flow's (no voice, no Enhance)");
  assert.doesNotMatch(c, /You see the price before anything is redone/, "prices live on each change card, not under the box");
  assert.doesNotMatch(ws("steps-drawer.tsx"), /Always free/);
  assert.doesNotMatch(ws("downloads.tsx"), /\{row\.what\}/, "a file row: name, format, its tag, download or why not");
});

test("one name per piece everywhere (#19): the drawer's rows take the tabs' names", () => {
  const row = read("components/create/build-rail.tsx");
  const fn = row.slice(row.indexOf("export function PipelineRow"));
  const uses = fn.slice(0, fn.indexOf("\n}\n")).match(/\{label \?\? ITEM_LABELS\[item\.kind\]\}/g) ?? [];
  assert.equal(uses.length, 2, "both the left-out row and the normal row use the label");
  assert.match(ws("steps-drawer.tsx"), /label=\{PIECE_NAME\[k\]\}/);
});

test("History says each AI run's one status (S1 #7 #14)", () => {
  const h = read("components/create/history-page.tsx");
  assert.match(h, /runStatusOf\(/);
  assert.match(h, /e\.status\.text/);
  const st = read("lib/ai-run/status.ts");
  assert.match(st, /Drawing the concept/);
  assert.match(st, /products didn't finish/, "several failures say how many, not a long list");
});

test("an issue is worked on, not only shown: its card above the composer, reached from every Needs review (owner 2026-12-03, #15 #17)", () => {
  const c = ws("conversation.tsx");
  assert.match(c, /function IssueCard/, "the issue's card, pinned where the dev flow keeps its card");
  assert.match(c, /`\$\{at \+ 1\} of \$\{n\} that need you`/, "the card walks the one list: 1 of 3 with ‹ ›");
  assert.doesNotMatch(c, /const ASKING =|function Tray\(/, "no hand-drawn card: the DS Banner");
  for (const words of ["Fix it", "Keep it as is", "Got it"]) assert.ok(c.includes(words), `the card offers ${words}`);
  // Its place is the way to the piece, "Board ›" (owner 2026-12-06: no third button for it).
  assert.match(
    c,
    /open=\{piece \? \{ label: `Show the \$\{pieceInSentence\(piece\)\}`, go: \(\) => onOpen\(row\.productId, piece\) \}/,
  );
  assert.match(c, /\{plan && <CreditBadge credits=\{plan\.credits\} \/>\}/, "Fix it says its price; pressing it is the go-ahead");
  // A design check that hasn't run is not left at Got it: Open the PCB runs it (owner 2026-12-09).
  assert.match(c, /row\.notRun && piece === "pcb"\s*\? \{ label: "Open the PCB", go: \(\) => onOpen\(row\.productId, "pcb"\) \}/);
  const run = ws("use-run.ts");
  assert.match(run, /const fixIssue = /);
  assert.match(run, /issueKey: key/, "the fix runs as a change in the conversation, tied to its issue");
  assert.match(run, /const keepIssue = /);
  assert.match(run, /kept as it is\./, "keeping it is said in the conversation");
  const st = read("lib/ai-run/status.ts");
  assert.match(st, /export function issueStateOf/);
  assert.match(st, /Ready · \$\{plural\(input\.reviewed, "issue"\)\} reviewed/, "the status counts only issues still waiting");
  const w = ws("workspace.tsx");
  assert.match(
    w,
    /goTo\(\{ key: issueNeedKey\(row\.key\), productId: row\.productId \}\);/,
    "a Needs review goes to that issue in the list",
  );
  assert.match(w, /setPane\("chat"\)/, "on a phone the Chat tab opens on the card");
  // The card and the product in view agree (owner walk 2026-12-04: a second product showed the first one's issue;
  // owner 2026-12-05: inside a product, everything is about that product).
  assert.match(
    ws("needs.ts"),
    /productId === "all" \? \[\] : needs\.filter\(\(n\) => n\.productId === productId\)/,
    "only the product in view's",
  );
  assert.match(
    ws("needs.ts"),
    /mine\.find\(\(n\) => n\.key === focus\)[\s\S]*?\?\? mine\[0\]/,
    "the item gone to, else the product's first",
  );
  assert.match(w, /if \(many && need\.productId !== productId\) setPicked\(need\.productId\);/, "going to an item opens its product");
  assert.match(ws("review-blocks.tsx"), /onReview\(row\.key\)/, "each waiting issue in Issues to review has Review");
});

test("the workspace's scroll boxes draw the DS bar in a gutter of their own (owner 2026-12-05: the bar lay over the words)", () => {
  const reset = readFileSync(new URL("../../src/styles/reset.css", import.meta.url), "utf8");
  for (const part of ["", "-track", "-thumb", "-corner"]) {
    assert.ok(
      reset.includes(`textarea::-webkit-scrollbar${part},\n.ds-scroll::-webkit-scrollbar${part} {`),
      `.ds-scroll shares the text box's bar${part}`,
    );
  }
  const conv = ws("conversation.tsx");
  assert.match(
    conv,
    /className="ds-scroll relative min-h-0 flex-1 overflow-y-auto \[scrollbar-gutter:stable\]"/,
    "the conversation keeps 8 px for its bar",
  );
  assert.match(
    conv,
    /px-\[var\(--spacing-6\)\] py-\[var\(--spacing-6\)\] \[@media\(pointer:fine\)\]:pr-\[var\(--spacing-2\)\]/,
    "the words stay 12 px off both edges (compact, owner 2026-12-08)",
  );
  const rail = ws("side-rail.tsx");
  assert.match(
    rail,
    /ds-scroll relative min-h-0 flex-1 overflow-y-auto \[scrollbar-gutter:stable\] \[@media\(pointer:fine\)\]:\[&>\*\]:pr-\[var\(--spacing-5\)\]/,
    "the right rail the same",
  );
  assert.match(
    rail,
    /ds-scroll min-h-0 flex-1 overflow-y-auto px-\[var\(--spacing-9\)\] py-8 \[scrollbar-gutter:stable\]/,
    "Steps and costs the same",
  );
  assert.match(ws("workspace.tsx"), /"ds-scroll relative min-h-0 flex-col overflow-y-auto",\s*"bg-bg-page/, "the product column");
  assert.match(ws("product-view.tsx"), /cn\(GUTTER, "ds-scroll overflow-y-auto py-8"\)/, "a piece that scrolls on its own");
});

test("several products: All products says how each stands; inside one, its tabs, its count, its own card (owner 2026-12-05)", () => {
  // Owner: "inside the main canvas I can't see that everything of my several products was made"; then "the products'
  // tabs aren't needed on All products"; then "n need you is fine, but as info, not a button; inside a product its own
  // count; everything in a product is about that product; the ‹ › is very good but product by product; inside a
  // product keep the products' tabs — only the back button, then a tab per product, a warning where one has an issue".
  const pv = ws("product-view.tsx");
  assert.match(pv, /if \(!nested\) return card;/, "one product has no products' row");
  assert.match(pv, /const nested = many && SHOW\.tabRows;/, "the agent view picks the product from the header's ▾ instead");
  assert.match(
    pv,
    /<ProductTabs products=\{products\} productId=\{product\.id\} onProduct=\{onProduct\} \/>/,
    "a product of several: its row",
  );
  assert.match(
    pv,
    /<IconButton[^>]*aria-label="All products"[^>]*icon=\{<Icon icon=\{ArrowLeft01Icon\} \/>\}/,
    "only a back button, no words",
  );
  assert.match(pv, /label="Products"[\s\S]{0,120}mark: <ProductMark product=\{p\} \/>/, "a tab per product, each with its mark");
  assert.match(pv, /function ProductMark[\s\S]*?HandIcon[\s\S]*?icon-warning/, "a hand for a question, a warning for an issue");
  assert.match(pv, /count\(products\.length, "product"\)/, "All products is headed by how many products");
  assert.match(pv, /<NeedsBadges product=\{p\} \/>/, "each card says every open need (a question and an issue both)");
  // Owner 2026-12-05: "Needs you · 1 question" / "Needs review · 1 issue" was not good copy; small information is
  // enough: "1 question" and "1 issue", each with its product tab's mark.
  assert.match(pv, /words: questionsWords\(product\.openQuestions\)/, 'a card says "1 question"');
  assert.match(pv, /words: issuesWords\(product\.issues\)/, 'a card says "1 issue"');
  assert.doesNotMatch(pv, /`Needs you · \$\{count|`Needs review · \$\{count/, "no Needs you / Needs review in front of the count");
  assert.match(pv, /icon=\{<Icon icon=\{n\.tone === "brand" \? HandIcon : AlertCircleIcon\} size=\{12\} \/>\}/);
  assert.match(pv, /piecesLineOf\(pieces\)/, "a card says how many of its pieces are ready");
  assert.match(pv, /<PieceMark item=\{i\} review=\{review\.includes\(i\.kind\)\} \/>/, "each piece on the card with its tab's mark");
  assert.match(ws("canvas.tsx"), /reviewOf=\{reviewOf\}/, "every product's Needs review pieces, not only the one in view");
  const h = ws("header.tsx");
  assert.match(
    h,
    /<Badge tone=\{asks > 0 \? "brand" : "warning"\} icon=\{<Icon icon=\{HandIcon\} size=\{12\} \/>\}>/,
    '"n need you" is info, not a button',
  );
  assert.doesNotMatch(h, /onAnswer|answerWordsOf/, "no Answer button in the header");
  assert.match(h, /one && many \? list\.filter\(\(x\) => x\.productId === productId\) : list/, "inside a product, its own count");
  assert.match(ws("needs.ts"), /\.\.\.open\.map[\s\S]*?\.\.\.issues\.map/, "questions first, then issues");
  // The card holds only the product in view's needs and its tab names the product: the kicker says only where.
  assert.match(ws("conversation.tsx"), /<Kicker words=\{q\.topic\} \/>/, 'a question\'s card: "Power"');
  assert.match(ws("conversation.tsx"), /<Kicker\s+words=\{row\.place\}/, 'an issue\'s card: "Board"');
  const w = ws("workspace.tsx");
  assert.match(w, /needs=\{mine\}/, "the card walks only the product in view's needs");
  assert.match(w, /<NeedsBadge needs=\{mine\} \/>/, "the Chat tab counts what the Chat pane holds");
  const conv = ws("conversation.tsx");
  assert.match(conv, /productId === "all" && r\.products\.length > 1 \? undefined/, "on All products no product is changed by itself");
  assert.match(conv, /Open a product to ask for a change to it…/, "the box says to open a product first");
  assert.match(
    ws("workspace.tsx"),
    /columnRef\.current\?\.scrollTo\(\{ top: 0 \}\);\s*\}, \[productId\]\);/,
    "another product opens at its top",
  );
});

test('short copy everywhere: the count, never "Needs you · " / "Needs review · " in front (owner 2026-12-05)', () => {
  // Owner on the All products cards: "Needs review · 1 issue, Needs you · 1 question — not good copy; small information
  // is enough", then "Yes, everywhere": cards, the conversation's pieces, the stepper, Downloads, Issues to review,
  // the card above the composer, Steps and costs and History say "1 question" / "1 issue" with the mark beside it.
  for (const f of [
    "turns.tsx",
    "product-view.tsx",
    "downloads.tsx",
    "review-blocks.tsx",
    "conversation.tsx",
    "steps-drawer.tsx",
    "header.tsx",
  ]) {
    assert.doesNotMatch(code(ws(f)), /Needs review|Needs you/, `${f} says the count, not Needs review / Needs you`);
  }
  assert.match(ws("needs.ts"), /export const issuesWords = \(n: number\) => \(n === 1 \? "1 issue" : `\$\{n\} issues`\)/);
  assert.match(ws("needs.ts"), /export const questionsWords = \(n: number\) => \(n === 1 \? "1 question" : `\$\{n\} questions`\)/);
  const status = read("lib/ai-run/status.ts");
  assert.doesNotMatch(code(status), /Needs you:|issue"\)\} to review`/, 'History\'s run status: "1 question", "Ready · 1 issue"');
  assert.match(code(ws("steps-drawer.tsx")), /waiting \? issuesWords\(open\) : "Reviewed"/, 'Steps and costs: "1 issue · Show it"');
  assert.doesNotMatch(code(ws("review-blocks.tsx")), /row\.productName/, "Issues to review is the product in view's: no product name");
});

test("the tab rows scroll sideways with no scroll bar, and the mouse wheel moves them (owner 2026-12-06)", () => {
  // Owner first: "a horizontal scroll here is awful" → a More menu was built; then: "don't fill More, keep it scrolling
  // sideways, the scroll bar nice or not needed at all, the mouse scrolls it". One shared strip, every page.
  const strip = read("components/projects/details/tab-strip.tsx");
  assert.doesNotMatch(strip, /function MenuStrip|overflow\?: "scroll" \| "menu"|<Menu\b/, "no More menu");
  assert.match(strip, /\[scrollbar-width:none\] \[&::-webkit-scrollbar\]:hidden/, "no scroll bar under the tabs");
  assert.match(strip, /addEventListener\("wheel", onWheel, \{ passive: false \}\)/, "the mouse wheel moves the strip sideways");
  assert.match(
    strip,
    /if \(Math\.abs\(next - strip\.scrollLeft\) < 1\) return;\s*e\.preventDefault\(\);/,
    "at an end the page scrolls as usual",
  );
  assert.match(strip, /"relative flex flex-nowrap items-end gap-2 overflow-x-auto/, "a tab's sr-only words stay inside the row");
  assert.match(strip, /FADE\.both/, "the fade and the chevrons say there is more");
  const pv = ws("product-view.tsx");
  assert.doesNotMatch(pv, /overflow="menu"|attention:|\bhint:/, "the workspace's rows are the plain scrolling strip");
});

test("the card's buttons: two at most, one row or stacked full width, never a ragged wrap (owner 2026-12-06)", () => {
  const c = ws("conversation.tsx");
  const card = (name) => c.slice(c.indexOf(`function ${name}(`), c.indexOf("\n}\n", c.indexOf(`function ${name}(`)));
  const choicesOf = (body) => body.slice(body.indexOf("<Choices>"), body.indexOf("</Choices>"));
  for (const name of ["QuestionCard", "IssueCard"]) {
    const row = choicesOf(card(name));
    const buttons = row.match(/<Button\b/g) ?? [];
    assert.equal(buttons.length, 2, `${name}: two Buttons, the way forward and the other way`);
    assert.equal((row.match(/className=\{CHOICE\}/g) ?? []).length, buttons.length, `${name}: every choice fills the row or stacks`);
    // Neither is the brand fill: the page's one primary is Save / Publish (owner 2026-12-09: four primaries at once).
    assert.equal((row.match(/hierarchy="secondary"/g) ?? []).length, 1, `${name}: the way forward is secondary`);
    assert.equal((row.match(/hierarchy="ghost"/g) ?? []).length, 1, `${name}: the other way is quiet`);
    assert.doesNotMatch(row, /Why this one\?|Show the /, `${name}: Why and Show are links, not buttons`);
  }
  assert.match(c, /const CHOICE = "grow \[@container\(min-width:480px\)\]:grow-0";/);
  assert.match(c, /\[container-type:inline-size\]/, "the choices measure the card, not the window");
  // "Why this one?" ends the spec line as a link that opens the reason in place.
  assert.match(c, /\{q\.suggested\.detail\}\s*\{" · "\}\s*<button type="button" aria-expanded=\{why\}/);
});

// Owner 2026-12-06: "review the whole flow again, UX and UI issues" → "fix every issue". The places outside
// the workspace that the run reaches: Home, Save, Publish, My projects and History say what the workspace says.
test("the whole flow says one thing: names, prices, Save, Publish, My projects, History (review 2026-12-06)", () => {
  // Home's "You'll get" names the pieces as the workspace's tabs do, and Generate shows no price.
  const home = read("components/dashboard/workspace-prompt.tsx");
  assert.match(home, /PIECE_ORDER\.map\(\(kind, i\) =>/);
  assert.match(home, /\{PIECE_NAME\[kind\]\}/);
  assert.doesNotMatch(home, /ITEM_LABELS/);
  // The ‹ back to All products sits in a tab's own box, so it is on the tabs' text line (owner 2026-12-06).
  assert.match(read("components/ai-workspace/product-view.tsx"), /h-\[32px\] shrink-0 items-center self-end border-b-2 border-solid border-transparent/);
  // The plan in words agrees in number with what it keeps ("The 3D model stays as it is").
  assert.match(read("lib/ai-run/status.ts"), /c\.keeps\.length === 1 \? "stays as it is" : "stay as they are"/);
  // No price on Generate (owner 2026-12-06, angry: "where did 8 / product come from?"): the button as on main.
  const card = read("components/dashboard/prompt-card.tsx");
  assert.doesNotMatch(card, /CreditBadge/, "Generate carries no credit badge");
  assert.doesNotMatch(card, /credits a product/);
  // Saved from the workspace: stay here, Publish is at the top of this page (no chat to go back to).
  assert.match(read("components/create/save-step.tsx"), /workspace \? "Keep working here"/);
  assert.match(read("components/projects/saved-dialog.tsx"), /press Publish at the top of this page/);
  // Publish's pick-one cards show they are one, as Save's do; its usage is one sentence.
  const pub = read("components/projects/details/publish-dialog.tsx");
  assert.match(pub, /<Radio checked=\{on\} decorative size="sm"/);
  assert.doesNotMatch(pub, /used after this/);
  // A draft's next step is Publish; samples and bought projects never take a slot.
  assert.match(read("lib/manual/project-summary.ts"), /: "Next: publish";/);
  assert.match(read("components/projects/my-projects.tsx"), /drafts, samples and projects you bought don’t/);
  // History: a run's name and picture as its header shows them, its own status on the pill, "Not saved".
  const status = read("lib/ai-run/status.ts");
  assert.match(status, /export function runNameOf\(/);
  assert.match(status, /export function runUnsaved\(/);
  const page = read("components/create/history-page.tsx");
  assert.match(page, /name: runNameOf\(\{ chatTitle: e\.name, job, savedName \}\)/);
  assert.match(page, /imageUrl: job\?\.conceptImageUrl \|\| e\.imageUrl/);
  assert.match(page, /attention: run \? !!headline && \["needs", "review", "error"\]\.includes\(headline\.tone\)/);
  const builds = read("components/create/history-builds.tsx");
  assert.match(builds, /row\.unsaved && <span className="shrink-0 text-text-tertiary">Not saved<\/span>/);
  assert.match(builds, /\{row\.headline\.text\}/, "a ready run with a question or an issue says so, not READY");
  assert.match(builds, /\{dates\.stamp\(row\.createdAt\)\}/, "one stamp across History and the workspace");
  assert.match(ws("header.tsx"), /otherName\(c\.id, c\.title\)/, "the run menu names other runs as History does");
  assert.match(ws("turns.tsx"), /\{dates\.stamp\(at, now\)\}/);
  // A check that hasn't run is an issue like any other, open until Got it: its card and tab show it (owner
  // 2026-12-06: taking it out of the count hid the Board's mark on the card).
  assert.match(status, /state: issueStateOf\(key, run\),/);
  assert.doesNotMatch(code(status), /"later"/);
  // Old runs' "Build ready" toasts don't queue over a new run's work.
  assert.match(read("components/create/attention-banner.tsx"), /const OPENED_AT = Date\.now\(\);/);
});

test("a change is worked out in the open, and a part added to the chat rides with the message (owner 2026-12-06, 2026-12-08)", () => {
  // "It should feel real: it thinks, checks the part or the 3D model, then tells me what it costs."
  const store = read("lib/ai-run/store.ts");
  assert.match(store, /status: "thinking" \| "proposed" \| "running" \| "done" \| "cancelled";/);
  assert.match(store, /thinking\?: ThinkStep\[\];/);
  assert.match(store, /target\?: PickedPartTag;/);
  assert.match(store, /kind: "user";\s*at: number;\s*text: string;\s*part\?: PickedPartTag/);
  const status = read("lib/ai-run/status.ts");
  assert.match(status, /export function thinkingOf\(/);
  assert.match(status, /export function planWordsOf\(/);
  assert.match(status, /export function changeKindFor\(/);
  assert.match(
    status,
    /Finding \$\{part\.name\} \$\{part\.from === "schematic" \? "on the schematic" : part\.from === "pcb" \? "on the PCB" : "in the 3D model"\}/,
    "a part is looked up where it was picked: the model, the schematic or the PCB",
  );
  assert.match(status, /Looking over the 3D model of/, "with no part, the model is looked over");
  assert.match(status, /Working out the price/);
  const run = ws("use-run.ts");
  assert.match(run, /status: "thinking",/, "a typed change starts by being worked out, never priced at once");
  assert.match(run, /const stopChange = /);
  const turns = ws("turns.tsx");
  assert.match(turns, /function ThinkingChange\(/);
  assert.match(turns, /`Thought for \$\{secs\} s`/, "the steps fold once it is worked out");
  assert.match(turns, /planWordsOf\(c\)/, "IDEEZA AI says what it will do before the card");
  assert.match(turns, /\{t\.part && <PartTag part=\{t\.part\} \/>\}/, "your message shows the part it is about");
  const conv = ws("conversation.tsx");
  assert.match(conv, /\{part && <PartTag part=\{part\} onDismiss=/, "the picked part is a tag in the chat box");
  assert.match(conv, /header=\{tags\}/);
  // The words go to talk() (an answer, "continue", or a change worked out with the part it is about).
  assert.match(conv, /r\.talk\(words, \{ productId: target\.id, piece: pieceTag, part \}\)/);
  assert.match(run, /propose\(words, target\.id, at\.part \?\? null, at\.piece \?\? null\)/);
  assert.match(conv, /icon=\{<Icon icon=\{StopIcon\} \/>\}/, "Send is Stop while it is worked out");
  // Explode and picking in the workspace's 3D model, no side panel; a pick goes to the chat only through Add to chat.
  const pv = ws("product-view.tsx");
  assert.match(pv, /pick=\{pick3d\}/);
  assert.match(pv, /usePartPick\(\)/);
  const mp = read("components/create/model-panel/model-panel.tsx");
  assert.match(mp, /const pickable = bare && !!pick;/);
  // The 3D Module's canvas draws Explode in its own view bar (owner 2026-12-08); the panel's card is for a viewer it
  // doesn't drive.
  assert.match(mp, /\{!failed && \(!bare \|\| pickable\) && !outside && \(/, "the Explode card where nothing drives the view");
  assert.match(ws("module-canvas.tsx"), /Explode\s*<\/span>\s*<Slider/, "Explode in the 3D Module's view bar");
  assert.match(mp, /\{!fullscreen && !bare && rail\("side"\)\}/, "no side panel in the workspace");
  assert.match(read("components/ideeza/text-input.tsx"), /header\?: React\.ReactNode;/);
});

test("an answer on the card above the composer shows in the conversation as your own message (owner 2026-12-06)", () => {
  // "Fix it starts the work, but nothing shows the answer I gave — it should show like writing in the chat."
  const store = read("lib/ai-run/store.ts");
  assert.match(store, /reply\?: ReplyTo[;\s]/, "your message can say what it answered");
  assert.match(store, /export type ReplyTo = \{ kind: "issue" \| "question"; label: string; productId: string \};/);
  const run = ws("use-run.ts");
  // Every choice on the card says your answer in the button's words, with what it answered.
  assert.match(run, /youAnswered\(words \?\? "Fix it", replyToIssue\(row, several\)/, "Fix it");
  assert.match(run, /youAnswered\(words \?\? \(row\.fix \? "Keep it as is" : "Got it"\), replyToIssue\(row, several\), at/, "Keep it as is / Got it");
  assert.match(run, /youAnswered\(words \?\? `Use \$\{q\.suggested\.name\}`, replyToQuestion\(q, several\), at/, "Use this part");
  assert.match(run, /youAnswered\(words \?\? `Use \$\{opt\.name\}`, replyToQuestion\(q, several\)/, "another part");
  // A priced answer is said only once its change really starts, and before the change card.
  assert.match(run, /\(change: RunChange, power\?: BatteryKey, you\?: RunMessage\) =>/);
  assert.match(run, /const said = you \? say\(\{ \.\.\.r, changes \}, \{ \.\.\.you, at \}\) : \{ \.\.\.r, changes \};\s*return say\(said, \{ id: newId\("m"\), kind: "change"/);
  const turns = ws("turns.tsx");
  // What it answered is a quiet line over the bubble, not a tag inside it (owner 2026-12-06: the tag stretched the
  // bubble and broke the look): the bubble keeps the size of your words.
  assert.match(turns, /<YouSaid\s*key=\{t\.id\}\s*above=\{t\.reply && <RepliedTo reply=\{t\.reply\} \/>\}/, "your bubble says what it answered");
  assert.match(turns, /function RepliedTo\(\{ reply \}: \{ reply: ReplyTo \}\)[\s\S]*?line-clamp-2[\s\S]*?text-right text-sm leading-sm text-text-tertiary[\s\S]*?reply\.kind === "issue" \? AlertCircleIcon : HandIcon/, "the card's mark with its words, caption size, two lines at most");
  assert.doesNotMatch(turns, /function ReplyTag/);
  // IDEEZA AI's line after a kept part is its reply, no longer hidden.
  assert.doesNotMatch(turns, /KEPT_LINE/);
  const conv = ws("conversation.tsx");
  assert.match(conv, /<QuestionCard key=\{need\.key\} q=\{need\.q\} r=\{r\} onAct=\{follow\} \/>/, "a question's answer follows to the bottom too");
  // Answers recorded before 2026-12-06 kept only IDEEZA AI's reply: yours is read back from the record and shown first.
  assert.match(turns, /function answerBefore\(m: RunMessage, r: Run, several: boolean\)/);
  assert.match(turns, /if \(msgs\[n - 1\]\?\.kind !== "user"\) \{\s*const said = answerBefore\(m, r, several\);/);
  for (const words of ['text: "Fix it"', "text: `Use ${c.part.name}`", "text: `Use ${part[1]}`", 'how === "kept as it is" ? "Keep it as is" : "Got it"']) {
    assert.ok(turns.includes(words), `an older answer reads back as ${words}`);
  }
  const status = read("lib/ai-run/status.ts");
  assert.match(status, /export function issueOfKey\(key: string\)/);
  assert.match(status, /export function issueReply\(/);
  assert.match(status, /export function questionReply\(/);
});

test("the conversation column is dragged wider or narrower (owner 2026-12-06)", () => {
  const rs = ws("chat-resize.tsx");
  assert.match(rs, /role="separator"/);
  assert.match(rs, /aria-orientation="vertical"/);
  assert.match(rs, /aria-label="Resize the conversation"/);
  assert.match(rs, /onPointerDown=\{onPointerDown\}/, "mouse and touch drag it");
  assert.match(rs, /onDoubleClick=\{\(\) => \{\s*onWidth\(null\);/, "a double click puts it back to the rail width");
  assert.match(rs, /ArrowRight: STEP, ArrowLeft: -STEP/, "the keyboard moves it too");
  assert.match(rs, /const MIN = 280;/, "never narrower than the DS card minimum");
  assert.match(rs, /return Math\.max\(MIN, Math\.floor\(shared \/ 2\)\);/, "the product keeps at least as much room");
  assert.match(rs, /const KEY = "ideeza:ai:chat-width";/, "kept in this browser");
  assert.match(rs, /hidden w-\[8px\][\s\S]*?md:block/, "only where the columns sit side by side");
  const w = ws("workspace.tsx");
  assert.match(w, /\{chatOpen && <ChatResizeHandle column=\{chatRef\} width=\{chatWidth\} onWidth=\{setChatWidth\} \/>\}/);
  assert.match(w, /"--chat-w": chatWidth \? `min\(\$\{chatWidth\}px, calc\(\(100% - \$\{rightCol\}\) \/ 2\)\)` : "var\(--layout-rail\)"/);
  assert.doesNotMatch(w, /grid-cols-\[var\(--layout-rail\)/, "every layout reads the dragged width");
});

test("Start on the products card: the credit warning over the chat box, Start held (owner 2026-12-08)", () => {
  // "start button kaj korena": 3 products need 24 credits, 18 there; start() stopped quietly. Then "where did the
  // warning design go?": the notice over the chat box only knew one product's price (8 < 18), so it never came.
  const st = code(read("components/create/setup-turn.tsx"));
  assert.match(st, /const short = balance !== undefined && cost > balance;/);
  assert.match(st, /ready=\{!short\}/, "Start is held while the ticked products cost more than there is");
  assert.match(st, /reason=\{short \? shortWords\(/, "the reason takes the count line's place");
  assert.match(st, /if \(choosing\) onCost\?\.\(ticked \* perProduct\);/, "every tick tells the page what it costs");
  assert.match(st, /"md:hidden"/, "Buy credits on the card only where the chat (and its notice) is another tab");
  assert.doesNotMatch(st, /label=\{startLabel\}\s*ready\s*\n/, "Start is never hard-wired ready");
  const cv = code(ws("canvas.tsx"));
  assert.match(cv, /balance=\{r\.creditsReady \? r\.balance : undefined\}/, "the workspace passes the balance once it has loaded");
  assert.match(cv, /onCost=\{r\.setStartCost\}/);
  const run = code(ws("use-run.ts"));
  // The questions before the drawing (owner 2026-12-08) price what Start makes the same way.
  assert.match(run, /startCost: ask \? ask\.cost : stage === "choosing" \? startCost : null,/);
  const cn = code(ws("conversation.tsx"));
  assert.match(cn, /: r\.startCost !== null && r\.startCost > r\.balance\s*\? r\.startCost/, "the notice's need is the ticked products' cost");
  assert.match(cn, /`This needs \$\{credits\(need\)\}\. You have \$\{credits\(r\.balance\)\}\.`/, "in the notice's own words");
});
