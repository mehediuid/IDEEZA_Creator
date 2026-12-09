// The PCB tab's design check (owner 2026-12-08, on the dev team's PCB canvas: "plan the rest as before" → "Build as
// recommended"): the PCB software's own DRC runs on the board IDEEZA AI drew and finds nothing on a sound board, finds
// a cut track, its words are a maker's, and its result answers the Board's "has not run" issue in the run. Then the
// design check panel (owner 2026-12-08, on the dev team's DRC panel: "this is for the DRC check; it's needed"): every
// rule passed or with what it found and where, a manufacturing check, Run again, a filter, Add to chat, Ignore.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { ALL, b1 } from "./fixtures/build-load.mjs";

const L = "../../.tmp-test/lib/";
const { seedPlanOf } = await import(L + "manual/build-load.js");
const { productsOf } = await import(L + "create/history.js");
const { designCheckOf } = await import(L + "pcb/drc.js");
const T = await import(L + "pcb/types.js");
const { boardSizeWordsOf, designWordsOf, problemWordsOf } = await import(L + "pcb/part-of.js");
const { boardCheckOf, withBoardCheck } = await import(L + "ai-run/board-check.js");
const { designCheckListOf, manufacturingCheckOf, placeWordsOf, FAB } = await import(L + "pcb/design-check.js");

/** The board as the PCB software holds it once loaded: the seeded document over the store's own defaults. */
const boardOf = (doc) => ({
  objects: doc.objects,
  pcbBoard: doc.pcbBoard,
  pcbDrcConfig: doc.pcbDrcConfig,
  pcbDiffPairs: doc.pcbDiffPairs ?? T.DEFAULT_DIFF_PAIRS,
  pcbNetClasses: doc.pcbNetClasses ?? T.DEFAULT_NET_CLASSES,
  pcbEqualLength: doc.pcbEqualLength ?? T.DEFAULT_EQUAL_LENGTH_GROUPS,
  pcbPadPairs: doc.pcbPadPairs ?? T.DEFAULT_PAD_PAIRS,
});
const docsOf = (job) =>
  productsOf(job)
    .map((p) => ({ name: p.name, doc: seedPlanOf(job, p, 1).docs.pcb }))
    .filter((x) => x.doc);

test("BOARD-CHECK-1: every board IDEEZA AI draws passes the PCB software's own design check", () => {
  for (const [fixture, job] of Object.entries(ALL)) {
    for (const { name, doc } of docsOf(job)) {
      const issues = designCheckOf(boardOf(doc));
      assert.deepEqual(
        issues.map((i) => `${i.title}: ${i.detail}`),
        [],
        `${fixture} · ${name} passes`,
      );
    }
  }
});

test("BOARD-CHECK-2: tracks are written in mil, as the PCB software reads them; the editor's sample groups stay out", () => {
  const { doc } = docsOf(b1)[0];
  const tracks = doc.objects.filter((o) => o.scope === "pcb" && o.kind === "track");
  assert.ok(tracks.length > 0, "the board is routed");
  for (const t of tracks) assert.ok([10, 20].includes(t.width), `track ${t.id} is 10 or 20 mil, not ${t.width}`);
  assert.deepEqual(doc.pcbEqualLength, [], "no DDR length group on a product without DDR");
  assert.deepEqual(doc.pcbPadPairs, [], "no sample pad pair");
});

