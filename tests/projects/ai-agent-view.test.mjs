// The AI workspace as the dev team's agent screen (owner 2026-12-06: "more interactive, more agentic; our extras
// just hide, no need to throw code away"; plan XqoVdZmhUGQ1WyYCR3PZRk, every default D1–D12). Reads the source, so
// it needs no compile step: the extras are switched off in one place and still there, and each part of the agent
// screen is where the plan puts it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../src/", import.meta.url));
const read = (rel) => readFileSync(join(root, rel), "utf8");
const ws = (f) => read(`components/ai-workspace/${f}`);

test("the extras hide behind one switch, and their code stays (H1–H3, H10, H11)", () => {
  const view = ws("view.ts");
  for (const key of ["sideRail", "tabRows", "headerFacts", "openOnAllProducts", "agentChat"]) {
    assert.match(view, new RegExp(`${key}: false,`), `${key} is off`);
  }
  assert.match(view, /export const AGENT = true;/, "the agent screen is on");
  // The chat area keeps its own design (owner 2026-12-06: "keep the earlier design, add only what goes extra"): the
  // switches that hid its parts are gone, the agent transcript is the one behind a switch.
  for (const key of ["needCard", "buildCard", "turnHead", "tryAsking", "stepsInComposer", "changeCard"]) {
    assert.doesNotMatch(view, new RegExp(`${key}:`), `${key} is no longer hidden`);
  }
  // Kept, not deleted: the right rail, the Steps drawer, the agent transcript and its chat box.
  for (const f of ["side-rail.tsx", "turns.tsx", "steps-drawer.tsx", "review-blocks.tsx", "needs.ts", "agent-chat.tsx"]) {
    assert.ok(existsSync(join(root, "components/ai-workspace", f)), `${f} kept`);
  }
  const c = ws("conversation.tsx");
  assert.match(c, /function IssueCard/, "the card above the composer");
  assert.match(c, /!SHOW\.agentChat && need &&/, "shown with the conversation's own design");
  assert.match(c, /SHOW\.agentChat \? <AgentConversation r=\{r\} \/> : <Conversation r=\{r\} acts=\{acts\} \/>/);
  assert.match(c, /SHOW\.agentChat \? \(\s*<AgentComposer[\s\S]*?\) : \(\s*<Composer r=\{r\}/);
  assert.match(ws("workspace.tsx"), /const side = SHOW\.sideRail && wide/, "the right rail only with its switch on");
  assert.match(ws("canvas.tsx"), /SHOW\.sideRail && !side && product/, "nor its blocks under the product");
});

test("header: piece tabs with their state and no pencil, Download n, theme, sliders (D1, D2)", () => {
  const tabs = ws("piece-tabs.tsx");
  assert.match(
    tabs,
    /\{ key: "wiring", label: "Schematic" \},\s*\{ key: "pcb", label: "PCB" \},\s*\{ key: "3d", label: "3D Module" \},\s*\{ key: "concept", label: "Concept" \},\s*\{ key: "parts", label: "BOM" \},\s*\{ key: "code", label: "Firmware" \},/,
    "the dev screen's tabs, in its order, named as the editors name them (owner 2026-12-06)",
  );
  assert.match(tabs, /bg-bg-brand text-text-on-brand/, "the tab in view is filled");
  assert.match(tabs, /function IssueMark/, "a check's warning on its tab");
  assert.match(tabs, /fixed z-popover/, "its tooltip is placed on the page, never cut by the row's scroll");
  // Owner 2026-12-06: a pencil beside the tick misled ("edit what?"); Edit manually sits inside the piece's canvas.
  assert.doesNotMatch(tabs, /PencilEdit02Icon|onEdit/, "no pencil on a tab");
  const h = ws("header.tsx");
  assert.match(h, /<PieceTabs/);
  assert.match(h, /\[@container\(min-width:880px\)\]:\[grid-template-areas:'name_tabs_actions'\]/, "one row from an 880 px bar (owner 2026-12-08)");
  assert.match(h, /\[grid-template-areas:'name_actions'_'tabs_tabs'\]/, "narrower, the tabs on a row of their own");
  // Edit manually needs no Save first (owner 2026-12-06: "no popup"): the editor opens in the canvas on the run's own documents.
  assert.doesNotMatch(h, /setEditAfterSave|handEditorHref/);
  assert.match(h, /readyFiles > 0 && <span/, "Download says how many files");
  assert.match(h, /setTheme\(resolvedTheme === "dark" \? "light" : "dark"\)/, "the theme");
  assert.match(h, /SlidersHorizontalIcon/, "the sliders");
  assert.match(h, /waitsOnYou\(r\) &&/, "with a dot while something waits on you");
  const d = ws("sliders-drawer.tsx");
  assert.match(d, /title="Steps and costs"/);
  assert.match(d, /<Issues/);
  assert.match(d, /<Versions/);
  assert.match(d, /<StepsBody r=\{r\} \/>/);
});

test("kept behind H11: the agent transcript — tool calls, prose with the question in bold, your quality under you (D3, D4, D11)", () => {
  const a = ws("agent-chat.tsx");
  assert.match(a, /export function AgentConversation/);
  assert.match(a, /tool \$\{n === 1 \? "call" : "calls"\}/, "n tool calls");
  assert.match(a, /\(ctrl\+o\)/, "ctrl+o opens a group");
  assert.match(a, /e\.key\.toLowerCase\(\) !== "o"/);
  assert.match(a, /"stopped: stopped by the person"|stopped by the person/, "a Stop says who stopped it");
  assert.match(a, /nothing is charged until you say \*\*go\*\*/, "the price is said in the words (D6)");
  assert.match(a, /label: "Go", credits: c\.credits/, "with Go · n credits beside it");
  assert.match(a, /"Cancelled\. Nothing was charged\."/);
  assert.match(a, /at: c\.cancelledAt \?\? thought \+ 1/, "Cancelled answers your no, after it");
  assert.match(ws("conversation.tsx"), /SHOW\.agentChat \? "Conversation" : "IDEEZA AI"/, "the transcript calls the column Conversation");
  const words = read("lib/ai-run/agent-words.ts");
  assert.match(words, /draw_schematic/);
  assert.match(words, /route_board/);
});

test("the conversation's own chat box carries the extras: answers, continue, changes; / for a piece; Stop (D5, D6, D8)", () => {
  const c = ws("conversation.tsx");
  const own = c.slice(c.indexOf("function Composer("), c.indexOf("function AgentComposer("));
  assert.match(own, /r\.talk\(words, \{ productId: target\.id, piece: pieceTag, part \}\)/, "the words go to talk()");
  // While IDEEZA AI's questions wait (owner 2026-12-08) "/" is just a character of the answer.
  assert.match(own, /if \(v === "\/" && items\.length && !asking\)/, "typing / opens the pieces");
  assert.match(own, /label="Pieces to talk about"/);
  assert.match(own, /<PieceTag piece=\{pieceTag\} onDismiss=/, "the piece picked is a tag in the box");
  assert.match(own, /onClick=\{\(\) => \(thinking \? r\.stopChange\(thinking\.id\) : r\.stop\(\)\)\}/, "Stop while IDEEZA AI works");
  assert.match(own, /<QualityMenu value=\{r\.changeQuality\}/, "the earlier box: quality");
  assert.match(own, /aria-label="Steps and costs"/, "Steps and costs");
  assert.match(own, /<CreditNotice r=\{r\} \/>/, "the credit notice");
  assert.match(c, /function AgentComposer/, "the agent's own box is kept behind H11");
  const t = ws("turns.tsx");
  assert.match(t, /if \(m\.kind === "status" && m\.stopped\)/, "a Stop is said in the conversation");
  assert.match(t, /You stopped the build\. Nothing more runs or is charged\./);
  assert.match(t, /r\.resume\("Continue"\)/, "with Continue while it is stopped");
  assert.match(t, /\{t\.piece && <PieceTag piece=\{t\.piece\} \/>\}/, "the piece rides in your bubble");
  assert.match(t, /QUALITY_INFO\[t\.quality\]\.label/, "your quality under your bubble (D11)");
  // While stopped, the cards in the conversation say so: the stop mark, "Stopped while redoing", "Stopped · n%".
  assert.match(t, /<PausedContext\.Provider value=\{r\.paused\}>/);
  assert.match(t, /`Stopped while redoing the \$\{names\(c\.redoes\)\}`/);
  assert.match(t, /`Stopped · \$\{row\.progress\}%`/);
  // A tab's warning (and Needs review) brings the issue's card up above the composer, with its piece's tag.
  assert.match(ws("workspace.tsx"), /if \(!SHOW\.agentChat\) \{\s*goTo\(\{ key: issueNeedKey\(row\.key\), productId: row\.productId \}\);/);
  const run = ws("use-run.ts");
  assert.match(run, /const talk = React\.useCallback/);
  assert.match(run, /if \(isWorkingBuild\(job\)\) return "later";/, "a change waits for the build to finish");
  assert.match(run, /history\.setBuildPaused\(job\.id, false\)/, "continue carries on");
  const hist = read("lib/create/history.tsx");
  assert.match(hist, /pausedAt\?: number/);
  assert.match(read("components/create/build-simulator.tsx"), /if \(b\.pausedAt\) continue;/, "a stopped build doesn't move");
  // Stopped is said as stopped: the canvas and the tabs never show "Building" or a spinner while nothing moves.
  const pv = ws("product-view.tsx");
  assert.match(pv, /stopped\s*\?\s*`The \$\{name\} is stopped`/);
  assert.match(pv, /Say continue in the conversation to carry on\./);
  assert.match(ws("piece-tabs.tsx"), /status === "building" && paused/, "the tab's stop mark");
  assert.match(ws("header.tsx"), /paused=\{r\.paused\}/);
  // A finished change keeps its own calls: a later change restarting the same pieces never pulls them into its group.
  assert.match(ws("agent-chat.tsx"), /at: c\.status === "done" \? c\.at \+ 1 :/);
});

test("the piece fills the canvas: opens on the first product, PCB 2D · 3D, zoom and full screen at the bottom (D7)", () => {
  const w = ws("workspace.tsx");
  assert.match(w, /many && SHOW\.openOnAllProducts \? "all"/, "several products open on the first one");
  assert.match(w, /<SlidersDrawer/);
  const pv = ws("product-view.tsx");
  assert.match(pv, /label="PCB view"/);
  assert.match(pv, /\{ value: "2d", label: "2D" \}/);
  assert.match(pv, /assembly=\{boardOnly\(assembly\)\}/, "the board alone in 3D when there is nothing to draw it from");
  assert.match(pv, /<ZoomFrame\s+label="the schematic"/);
  assert.match(pv, /<ZoomFrame label="the picture" fill>/);
  const z = ws("zoom-frame.tsx");
  assert.match(z, /aria-label="Zoom out"/);
  assert.match(z, /aria-label="Zoom in"/);
  assert.match(z, /requestFullscreen/);
  // One view bar at the bottom centre; Edit manually alone at the top right (owner 2026-12-06: "not congested").
  assert.match(z, /absolute inset-x-0 bottom-0 z-sticky flex flex-col gap-2 p-4/); // compact (owner 2026-12-08); a picked part's bar over it
  assert.match(z, /barAt === "end" \? "justify-self-end" : "justify-self-center"/, "bottom centre, or bottom right beside a viewer's own card");
  assert.match(z, /role="toolbar"/);
  assert.match(z, /<div className="pointer-events-auto">\{end\}<\/div>/);
  // The piece inside is its own layer: what it stacks never rises over the bars.
  assert.match(z, /relative isolate flex min-h-0 flex-1 flex-col/);
  assert.match(read("lib/three/assembly.ts"), /export function boardOnly/);
});

test("Schematic and PCB are the PCB software's own drawing, read only, fitted; Edit manually turns the canvas into the editor, no popup (owner 2026-12-06)", () => {
  const pv = ws("product-view.tsx");
  for (const piece of ["wiring", "pcb", "3d"]) assert.match(pv, new RegExp(`end=\\{<EditManually piece="${piece}" />\\}`), `${piece} has it in its canvas`);
  assert.match(ws("firmware-view.tsx"), /<EditManually piece="code" \/>/, "the Firmware too");
  // The real drawing: the project's own editor (the PCB software) in a view, never a diagram drawn for the workspace.
  assert.match(pv, /<PieceEditor key=\{`\$\{host\.scope\.projectId\}:\$\{host\.scope\.productId\}`\} piece="pcb" host=\{host\} pcbView=\{boardView\} editing=\{false\} \/>/);
  assert.match(pv, /piece="wiring" host=\{host\} editing=\{false\} \/>/);
  const pe = ws("piece-editor.tsx");
  assert.match(pe, /import\("@\/components\/pcb\/pcb-app"\)/, "the PCB software itself");
  assert.match(pe, /import\("@\/components\/3d\/three-app"\)/, "the 3D Module's editor itself");
  assert.match(pe, /import\("@\/components\/code\/code-app"\)/, "Code itself");
  assert.match(pe, /view: !editing,/);
  assert.match(pe, /pcb\.setMode\(target, \{ ask: false \}\)/, "straight to the board: the build's board is already there");
  const place = read("components/manual/editor-place.tsx");
  assert.match(place, /export const useEditorPlace/);
  // In a view: only the drawing, filling the canvas, nothing changeable; fitted with its board.
  const pcbApp = read("components/pcb/pcb-app.tsx");
  assert.match(pcbApp, /if \(place\?\.view\) \{/);
  const canvas = read("components/pcb/canvas-area.tsx");
  assert.match(canvas, /const handMode = view \|\| /);
  // "view" = the whole drawing, or round a design-check finding while it is picked.
  assert.match(canvas, /actions\.zoomFit\("view", 160\)/);
  assert.match(read("lib/pcb/store.tsx"), /const fitTo = target === "view" \? "drawing" : target;/);
  assert.match(read("lib/pcb/store.tsx"), /const withBoard = fitTo === "drawing" && modeScope === "pcb";/);
  // Editing: what is edited and Cancel · Save sit in the workspace header (the editor's own top bar had no room for them
  // in a 1024 px window); the editor's top bar keeps them only when there is no header slot. No dialog, no other page.
  assert.match(pe, /const editingWhat = `Editing the \$\{name\} by hand`;/);
  assert.match(pe, /editing &&\s+bar &&\s+createPortal\(/, "into the header's slot");
  assert.match(pe, /title: <p className="min-w-0 truncate text-sm font-semibold text-text-primary">\{editingWhat\}<\/p>/);
  // What an editor writes by itself as it opens (the 3D Module's settings panel) is no edit: Cancel asks only after real changes.
  assert.match(pe, /settledBefore\(before, snapshotRow\(/);
  assert.match(pe, /onPointerDownCapture=\{editing \? \(\) => void settle\(\) : undefined\}/);
  // A board seeded from the build is written in full before the copy is taken, so opening the PCB software is no change.
  assert.match(pe, /if \(usesPcb\(piece\)\) pcb\.flushDoc\(\);\n    \/\/ eslint-disable-next-line react-hooks\/set-state-in-effect -- the copy is taken/);
  // The 3D Module's project panel folds while editing, as the PCB software's navigator does; its tab opens it again.
  assert.match(pe, /if \(!editing \|\| piece === "code"\) return;\n    foldLeft\(\);/);
  const three = read("components/3d/three-app.tsx");
  assert.match(three, /const leftOn = !place \|\| viewTog\["Left-Side panel"\] !== false;/, "only inside IDEEZA AI; its own page keeps the panel");
  assert.match(three, /<ExpandTab side="left" onClick=\{\(\) => pcbActions\.toggleView\("Left-Side panel"\)\} \/>/);
  // Below 768 the editors don't fit: Edit manually says so on the button itself.
  assert.match(ws("workspace.tsx"), /waitsLabel: !wide \? "Edit on a computer" : null,/);
  assert.match(ws("hand-edit.tsx"), /\{\(api\.waits && api\.waitsLabel\) \|\| "Edit manually"\}/);
  assert.match(pe, />\s*Cancel\s*</);
  assert.match(pe, />\s*Save\s*</);
  assert.match(pe, /cancelLabel="Keep editing"/, "Cancel with changes asks first");
  assert.match(read("components/pcb/top-bar.tsx"), /place\.actions/);
  assert.equal(existsSync(join(root, "components/manual/hand-edit-frame.tsx")), false, "the old Save-first dialog frame is gone");
  const h = ws("header.tsx");
  assert.doesNotMatch(h, /handEditorHref|editAsk/);
  assert.match(h, /\{handEditing \? <div id=\{HAND_BAR_ID\} className="flex min-w-0 items-center gap-4" \/> : next\}/, "the workspace's own Save gives its place to the editor's Cancel · Save");
  // Only that part: the other steps, the "Continue to …" pills and the other PCB part are shut, with the reason.
  assert.match(read("components/manual/use-step-nav.tsx"), /if \(lockedOf\(step\)\) return;/);
  assert.match(read("lib/pcb/store.tsx"), /if \(!modeAllowed\(m\)\)/);
  // The editor has the room: the conversation and the right rail fold while it is open, and come back after.
  const w = ws("workspace.tsx");
  assert.match(w, /setFolded\(\{ chat: true, rail: true \}\);/);
  assert.match(w, /setFolded\(\{ chat: false, rail: false \}\);/);
  // Back in the workspace: Save says so in the conversation; the drawing shows the edit.
  assert.match(w, /handEdited\(handEditLine\(/);
  assert.match(ws("turns.tsx"), /\/: edited by hand\\\.\$\//);
  // The Firmware is the code editor's own view (Monaco), read only, on the page's colour.
  const fw = ws("firmware-view.tsx");
  assert.match(fw, /@monaco-editor\/react/);
  assert.match(fw, /readOnly: true/);
  assert.match(fw, /"editor\.background": page/);
});

test("while a piece is edited by hand the canvas is only that piece's: no editor rail, no piece tabs or sliders, the app's sidebar waits (owner 2026-12-06)", () => {
  // The editors' left icon rail (PCB Design · Code · 3D Module · …) is none inside IDEEZA AI's canvas; their own pages keep it.
  const place = read("components/manual/editor-place.tsx");
  assert.match(place, /export const EDITOR_RAIL = 74;/);
  assert.match(place, /export const useEditorRail = \(\) => \(React\.useContext\(EditorPlaceContext\) \? 0 : EDITOR_RAIL\);/);
  for (const f of ["components/pcb/left-rail.tsx", "components/3d/three-rail.tsx", "components/code/code-rail.tsx"]) {
    assert.match(read(f), /const inPlace = useEditorPlace\(\) !== null;\n\s+if \(inPlace\) return null;/, f);
  }
  // Every offset that made room for the rail reads it, so the editor starts at the canvas edge.
  for (const f of [
    "components/pcb/toolbar.tsx",
    "components/pcb/canvas-area.tsx",
    "components/pcb/expand-tab.tsx",
    "components/pcb/bottom-bar.tsx",
    "components/pcb/left-panel.tsx",
    "components/3d/three-app.tsx",
    "components/3d/sketch-mode.tsx",
    "components/code/code-app.tsx",
  ]) {
    assert.match(read(f), /useEditorRail\(\)/, f);
  }
  // The header: no piece tabs, no sliders, and the run's and product's names are words, not menus that lead away.
  const h = ws("header.tsx");
  assert.match(h, /\{!SHOW\.tabRows && inView && tab && onTab && !handEditing && \(/);
  assert.match(h, /\{r\.job && onSliders && !handEditing && \(/);
  assert.match(h, /\{handEditing \? \(\s+<span className="truncate text-md font-semibold leading-md text-text-primary">\{name\}<\/span>/);
  // The app's sidebar (and the phone bar) can't be used until Cancel or Save.
  assert.match(ws("workspace.tsx"), /React\.useEffect\(\(\) => \(isEditing \? holdNav\(\) : undefined\), \[isEditing\]\);/);
  const sb = read("components/dashboard/sidebar.tsx");
  assert.match(sb, /const held = useNavHeld\(\);/);
  assert.match(sb, /inert=\{held\}/);
  assert.match(sb, /held \? "opacity-\[var\(--opacity-disabled\)\]" : ""/);
});

test("the card above the chat box and the box's Quality keep the conversation's sizes: only the question or headline is Body 14 (owner 2026-12-06)", () => {
  const c = ws("conversation.tsx");
  // Under the question / headline: the detail, Why this one?, More at the conversation's 12, as the card's buttons.
  assert.equal(c.match(/<span className="flex flex-col gap-2 text-sm leading-sm">/g)?.length, 2, "question and issue cards");
  assert.match(c, /className=\{linkVariants\(\{ size: "sm" \}\)\}>\s+Why this one\?/);
  assert.doesNotMatch(c, /text-lg font-semibold leading-lg">\s+\//, "the / key is not the loudest glyph in the box");
  // Quality in the chat box is the DS small button (Label 12), not a heading.
  assert.match(read("components/create/quality-menu.tsx"), /hierarchy="ghost"\s+\/\/[^\n]*\n[^\n]*\n\s+size="sm"/);
});

test("while a piece is edited by hand the chat can be read, not used: every control in the turns, the card and the box is off (owner 2026-12-06)", () => {
  const c = ws("conversation.tsx");
  assert.equal(c.match(/<fieldset disabled=\{!!held\} className="contents">/g)?.length, 1, "the turns");
  assert.match(c, /<fieldset disabled=\{!!held\} className="flex min-w-0 shrink-0 flex-col border-t/, "the card + chat box");
  assert.match(c, /disabled=\{!!offWords\}\s+placeholder=\{\s+offWords\s+\? offWords/, "the box says why in place of its prompt");
  assert.match(ws("workspace.tsx"), /held=\{editing \? `The chat waits until you Save or Cancel the \$\{HAND_NAME\[editing\.piece\]\} edit\.` : undefined\}/);
  // The DS draws a link-button and a tag-button disabled from outside (the fieldset) as it does with the prop.
  assert.match(read("components/ideeza/link.tsx"), /disabled:cursor-not-allowed disabled:no-underline disabled:text-\[color:var\(--color-text-disabled\)\]/);
  assert.match(read("components/ideeza/tag.tsx"), /props\.onClick && "disabled:cursor-not-allowed disabled:opacity-\[var\(--opacity-disabled\)\]/);
});

test("a narrow chat box keeps Send: Quality folds to its icon, still the menu (owner 2026-12-07)", () => {
  const conv = ws("conversation.tsx");
  // The card + chat box wrapper (as wide as the chat box) is the size container, and the Quality button inside folds
  // below 320 px of it. Never the chat box itself: it only moves when the questions card mounts, and Chrome then left
  // its insides undrawn (2026-12-08).
  assert.equal((conv.match(/\[container:composer\/inline-size\]/g) ?? []).length, 1);
  assert.match(conv, /<div className="flex min-w-0 flex-col gap-4 \[container:composer\/inline-size\]">/);
  assert.equal((conv.match(/<QualityMenu[^>]*variant="button"[^>]*\bfold\b/g) ?? []).length, 2);
  const menu = read("components/create/quality-menu.tsx");
  assert.match(menu, /fold\?: boolean/);
  assert.match(menu, /\[@container_composer_\(max-width:319px\)\]:w-\[32px\]/);
  assert.match(menu, /hidden items-center gap-\[var\(--spacing-3\)\] \[@container_composer_\(min-width:320px\)\]:inline-flex/);
  assert.match(menu, /title=\{fold \? `Quality: \$\{label\}` : undefined\}/, "the folded icon still names the quality");
});

test("the schematic is laid out in titled blocks and the board is routed like a real two-layer board (owner 2026-12-07)", () => {
  const sheet = read("lib/pcb/from-build.ts");
  assert.match(sheet, /export const WIRING_BLOCKS = \["Connectors", "Power", "Controller", "Peripherals"\]/);
  const board = read("lib/pcb/seed-board.ts");
  for (const re of [/kind: "via"/, /layer: run\.layer === 0 \? "top" : "bottom"/, /function segSegDist/, /const RIPS = 3/, /mountingHole/, /id: "pcb-silk-name"/])
    assert.match(board, re);
  // A routed via is drawn at its real size, and a silkscreen line never wraps.
  const placed = read("components/pcb/placed-objects.tsx");
  assert.match(placed, /obj\.kind === "via" && \(obj\.props as Record<string, unknown> \| undefined\)\?\.gen === "route"/);
  assert.match(placed, /whiteSpace: "nowrap"/);
});

test("the build's ICs are drawn as real schematic symbols: body, named pins, designator and value, flags on their wires (owner 2026-12-07)", () => {
  const glyphs = read("lib/pcb/glyphs.tsx");
  assert.match(glyphs, /export function icSymbolGlyph\(sym: IcSymbol, ref\?: string, value\?: string\)/);
  assert.match(glyphs, /export function wireLabelGlyph\(text: string, side: "left" \| "right", size = 8\)/);
  // A sheet drawn larger carries its leads' length and its names' size.
  assert.match(glyphs, /const lead = sym\.lead \?\? SYM_LEAD;/);
  const placed = read("components/pcb/placed-objects.tsx");
  // The symbol draws each lead, so its pins draw nothing; a net's name sits on its wire; a block's frame is dashed.
  assert.match(placed, /if \(obj\.kind === "pin" && sp\.lead === true\) return null;/);
  assert.match(placed, /const sym = obj\.kind === "ic" \? icSymbolOf\(sp\) : null;/);
  assert.match(placed, /icSymbolGlyph\(sym, obj\.text, String\(sp\.value \?\? obj\.comment \?\? ""\)\)/);
  assert.match(placed, /strokeDasharray=\{\(o\.props as Record<string, unknown> \| undefined\)\?\.dash \? "6 4" : undefined\}/);
  // Convert finds a symbol's pins at its leads' tips.
  const convert = read("lib/pcb/schematic-to-pcb.ts");
  assert.match(convert, /const sym = icSymbolOf\(p\.props as Record<string, unknown> \| undefined\);/);
  assert.match(convert, /const t = pinTipOf\(sym, pin\);/);
  const sheet = read("lib/pcb/from-build.ts");
  assert.match(sheet, /export function icSymbolFor\(\s*nets: UnitNet\[\],\s*signalSide: SignalSide,\s*g: Geo = GEO_1,/);
  // A small build is drawn up to 1.6 times larger to fill its page, in one row of blocks or two; the board keeps
  // each part's place from the one-row columns (props.board), so it is the same board however the sheet sits.
  assert.match(sheet, /const MAX_SCALE = 1\.6;/);
  assert.match(sheet, /export function geoOf\(k: number\): Geo/);
  assert.match(sheet, /board: boardAt\.get\(u\.ref\),/);
  assert.match(read("lib/pcb/seed-board.ts"), /const placed = parts\.length > 0 && parts\.every\(\(p\) => placeOf\(p\)\);/);
  assert.match(sheet, /props: \{ source: "build", owner: symbol\.id, pin: p\.name, lead: true \}/);
});

test("the workspace is compact: small top bar, small controls, Body 12 in the conversation (owner 2026-12-08)", () => {
  // "spacing kom, font size joto minimal, top bar joto choto" with readability kept: DS values only.
  const read = (f) => readFileSync(new URL(`../../src/components/ai-workspace/${f}`, import.meta.url), "utf8");
  const h = read("header.tsx");
  assert.match(h, /min-h-\[40px\][^"]*py-1/, "a 40 px top bar");
  assert.doesNotMatch(h, /size="md"/, "every control in the top bar is the DS small size");
  const tabs = read("piece-tabs.tsx");
  assert.match(tabs, /h-\[28px\] items-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-semibold/, "piece tabs 28 px, 12 px words");
  const c = read("conversation.tsx");
  assert.match(c, /h-\[40px\] shrink-0 items-center gap-2 border-b/, "the conversation's head 40 px");
  assert.match(c, /className=\{COMPACT_CARD\}/, "the card above the chat box is compact");
  assert.doesNotMatch(c, /size="md"|text-md\b/, "small controls and Body 12 in the chat column");
  const t = read("turns.tsx");
  assert.doesNotMatch(t, /\btext-md\b|\btext-lg\b/, "the turns read at Body 12");
  assert.match(t, /min-h-\[28px\] items-center gap-4/, "piece rows 28 px (owner 2026-12-08)");
  const z = read("zoom-frame.tsx");
  assert.match(z, /top-0 z-sticky flex items-start justify-between gap-4 p-4/);
});

test("the top bar is one line of names: no ticks, no icons, buttons at the tabs' size (owner 2026-12-08)", () => {
  const read = (f) => readFileSync(new URL(`../../src/components/ai-workspace/${f}`, import.meta.url), "utf8");
  const tabs = read("piece-tabs.tsx");
  assert.doesNotMatch(tabs, /Tick02Icon|KIND_ICON|Image01Icon/, "no tick on a ready piece, no icon before a name");
  assert.doesNotMatch(tabs, /hidden \[@container\(min-width:640px\)\]:inline/, "every tab says its name");
  const h = read("header.tsx");
  assert.match(h, /const BAR_BUTTON = "h-\[28px\] rounded-\[var\(--radius-md\)\] px-3";/);
  assert.match(h, /size="sm"\s+className=\{BAR_BUTTON\}\s+aria-haspopup="dialog"/, "Save at the tabs' size");
  assert.doesNotMatch(h, /iconLeading=\{<Icon icon=\{Download04Icon\}/, "Download says it in words only");
  assert.match(h, /\[@container\(min-width:880px\)\]:\[grid-template-areas:'name_tabs_actions'\]/, "one line from an 880 px bar");
  assert.doesNotMatch(h, /xl:\[grid-template-areas/, "by the bar's own width, not the screen's");
  assert.match(read("workspace.tsx"), /<div className="min-w-0 \[container-type:inline-size\] md:col-span-full md:row-start-1">/);
  const t = read("turns.tsx");
  assert.match(t, /flex min-h-\[28px\] items-center gap-4 \[@media\(pointer:coarse\)\]:min-h-\[32px\]/, "piece rows 28 px");
  assert.match(t, /const ROW_ICON = "size-\[24px\] \[@media\(pointer:coarse\)\]:size-\[32px\]";/);
});
