// T12 — the page frames keep their one-home rules (Phase 2 spec §2.2, §2.3, §3.8.1, §3.10;
// P2-EDITOR-9…12, 16…19; P2-TABS-1…3, 29, 30). These read the component sources, like
// rail-blocks.test.mjs, so they need no compile step; the behaviour is checked headless.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SRC = new URL("../../src/", import.meta.url).pathname;
/** A source with its comments dropped, so a rule is checked against code, not prose. */
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));
const DETAILS = "components/projects/details/";
const PRODUCT = "components/projects/product/";

function* sources(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sources(path);
    else if (/\.(tsx?|mjs)$/.test(name)) yield path;
  }
}
/** The SLOTS object's source, from its declaration to the closing brace at column 0. */
function slotsOf(src) {
  const start = src.indexOf("export const SLOTS: ProjectSlots = {");
  assert.notEqual(start, -1, "project-page.tsx declares SLOTS");
  return src.slice(start, src.indexOf("\n};", start));
}

test("the project page has no editor entry: no rail editor block, no hint, no Open in editor (P2-EDITOR-12)", () => {
  assert.equal(existsSync(join(SRC, DETAILS, "rail-editor.tsx")), false, "rail-editor.tsx moved to the product page");
  const slots = slotsOf(read(DETAILS + "project-page.tsx"));
  assert.doesNotMatch(slots, /\beditor\s*:/);
  const header = read(DETAILS + "header.tsx");
  assert.doesNotMatch(header, /EDITOR_HINT|sample board/);
  assert.doesNotMatch(header, /Open in editor"|>\s*Open in editor/);
  assert.doesNotMatch(read(DETAILS + "products-tab.tsx"), /Open in editor/, "the card's editor button is dropped (C16)");
});

test("SLOTS takes `banners` (not the v1 `banner`), one key per line (§3.10)", () => {
  const slots = slotsOf(read(DETAILS + "project-page.tsx"));
  assert.match(slots, /\n  banners: \[\n/);
  assert.doesNotMatch(slots, /\n  banner:/);
  assert.match(slots, /\n  headerParts: \{\n    statusRow: \[\n/);
  assert.doesNotMatch(slots, /titleRow|ActivitySlot/, "Activity is the rail's lead card, not a header part (owner, 2026-10-13)");
});

test("isBuyerPreview( survives only to choose the buyer-preview banner (§3.8.1)", () => {
  const callers = [];
  for (const path of sources(join(SRC, "components"))) {
    const lines = code(readFileSync(path, "utf8")).split("\n");
    lines.forEach((line, i) => {
      if (line.includes("isBuyerPreview(")) callers.push(`${path.slice(SRC.length)}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.equal(callers.length, 1, callers.join("\n"));
  assert.match(callers[0], /project-page\.tsx:.*<BuyerPreviewBanner \/>/);
});

test("the page data hook hands every Phase 2 store to the one derivation (§3.7, COR-74)", () => {
  const hook = read(DETAILS + "use-project-page-data.ts");
  for (const key of ["market: market.data", "videos: videos.record", "journey: journey.record", "editions: editions.record", "plan: plan.record", "viewer,"]) {
    assert.ok(hook.includes(key), `projectView gets ${key}`);
  }
  for (const flag of ["market.hydrated", "videos.hydrated", "journey.hydrated", "editions.hydrated", "plan.hydrated", "network.hydrated"]) {
    assert.ok(hook.includes(flag), `the skeleton waits for ${flag} (COR-2)`);
  }
  assert.match(hook, /viewerFromParams\(/);
  assert.match(hook, /kind: "demo-buyer"/);
});

test("the tabs come from projectTabsFor, and the strip's divider is never a tab stop (P2-TABS-1, 2)", () => {
  const shell = read(DETAILS + "shell.tsx");
  assert.match(shell, /projectTabsFor\(viewer, \{/);
  assert.doesNotMatch(shell, /hiddenTabs/);
  const strip = read(DETAILS + "tab-strip.tsx");
  assert.match(strip, /<span aria-hidden data-divider/);
  assert.doesNotMatch(strip, /PROJECT_TAB_LABEL/, "the strip takes its labels from the page");
});

test("the Marketplace block is second in the DOM, one instance, and grid lines place it from 1024 px (C21)", () => {
  const frame = read(DETAILS + "frame.tsx");
  assert.match(frame, /export function RailRest/);
  assert.match(frame, /data-rail-lead/);
  // The Tab order is the phone's reading order: header → Marketplace block → panel → the rest.
  const split = frame.slice(frame.indexOf("function SplitColumns"));
  const at = ["{head}", "{lead}", "{main}", "{rest}"].map((part) => split.indexOf(part));
  assert.ok(at.every((i) => i > -1), "SplitColumns renders all four parts");
  assert.deepEqual([...at].sort((a, b) => a - b), at, "in DOM order");
  assert.doesNotMatch(frame, /\border-(\d|none)\b/, "no CSS `order` moves a part away from its DOM place");
  const shell = read(DETAILS + "shell.tsx");
  assert.match(shell, /lead=\{Lead \? <Lead \{\.\.\.props\} \/> : null\}/);
  assert.match(shell, /<RailRest label="Project record">/);
  assert.match(shell, /RAIL_ORDER\.filter\(\(id\) => id !== "marketplace"\)/);
});

test("the product page carries Open in editor and the Editor block, both gated on product.openEditor (P2-EDITOR-9, 11)", () => {
  const page = read(PRODUCT + "product-page.tsx");
  assert.match(page, /can\(viewer, "product\.openEditor", view\.canCtx\) \? openInEditorOf\(project, product\.id\)/);
  assert.match(page, /tone="primary"/);
  assert.doesNotMatch(page, /EDITOR_HINT|sample board/);
  const block = read(PRODUCT + "product-editor-block.tsx");
  assert.match(block, /can\(viewer, "product\.openEditor", canCtx\)/);
  assert.match(block, /editorHref\(project, productId, step\)/);
  assert.match(block, /editorWorkOf\(\{ projectId, productId \}, headRowId\)/);
  assert.doesNotMatch(block, /stepHref|EDITOR_GLOBAL_NOTE/);
  assert.match(block, /\{caption\}/, "the seed caption slot TB2 fills");
});

test("the product strip reads PRODUCT_SLOTS for its people tab and Media, with the strip's order (P2-EDITOR-16, 18)", () => {
  const tabs = read(PRODUCT + "product-tabs.tsx");
  assert.match(tabs, /panels\.contributors !== undefined &&\s*buyerSide\(viewer\) &&/, "Contributors is the buyer's side only (P0)");
  assert.match(tabs, /customers: panels\.customers !== undefined && can\(viewer, "customers\.see"\),/, "Sales is the owner's (2026-11-15)");
  assert.match(tabs, /label="Product sections"/);
  assert.match(tabs, /onTab\(id === tabs\[0\] \? null : id\)/, "the first tab is never written to ?tab=");
  assert.match(tabs, /mediaFirst: buyerSide\(viewer\),/, "a buyer's side opens on Media; the owner's on the pieces");
});

test("P0: the product page is engineering for the owner — its Sales tab aside (2026-11-15), and Editions only on the buyer's side", () => {
  const slots = read(PRODUCT + "product-slots.tsx");
  assert.match(slots, /customers: CustomersSlot,/);
  // The buyer's side only, and only the product's own copies (2026-11-15: never its project's offers).
  assert.match(slots, /if \(!buyerSide\(props\.viewer\)\) return null;/);
  assert.match(slots, /return <EditionBlock \{\.\.\.props\} \/>;/);
  const page = read(PRODUCT + "product-page.tsx");
  assert.match(page, /<VersionSelect/);
  assert.match(page, /<ProductRail\s+slot=\{slot\}\s+built=\{bp\}\s+confidence=\{confidence\}\s+partChanges=\{partChanges\}/, "Specs and Build check are the rail's");
  assert.match(page, /<ProductMenu\s+slot=\{slot\}/, "the owner's ⋯ menu");
  assert.match(page, /\{lockLine && <LockLine line=\{lockLine\} \/>\}/);
});

test("P0: SLOTS is the engineering page — Contributors, and the commerce blocks only on the buyer's side; Share and Delete are the ⋯ menu's", () => {
  const src = read(DETAILS + "project-page.tsx");
  const slots = slotsOf(src);
  for (const key of ["contributors: ContributorsSlot", "marketplace: MarketplaceSlot", "legal: LegalSlot", "UtilityPillSlot"]) {
    assert.ok(slots.includes(key), key);
  }
  assert.doesNotMatch(slots, /\b(outcome|customers|team|actions|showcase|manage)\s*:/);
  // D11: the owner gives access in Contributors; every other viewer reads the team (name and role).
  assert.match(src, /function ContributorsSlot\(props: SlotProps\) \{\s*return props\.viewer\.kind === "local-owner" \? <ContributorsPanel \{\.\.\.props\} \/> : <TeamTab \{\.\.\.props\} \/>;/);
  assert.doesNotMatch(slots, /BusinessPlanChip|ListingFlow|UtilityPill,/);
  for (const slot of ["MarketplaceSlot", "LegalSlot", "UtilityPillSlot"]) {
    assert.match(src, new RegExp(`function ${slot}\\(props: SlotProps\\) \\{\\s*return buyerSide\\(props\\.viewer\\) \\?`), slot);
  }
  assert.match(read(DETAILS + "slots.ts"), /RAIL_ORDER = \["marketplace", "purchase", "story", "details", "app", "legal", "versions", "log"\]/);
  // Explore marketplace keeps reading the same slots (P2-MARKETPLACE-8).
  const market = read("components/marketplace/market-slots.tsx");
  for (const key of ["contributors: SLOTS.tabs.contributors", "details: SLOTS.rail.details", "legal: SLOTS.rail.legal", "marketplace: MarketLead"]) {
    assert.ok(market.includes(key), key);
  }
});

test("P0: the header's one door to Earn — no pair, no Preview as buyer, and one violet at most", () => {
  const header = read(DETAILS + "header.tsx");
  assert.doesNotMatch(header, /Preview as buyer"|>\s*Preview as buyer|ListingFlow|actions\?\.\[/);
  assert.match(header, /earnButtonOf\(\{/);
  assert.match(header, /reviewPending: review !== null/, "Review version keeps the violet while it is pending");
  assert.match(header, /tone=\{earn\.violet && !publishOptions \? "primary" : "quiet"\}/, "Publish takes the violet while it shows");
  assert.match(header, /tone=\{review \? "quiet" : "primary"\}/, "and gives it to Review version while that is pending");
  assert.match(header, /stageLineOf\(view\.engineering, summary\)/, "the stage line reads the engineering axis");
  assert.match(header, /commercial: earnSource\.commercial,/, "the Earn button reads the commercial axis");
  assert.match(header, /facts: ladder\.ready \? ladder\.facts : null,/, "and the ladder, once its stores have hydrated");
  assert.match(header, /const engineering = context === "project" && !buyerSide\(viewer\);/);
  assert.match(header, /earnHref\(project\.id, "customers"\)/, "the lock line links to the sale in Earn");
  assert.equal(header.match(/tone="primary"/g)?.length, 1, "Review version is the header's only fixed violet");
});

test("a ?sale= deep link keeps its focus: the row is focused a frame after the page's own arrival focus", () => {
  const panel = read(DETAILS + "customers-tab.tsx");
  const arrival = read(DETAILS + "arrival.tsx");
  // The page's h1 focus runs in a parent's effect, after the panel's own effect.
  assert.match(arrival, /titleRef\.current\?\.focus\(\{ preventScroll: true \}\)/);
  assert.match(panel, /deepLinked\.current = true;[\s\S]*?requestAnimationFrame\(\(\) => \{\s*if \(btn\.isConnected\) btn\.focus\(\);/);
  assert.doesNotMatch(panel, /\n\s*btn\.focus\(\);\n\s*\}\);/, "never focused in the same effect pass");
});

test("P0: the moved addresses redirect on the server before the page renders", () => {
  const page = read("app/(create)/projects/[id]/page.tsx");
  assert.match(page, /const moved = projectRedirectOf\(id, await searchParams\);\s*if \(moved\) redirect\(moved\);/);
  assert.match(read("lib/manual/project-summary.ts"), /return earnHref\(projectId, "sell", \{ list: "1" \}\);/);
});

test("the Add a product tile is the owner's first tile; it opens the dialog on the page, never Home (owner, 2026-10-13)", () => {
  const tab = read(DETAILS + "products-tab.tsx");
  assert.doesNotMatch(tab, /\?addTo=\$\{/, "no trip to Home");
  assert.match(tab, /<AddProductDialog project=\{project\}/);
  assert.match(tab, /gate\.reasonOf\("addProduct"\)/, "a blocked project says why instead of opening");
  assert.match(tab, /\{canAddProduct && <AddProductTile/);
  const dialog = read(DETAILS + "add-product-dialog.tsx");
  assert.match(
    dialog,
    /createChat\(prompt\.trim\(\), \{ quality, addTo: project\.id, \.\.\.image \}\)/,
    "AI starts the ordinary chat, on this project, at its Quality, with the box's inspiration image",
  );
  // The shared box owns the inspiration image whole and hands it over stored (owner, 2026-11-18).
  assert.match(dialog, /const start = \(image\?: PromptImage\) =>/);
  const card = read("components/dashboard/prompt-card.tsx");
  assert.match(card, /uploadInspiration\(inspiration\.dataUrl\)/);
  assert.match(card, /onSubmit\(\{ inspiration: up\.url, inspirationName: inspiration\.name \}\)/);
  // The regular AI chat box, not a bare textarea (owner, 2026-11-16).
  assert.match(dialog, /<PromptCard\b/);
  assert.doesNotMatch(dialog, /<textarea\b/);
  // A new product is drawn and built in the AI workspace (owner 2026-12-03).
  assert.match(dialog, /beginRun\(chat\.id\);\s*router\.push\(`\/ai\/\$\{chat\.id\}`\)/);
  assert.match(dialog, /gate\.guard\("addProduct"/, "a manual product passes the listing's pause first");
  assert.match(dialog, /editorHref\(project, rowId, "pcb"\)/);
  assert.match(read(DETAILS + "project-page.tsx"), /canAddProduct=\{can\(viewer, "product\.add", view\.canCtx\)\}/);
});

test("no Premium Parts tab on either page (P2-TABS-30); the project's one ⋯ menu is the header's (owner, 2026-10-11)", () => {
  for (const path of [DETAILS + "header.tsx", DETAILS + "shell.tsx", PRODUCT + "product-page.tsx", PRODUCT + "product-tabs.tsx"]) {
    const src = read(path);
    assert.doesNotMatch(src, /⋮|MoreVertical|"More"|"Options"|Premium Parts/, path);
  }
  const menu = read(DETAILS + "project-menu.tsx");
  assert.match(menu, /aria-label="Project actions"\s+aria-haspopup="menu"/);
  for (const item of ["Edit name and description", "Share to Innovations", "View post", "Delete project…"]) {
    assert.ok(menu.includes(`"${item}"`), item);
  }
  // Activity left the ⋯ for its own card at the top of the rail (owner, 2026-10-13).
  assert.doesNotMatch(menu, /label: "Activity"/);
  assert.match(read(DETAILS + "project-page.tsx"), /<ActivityCard \{\.\.\.props\} \/>/);
  assert.match(read(DETAILS + "header.tsx"), /<ProjectMenu \{\.\.\.slotProps\}/);
});

test("Splits, the Contributors tab and Media phone targets are 44 px at phone width and on a coarse pointer (pd2 final re-verify)", () => {
  const PHONE = /max-md:min-h-\[var\(--touch-min\)\] \[@media\(pointer:coarse\)\]:min-h-\[var\(--touch-min\)\]/;
  const contrib = read(DETAILS + "contributors-tab.tsx");
  assert.match(contrib, new RegExp(`const PHONE_TAP = "${PHONE.source}"`), "Add contributor's phone rule");
  assert.equal(contrib.match(/className=\{PHONE_TAP\}/g)?.length, 2, "both Add contributor buttons (roster and empty state) carry it");
  assert.match(contrib, /const CARD_ACTION = "min-h-\[var\(--touch-min\)\] min-w-\[var\(--touch-min\)\]/, "a card row action is 44 px both ways (Edit)");
  assert.match(contrib, /\[@media\(pointer:coarse\)\]:min-w-\[var\(--touch-min\)\]/, "and a table row action on a coarse pointer");
  assert.match(read(DETAILS + "media-tab.tsx"), /max-md:size-\[var\(--touch-min\)\] \[@media\(pointer:coarse\)\]:size-\[var\(--touch-min\)\]/, "Use as cover");
  assert.match(read(DETAILS + "project-menu.tsx"), /"flex min-h-\[44px\] w-full items-start/, "every ⋯ menu item, Delete project… among them, is 44 px tall");
  // D11: the owner's Contributors tab (contributors/) — Add Contributor, the sub-tabs, Team conversation.
  const panel = read(DETAILS + "contributors/contributors-panel.tsx");
  assert.match(read(DETAILS + "contributors/parts.tsx"), new RegExp(`export const PHONE_TAP = "${PHONE.source}"`), "the Contributors tab's phone rule");
  assert.match(panel, /className=\{PHONE_TAP\}\s*iconLeading=\{<Icon icon=\{PlusSignIcon\}/, "Add Contributor carries it");
  assert.match(panel, /className=\{cn\(QUIET_LINK, PHONE_TAP\)\}/, "and Team conversation");
  assert.match(read("components/network/network-section.tsx"), new RegExp(`cn\\(btn\\.quiet, "mt-2 ${PHONE.source}"\\)`), "the Network tab's Create Network");
  // My projects' and Explore's search: the input is one text row inside a 44 px box; the box focuses it.
  const search = read("components/ideeza/search-input.tsx");
  assert.match(search, /onMouseDown=\{\(e\) => \{\s*if \(e\.target === inputRef\.current \|\| \(e\.target as HTMLElement\)\.closest\("button"\)\) return;\s*e\.preventDefault\(\);\s*inputRef\.current\?\.focus\(\);/, "a press anywhere in the search box focuses its input");
  assert.match(search, /<input\s+ref=\{inputRef\}/);
});