test("BOARD-CHECK-3: a track cut away leaves its net in pieces, and the check says so in a maker's words", () => {
  const { doc } = docsOf(b1)[0];
  const tracks = doc.objects.filter((o) => o.scope === "pcb" && o.kind === "track" && o.net && o.net !== "GND");
  // Cut one track of a signal net that has a single path: the net is no longer joined up.
  let found = null;
  for (const cut of tracks) {
    const issues = designCheckOf(boardOf({ ...doc, objects: doc.objects.filter((o) => o.id !== cut.id) }));
    const split = issues.find((i) => i.rule === "disconnect");
    if (split) {
      found = { cut, split, issues };
      break;
    }
  }
  assert.ok(found, "removing a track splits a net");
  assert.match(problemWordsOf(found.split), /isn't joined up: \d+ separate pieces$/);
  assert.equal(designWordsOf(found.issues), found.issues.length === 1 ? "1 problem" : `${found.issues.length} problems`);
  assert.equal(designWordsOf([]), "No problems");
});

test("BOARD-CHECK-4: a supply net (GND, the rails) may run long across the board", () => {
  const { doc } = docsOf(b1)[0];
  const gnd = doc.objects.find((o) => o.scope === "pcb" && o.kind === "track" && o.net === "GND");
  assert.ok(gnd, "the board has a GND track");
  // One 200 mm ground track is fine on a supply net.
  const long = { ...gnd, id: "long-gnd", endX: gnd.x + 2000, endY: gnd.y };
  const issues = designCheckOf(boardOf({ ...doc, objects: [...doc.objects, long] }));
  assert.ok(!issues.some((i) => i.title === "Net length" && /GND/.test(i.detail)), "GND is a supply net");
});

test("BOARD-CHECK-5: the board's size and each finding in plain words", () => {
  assert.equal(boardSizeWordsOf({ width: 600, height: 510 }), "60.0 × 51.0 mm");
  assert.equal(
    problemWordsOf({ title: "Track width", rule: "physics", detail: "GND track 0.10mm < min 0.15mm" }),
    "A GND track is thinner than 0.15 mm",
  );
  assert.equal(
    problemWordsOf({ title: "Via size", rule: "physics", detail: "via hole 0.20mm < min 0.30mm" }),
    "A via's hole is smaller than 0.30 mm",
  );
  assert.equal(problemWordsOf({ title: "Something new", detail: "a thing" }), "Something new: a thing");
});

test("BOARD-CHECK-6: the layers hidden in the view never reach the saved board", () => {
  const top = T.DEFAULT_PCB_LAYERS.find((l) => l.id === "top");
  assert.equal(T.layerShown({ viewHiddenLayers: [] }, top), true);
  assert.equal(T.layerShown({ viewHiddenLayers: ["top"] }, top), false);
  assert.equal(T.layerShown({}, { ...top, visible: false }), false, "a layer the board hides stays hidden");
  const src = readFileSync(new URL("../../src/lib/pcb/store.tsx", import.meta.url), "utf8");
  const fields = src.match(/const DOC_FIELDS[\s\S]*?\];/)?.[0] ?? "";
  assert.ok(fields.includes("pcbLayers"), "the board's own layers are saved");
  assert.ok(!fields.includes("viewHiddenLayers"), "what the view hides is not");
});

test("BOARD-CHECK-7: the check answers the Board's \"has not run\" issue for the version on screen", () => {
  const notRun = {
    group: "design-rule",
    notRun: true,
    text: "Design rule checks have not run — this build produces a parts list and a board outline, not a copper layout.",
  };
  const other = { group: "assembly", text: "The pack can brown out — the motors draw more than it gives." };
  const issues = [notRun, other];
  // Not run yet: the line says where it runs.
  assert.deepEqual(withBoardCheck(issues, null), [
    { ...notRun, text: "Design rule checks have not run — it runs on the routed board when you open the PCB." },
    other,
  ]);
  // Passed on the version shown: the line goes, the other checks stay.
  const run = { current: {}, boardChecks: { primary: { v: 1, at: 1, problems: [] } } };
  assert.equal(boardCheckOf(run, "primary")?.v, 1);
  assert.deepEqual(withBoardCheck(issues, boardCheckOf(run, "primary")), [other]);
  // Found problems: they are the Board's issue, one line naming the first.
  const found = withBoardCheck(issues, { v: 1, at: 1, problems: ["GND isn't joined up: 2 separate pieces", "A via is smaller than 0.60 mm"] });
  assert.deepEqual(found[0], {
    group: "design-rule",
    text: "The design check found 2 problems on the board — GND isn't joined up: 2 separate pieces, and 1 more.",
  });
  assert.equal(withBoardCheck([notRun], { v: 1, at: 1, problems: ["A track is thinner than 0.15 mm"] })[0].text, "The design check found a problem on the board — A track is thinner than 0.15 mm.");
  // A check of an older version answers nothing: the version shown hasn't been checked.
  assert.equal(boardCheckOf({ current: { primary: 2 }, boardChecks: run.boardChecks }, "primary"), null);
  assert.equal(boardCheckOf({ current: {} }, "primary"), null);
  // The issue rows use it, keep the key a "has not run" line was answered under, and point at the PCB.
  const status = readFileSync(new URL("../../src/lib/ai-run/status.ts", import.meta.url), "utf8");
  assert.match(status, /withBoardCheck\(p\.issues, boardCheckOf\(run, p\.productId\)\)/);
  assert.match(status, /const key = `\$\{p\.productId\}\|\$\{i\.group\}\|\$\{said \?\? i\.text\}`/);
  assert.match(status, /Open the PCB: the design check runs there on the board\./);
  const useRun = readFileSync(new URL("../../src/components/ai-workspace/use-run.ts", import.meta.url), "utf8");
  assert.match(useRun, /boardChecks: \{ \.\.\.r\.boardChecks, \[productId\]: \{ v, at, problems \} \}/);
  assert.match(useRun, /PCB: the design check passed, no problems\./);
});

test("BOARD-CHECK-8: the PCB tab shows Layers and the design check, and reports the check to the run", () => {
  const bar = readFileSync(new URL("../../src/components/ai-workspace/part-bar.tsx", import.meta.url), "utf8");
  const view = readFileSync(new URL("../../src/components/ai-workspace/product-view.tsx", import.meta.url), "utf8");
  const ws = readFileSync(new URL("../../src/components/ai-workspace/workspace.tsx", import.meta.url), "utf8");
  assert.match(bar, /export function LayersMenu\(\)/);
  assert.match(bar, /\["top", "bottom", "topSilk", "bottomSilk", "outline"\]/, "the PCB software's main layers");
  assert.match(bar, /checked: shown/, "each layer is an on/off row");
  assert.match(bar, /setViewLayerHidden\(null\)/, "leaving shows every layer again");
  assert.match(bar, /designCheckListOf\(/, "the PCB software's own DRC and the manufacturing check");
  assert.match(bar, /Design check: \{designWordsOf\(problems\)\.toLowerCase\(\)\}/);
  assert.match(view, /\{host && <LayersMenu \/>\}/, "flat or in 3D");
  assert.match(view, /<SheetFacts\s+scope="pcb"\s+productId=\{product\.id\}\s+of=\{host\.scope\}\s+check=/);
  assert.match(ws, /<BoardCheckProvider value=\{boardCheck\}>/);
  assert.match(ws, /report: r\.boardChecked,\s*checkOf: \(id\) => boardCheckOf\(r\.run, id\),/);
  // No Manufacture, no Open KiCad, no tool column in the read-only PCB (owner: "the red marks are bad").
  for (const gone of ["Manufacture", "Open KiCad", "Open in KiCad"]) assert.ok(!view.includes(`>${gone}<`), `${gone} isn't there`);
  // Said once per board a view loaded: two tabs holding different boards answered each other without end (walk
  // 2026-12-08, the conversation filled with "passed" / "found a problem").
  assert.match(bar, /if \(sent\.current\?\.objects === objects && sent\.current\.productId === productId\) return;/);
  // A net in pieces opens picked and lit; Esc lets it go.
  assert.match(bar, /if \(row\.net && copper\.length\) actions\.highlightNet\(row\.net\);/);
  assert.match(bar, /useLetGoOnEscape\(ready && findingHeld, \(\) => \{\s+actions\.highlightNet\(null\);/);
  // The facts give way beside the wider PCB bar, at 12 px (owner 2026-12-09): parts under 1080, the size from 768 to
  // 959; the check stays.
  assert.match(bar, /truncate \[@container\(max-width:1079px\)\]:hidden/);
  assert.match(bar, /\[@container\(min-width:768px\)_and_\(max-width:959px\)\]:hidden/);
});

test("BOARD-CHECK-9: on every board IDEEZA AI draws, every rule passes — the manufacturing check too", () => {
  const always = ["clearance", "track-width", "via-size", "net-length", "disconnect", "free-copper", "net-class", "dfm-drill", "dfm-ring", "dfm-track", "dfm-edge"];
  for (const [fixture, job] of Object.entries(ALL)) {
    for (const { name, doc } of docsOf(job)) {
      const check = designCheckListOf(boardOf(doc));
      assert.deepEqual(check.problems.map((r) => `${r.title} [${r.place}]`), [], `${fixture} · ${name}: no problems`);
      assert.deepEqual(manufacturingCheckOf(doc.objects, doc.pcbBoard), [], `${fixture} · ${name}: a standard fab builds it`);
      for (const key of always) assert.ok(check.passed.some((r) => r.key === key), `${fixture} · ${name}: ${key} passed`);
      assert.equal(check.rules, check.passed.length, "every rule that ran is listed as passed");
      for (const r of check.passed) assert.ok(r.detail, `${r.key} says what it held the board to`);
      assert.ok(!check.passed.some((r) => r.key === "equal-length" || r.key === "pad-pair"), "no length group, no pad pair: not listed");
    }
  }
  assert.equal(FAB.drill, 0.3);
  assert.equal(placeWordsOf({ x: 48, y: 23.7 }), "X 48.00, Y 23.70 mm");
});

test("BOARD-CHECK-10: a finding says where it is; ignored, it is listed and no longer counted", () => {
  const { doc } = docsOf(b1)[0];
  const tracks = doc.objects.filter((o) => o.scope === "pcb" && o.kind === "track" && o.net && o.net !== "GND");
  let cut = null;
  for (const t of tracks) {
    const check = designCheckListOf(boardOf({ ...doc, objects: doc.objects.filter((o) => o.id !== t.id) }));
    if (check.problems.some((r) => r.rule === "disconnect")) {
      cut = { t, check };
      break;
    }
  }
  assert.ok(cut, "removing a track splits a net");
  const split = cut.check.problems.find((r) => r.rule === "disconnect");
  assert.equal(split.category, "Connections");
  assert.equal(split.place, `Net ${split.net}`, "a net in pieces is named by its net");
  assert.match(split.title, /isn't joined up/);
  assert.ok(!cut.check.passed.some((r) => r.key === "disconnect"), "the rule that found it is not also passed");
  // The same board gives the same keys: an ignored finding stays ignored while the board stays the same.
  const board = boardOf({ ...doc, objects: doc.objects.filter((o) => o.id !== cut.t.id) });
  assert.deepEqual(designCheckListOf(board).problems.map((r) => r.key), cut.check.problems.map((r) => r.key));
  const ignored = designCheckListOf(board, [split.key]);
  assert.ok(!ignored.problems.includes(split) && !ignored.problems.some((r) => r.key === split.key), "no longer counted");
  assert.deepEqual(ignored.ignored.map((r) => r.key), [split.key], "still listed");
  assert.equal(ignored.rows.length, cut.check.rows.length, "every row stays in the list");

  // A via too small for a standard fab: a manufacturing finding at its place on the board, in mm.
  const via = doc.objects.find((o) => o.scope === "pcb" && o.kind === "via");
  assert.ok(via, "the board has a via");
  const small = { ...via, id: "small-via", width: 16, drill: 10 };
  const fab = designCheckListOf(boardOf({ ...doc, objects: [...doc.objects, small] }));
  const drill = fab.manufacturing.find((r) => r.rule === "dfm-drill");
  assert.ok(drill, "a 0.25 mm hole is under the fab's 0.3 mm");
  assert.equal(drill.category, "Manufacturing");
  assert.equal(drill.place, "Via");
  assert.deepEqual(drill.at, { x: (via.x - 60) / 10, y: (via.y - 60) / 10 });
  assert.ok(fab.manufacturing.some((r) => r.rule === "dfm-ring"), "and its copper ring is too thin");
});

test("BOARD-CHECK-11: the design check opens its panel at the PCB's right, with all the dev panel has", () => {
  const frame = readFileSync(new URL("../../src/components/ai-workspace/zoom-frame.tsx", import.meta.url), "utf8");
  const panel = readFileSync(new URL("../../src/components/ai-workspace/design-check-panel.tsx", import.meta.url), "utf8");
  const bar = readFileSync(new URL("../../src/components/ai-workspace/part-bar.tsx", import.meta.url), "utf8");
  const view = readFileSync(new URL("../../src/components/ai-workspace/product-view.tsx", import.meta.url), "utf8");
  const useRun = readFileSync(new URL("../../src/components/ai-workspace/use-run.ts", import.meta.url), "utf8");
  // The frame docks a panel beside the canvas while both fit (full screen keeps it), else a DS drawer.
  assert.match(frame, /const PANEL_ROOM = 720;/);
  assert.match(frame, /w-\[var\(--layout-card-min\)\] shrink-0 flex-col border-l/);
  assert.match(frame, /<Drawer open onClose=\{panel\.onClose\} title=\{panel\.title\}/);
  assert.match(view, /title: "Design check",\s+onClose: \(\) => setCheckFor\(null\),\s+body: \(docked\) => \(\s+<DesignCheckPanel\s+productId=\{product\.id\}\s+onShown=\{docked \? undefined : \(\) => setCheckFor\(null\)\}/);
  // The facts line is the way in: one button, open or not.
  assert.match(bar, /aria-expanded=\{check\?\.open \?\? false\}/);
  assert.ok(!/What the design check found/.test(bar), "the old menu of findings is gone");
  // How it went, Run again, the "All (n)" filter.
  assert.match(panel, /"Design rules: no problems"/);
  assert.match(panel, /"Manufacturing check passed\."/);
  assert.match(panel, /Run again/);
  assert.match(panel, /\{shown\.label\} \(\{shown\.n\}\)/);
  // Each card: state, group, the rule's id, where it is with a way to select it there — DS parts only. No Add to chat,
  // no Ignore (owner 2026-12-08: "they aren't needed here").
  for (const part of ["<Badge tone={st.tone}>", "{row.category}", "{row.rule}", "placeWordsOf(row.at)", "Select it on the board"])
    assert.ok(panel.includes(part), `a card has ${part}`);
  for (const gone of ["usePartPick", "setPicked", '"Add to chat"', "link?.ignore", "Count it again", "isIgnored"])
    assert.ok(!panel.includes(gone), `${gone} is gone`);
  assert.match(panel, /from "@\/components\/ideeza"/);
  assert.ok(!/\bbg-(red|green|yellow|amber|gray)-/.test(panel), "no colours of its own");
  // Every finding counts: nothing ignored is kept or read back.
  assert.ok(!/boardIgnored|ignored/.test(useRun), "no ignore in the run");
  assert.ok(!/link\?\.checkOf\(productId\)\?\.ignored/.test(bar), "the check reads no ignored findings");
  assert.match(useRun, /if \(same && again\) return/);
});

test("BOARD-CHECK-12: a finding's show button picks it on the board — a net in pieces is ringed where the pieces part", () => {
  const { doc } = docsOf(b1)[0];
  const tracks = doc.objects.filter((o) => o.scope === "pcb" && o.kind === "track" && o.net && o.net !== "GND");
  // The longest track of a net: cut, the net falls in two.
  const t = [...tracks].sort((a, b) => Math.hypot(b.endX - b.x, b.endY - b.y) - Math.hypot(a.endX - a.x, a.endY - a.y))
    .find((x) => designCheckListOf(boardOf({ ...doc, objects: doc.objects.filter((o) => o.id !== x.id) })).problems.some((r) => r.rule === "disconnect"));
  assert.ok(t, "a long track whose cut splits its net");
  const objects = doc.objects.filter((o) => o.id !== t.id);
  const split = designCheckListOf(boardOf({ ...doc, objects })).problems.find((r) => r.rule === "disconnect");
  // The two ends that no longer meet: one on each piece, named so the canvas can pick and fit them.
  const ids = split.issue.ids;
  assert.equal(ids.length, 2, "the finding names the copper either side of the gap");
  const [a, b] = ids.map((id) => objects.find((o) => o.id === id));
  assert.ok(a && b && a.net === split.net && b.net === split.net, "both on the net in pieces");
  // Where it is: between those two ends — where the cut track ran, not the net's first object.
  const at = { x: 60 + split.at.x * 10, y: 60 + split.at.y * 10 };
  const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const ends = (o) => [{ x: o.x, y: o.y }, { x: o.endX ?? o.x, y: o.endY ?? o.y }];
  const gap = Math.min(...ends(a).flatMap((p) => ends(b).map((q) => near(p, q))));
  for (const o of [a, b]) assert.ok(Math.min(...ends(o).map((p) => near(p, at))) <= gap / 2 + 1, "the spot sits between the two ends");
  const cutEnds = ends(t);
  assert.ok(Math.min(...cutEnds.map((p) => near(p, at))) <= Math.hypot(t.endX - t.x, t.endY - t.y), "along the track that was cut");

  // The show button picks it as a click would: the part, or the net's copper, ringed where it is and fitted.
  const bar = readFileSync(new URL("../../src/components/ai-workspace/part-bar.tsx", import.meta.url), "utf8");
  const store = readFileSync(new URL("../../src/lib/pcb/store.tsx", import.meta.url), "utf8");
  assert.match(bar, /actions\.showPart\(row\.partId\);/);
  // Picked with the picked part's dashed frame round where it is (a net: between the pieces' two loose ends), held while
  // that pick holds.
  assert.match(bar, /if \(picked\.length && box\) \{\s+actions\.selectFinding\(picked\.map\(\(o\) => o\.id\), box, true, about\);\s+return actions\.zoomFit\("view", 160\);/);
  // A part draws its own picked outline: its finding adds no second frame.
  assert.match(bar, /actions\.selectFinding\(\[part\.id\], around\(part\.x, part\.y, frame\), false, about\);/);
  assert.match(store, /selectFinding: \(ids, box, frame = true, about\) =>\s+merge\(\{ selectedIds: ids, selSub: "none", findingMark: \{ ids, box, frame, \.\.\.\(about \? \{ about \} : null\) \} \}\)/);
  // The view fits round a held finding, and the canvas's own fit (on open, on resize) is that same fit, so a finding
  // shown as the drawing opens stays in view.
  assert.match(store, /const mark = target === "view" && s\.findingMark && s\.findingMark\.ids === s\.selectedIds \? s\.findingMark\.box : null;/);
  const canvas = readFileSync(new URL("../../src/components/pcb/canvas-area.tsx", import.meta.url), "utf8");
  assert.match(canvas, /requestAnimationFrame\(\(\) => actions\.zoomFit\("view", 160\)\)/);
  assert.match(bar, /if \(spot\) actions\.probeAt\(spot\.x, spot\.y\);/);
  assert.match(store, /probeAt: \(x, y\) => \{/);
  const drawn = readFileSync(new URL("../../src/components/pcb/placed-objects.tsx", import.meta.url), "utf8");
  assert.match(drawn, /probe\?\.at && <div key=\{probe\.nonce\} className="ix-probe"/, "the ring drawn at the spot");
  assert.match(drawn, /state\.findingMark\?\.frame && state\.findingMark\.ids === state\.selectedIds/, "the frame only while its pick holds");
  assert.match(drawn, /stroke=\{SELECTED\} strokeWidth=\{1\.8\} strokeDasharray="4 3"/, "the picked part's dashed line");
  // The editors' own styles (the ring among them) load in the workspace too: they were missing, so the ring sat off the
  // board.
  const editor = readFileSync(new URL("../../src/components/ai-workspace/piece-editor.tsx", import.meta.url), "utf8");
  assert.match(editor, /import "@\/app\/pcb\/pcb-editor\.css";/);
});

test("BOARD-CHECK-13: the PCB has the same controls flat and in 3D", async () => {
  const { derivePcbScene } = await import(L + "pcb/pcb-scene.js");
  const { doc } = docsOf(b1)[0];
  const state = { ...T.initialState, objects: doc.objects, pcbBoard: doc.pcbBoard, pcbLayers: T.DEFAULT_PCB_LAYERS, viewHiddenLayers: [] };
  const all = derivePcbScene(state);
  assert.ok(all.tracks.some((t) => t.top) && !all.board.hidden, "every layer shown: the slab and the top copper");
  // A layer hidden in the Layers menu is hidden in 3D too; the Board Outline is the board itself.
  const noTop = derivePcbScene({ ...state, viewHiddenLayers: ["top"] });
  assert.ok(!noTop.tracks.some((t) => t.top), "Top Layer hidden: no top copper in 3D");
  assert.equal(derivePcbScene({ ...state, viewHiddenLayers: ["outline"] }).board.hidden, true, "Board Outline hidden: no slab");
  assert.deepEqual(state.viewHiddenLayers, [], "the board's own layers never change");

  const read = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), "utf8");
  const view = read("components/ai-workspace/product-view.tsx");
  const bar = read("components/ai-workspace/part-bar.tsx");
  const zoom = read("components/ai-workspace/piece-editor.tsx");
  const three = read("components/pcb/pcb-three-view-impl.tsx");
  const meshes = read("components/pcb/pcb-meshes.tsx");
  // Layers, the part bar, the pick hint, the facts with the design check, its panel and the zoom: shown by `host`
  // alone, never by the 2D view.
  assert.ok(!/boardView === "2d" &&/.test(view) && !/host && boardView === "2d"/.test(view), "nothing waits for the flat view");
  assert.match(view, /above=\{host \? <DrawingPartBar scope="pcb"/);
  assert.match(view, /side=\{host \? <PickHint scope="pcb" \/> : undefined\}/);
  assert.match(view, /const checkOpen = !!host && checkFor === product\.id;/);
  assert.match(bar, /export const inView = \(mode: string, scope: DrawingScope\) => mode === scope \|\| \(scope === "pcb" && mode === "3d"\);/);
  for (const at of ["const part = inView(state.mode, scope)", "if (!inView(state.mode, scope) || pickedPart", 'if (!inView(state.mode, "pcb")) return null;', 'const ready = inView(state.mode, "pcb")'])
    assert.ok(bar.includes(at), at);
  // A finding shown from 3D: the board goes flat, then it is shown.
  assert.match(view, /setShowLater\(row\);\s+setBoardView\("2d"\);/);
  assert.match(bar, /export function ShowFindingLater/);
  // The zoom: − % + in 3D step the camera and fit the board.
  assert.match(zoom, /in3d \? pcb\.pcb3dZoomBy\(1 \/ 1\.25\) : pcb\.zoomOut\(\)/);
  assert.match(zoom, /in3d \? pcb\.pcb3dFit\(\) : pcb\.zoomFit\("drawing", 160\)/);
  assert.match(three, /zoomNonce=\{p3d\.zoomNonce\}/);
  assert.match(three, /onZoom=\{pcb3dSetZoom\}/);
  // A part's body is picked as on the flat drawing (the same pick), a click on nothing lets it go, a drag orbits.
  assert.match(three, /onPick: \(id\) => selectPlaced\(id\)/);
  assert.match(three, /selectPlaced\(null\)/);
  assert.match(meshes, /if \(e\.delta <= CLICK_SLOP_PX\) pick\.onPick\(b\.id\);/);
  assert.match(meshes, /<PickBox key=\{`pick-\$\{b\.id\}`\}/);
  assert.match(meshes, /\{!scene\.board\.hidden && <PcbSlabMesh board=\{scene\.board\} \/>\}/);
});

test("BOARD-CHECK-14: a finding picked from the panel has the picked part's bar under the drawing (owner 2026-12-08)", async () => {
  // "Selected from there, it is selected in the canvas — but the options that came at the bottom, Add to chat and the
  // others, are missing; everything the same as the normal behaviour."
  const { computeNets } = await import(L + "pcb/nets.js");
  const { doc } = docsOf(b1)[0];
  const sch = doc.objects.filter((o) => (!o.scope || o.scope === "schematic"));
  const net = doc.objects.find((o) => o.scope === "pcb" && o.kind === "track" && o.net && o.net !== "GND").net;
  const ids = computeNets(sch).membersOf(net);
  assert.ok(ids.length > 0, "the board's net is found on the schematic too (its wires, labels and pins)");

  const bar = readFileSync(new URL("../../src/components/ai-workspace/part-bar.tsx", import.meta.url), "utf8");
  const types = readFileSync(new URL("../../src/lib/pcb/types.ts", import.meta.url), "utf8");
  // The pick keeps what it is about, so the bar can name it and show it on the other drawing.
  assert.match(types, /about\?: FindingAbout;/);
  assert.match(bar, /const about = aboutOf\(row\);/);
  // The bar: the place ("Net DIN") and what it found, Add to chat (the finding's own tag), the other drawing.
  assert.match(bar, /const finding = part \? null : heldFindingOf\(state, scope\);/);
  assert.match(bar, /return <PartBar refName=\{tag\.ref\} value=\{finding\.title\} added=\{added\} onAdd=\{\(\) => setPicked\(tag\)\} other=\{other\} \/>;/);
  assert.match(bar, /id: `drc:\$\{finding\.key\}`,[\s\S]{0,160}finding: true,/);
  assert.match(bar, /label: "View on PCB",[\s\S]{0,120}showFinding\(rowOf\(finding\), objects, actions\);\s+onOther\("pcb"\);/);
  assert.match(bar, /label: "View on schematic",[\s\S]{0,320}actions\.selectFinding\(netThere\.ids, netThere\.box, false, finding\);/);
  // Esc lets it go as it lets a part go; let go on either drawing, its lit net goes dark; the pick hint waits meanwhile.
  assert.match(bar, /useLetGoOnEscape\(!!part \|\| !!finding, \(\) => \{/);
  assert.match(bar, /if \(wasHeld\.current && !markHeld\) goDark\(\);/);
  assert.match(bar, /\|\| heldFindingOf\(state, scope\)\) return null;/);
});

test("BOARD-CHECK-15: a finding picked on the flat board stays picked in 3D (owner 2026-12-08)", () => {
  // "Going to 3D from the DRC check, it isn't selected." The 3D view draws the same pick: its copper in the selection
  // colour, its place in the same dashed frame, the same bar under it; a click on nothing lets it go.
  const read = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), "utf8");
  const three = read("components/pcb/pcb-three-view-impl.tsx");
  const meshes = read("components/pcb/pcb-meshes.tsx");
  assert.match(three, /const frame = mark\?\.frame && mark\.ids === state\.selectedIds \? mark\.box : null;/);
  assert.match(three, /\{ selected: state\.selectedIds, color: selectColor, frame, onPick:/);
  assert.match(meshes, /<PickCopper scene=\{scene\} selected=\{pick\.selected\}/);
  for (const of of ["scene.tracks.filter((t) => on(t.id))", "scene.vias.filter((v) => on(v.id))", "scene.pads.filter((p) => on(p.id))"])
    assert.ok(meshes.includes(of), of);
  assert.match(meshes, /\{pick\?\.frame && <PickFrame scene=\{scene\} box=\{pick\.frame\}/);
  // The frame maps canvas px to the scene as the scene does (its centre and scale), dashed as on the flat drawing.
  assert.match(meshes, /const x1 = \(box\.minX - c\.x\) \/ s;/);
  assert.match(meshes, /dashed\s+dashSize=\{8 \/ s\}\s+gapSize=\{6 \/ s\}/);
  // Switching 2D ⇄ 3D leaves the pick alone.
  const store = read("lib/pcb/store.tsx");
  assert.match(store, /merge\(\{ mode: m, openMenu: null, ctx: null \}\);/);
  // Every zoom press counts, two before a render too.
  assert.match(three, /const steps = zoomNonce - applied\.current;/);
  assert.match(three, /const factor = zoomStep \*\* steps;/);
});

test("BOARD-CHECK-AUTO: the build's board is checked as soon as it is drawn, as the PCB tab checks it (owner 2026-12-09)", async () => {
  const { builtBoardProblems } = await import(L + "ai-run/built-board-check.js");
  for (const [fixture, job] of Object.entries(ALL)) {
    for (const p of productsOf(job)) {
      const doc = seedPlanOf(job, p, 1).docs.pcb;
      const got = builtBoardProblems(job, p, 1);
      if (!doc || !doc.objects?.some((o) => o.scope === "pcb")) {
        assert.equal(got, null, `${fixture} · ${p.name}: no board, nothing to say`);
        continue;
      }
      assert.deepEqual(got, designCheckListOf(boardOf(doc)).problems.map((r) => r.title), `${fixture} · ${p.name}: the PCB tab's own result`);
      assert.deepEqual(got, [], `${fixture} · ${p.name}: passes`);
    }
  }
  const { planWords, planWordsStarted } = await import(L + "create/questions.js");
  assert.equal(planWordsStarted(planWords(["Lamp"], false)), "I have everything I need. The plan: **Lamp**.");
  assert.equal(planWordsStarted(planWords(["Drone", "Remote"], false)), "I have everything I need. The plan: **Drone**, with a **Remote**.");
});
