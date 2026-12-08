// Edit manually from the AI workspace (owner 2026-12-06): the piece's canvas becomes its editor on its own part, right
// there; Save keeps the edit, Cancel puts every document of the product back as it was.
import { test } from "node:test";
import assert from "node:assert/strict";

const edit = await import("../../.tmp-test/lib/ai-run/hand-edit.js");
const views = await import("../../.tmp-test/lib/ai-run/hand-views.js");
const lock = await import("../../.tmp-test/lib/pcb/mode-lock.js");

function store(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    map: m,
  };
}

test("each piece opens its own part of the editor, and the conversation names it", () => {
  assert.equal(edit.HAND_EDITOR.wiring.step, "pcb");
  assert.equal(edit.HAND_EDITOR.wiring.mode, "schematic");
  assert.equal(edit.HAND_EDITOR.pcb.mode, "pcb");
  assert.equal(edit.HAND_EDITOR["3d"].step, "three");
  assert.equal(edit.HAND_EDITOR.code.step, "code");
  assert.equal(edit.handEditLine(null, "pcb"), "PCB: edited by hand.");
  assert.equal(edit.handEditLine("Hub", "3d"), "Hub · 3D Module: edited by hand.");
});

test("Cancel puts the product's documents back, a document the first open made is removed again", () => {
  const docs = store({ "ideeza:pcb:doc:p1:r1": "before" });
  const before = edit.snapshotRow("p1", "r1", docs);
  const session = { projectId: "p1", rowId: "r1", before };
  assert.equal(edit.rowChanged(session, docs), false);
  docs.setItem("ideeza:pcb:doc:p1:r1", "after");
  docs.setItem("ideeza:code:files:p1:r1", "[]");
  assert.equal(edit.rowChanged(session, docs), true);
  edit.restoreRow(session, docs);
  assert.equal(docs.getItem("ideeza:pcb:doc:p1:r1"), "before");
  assert.equal(docs.getItem("ideeza:code:files:p1:r1"), null);
  assert.equal(edit.rowChanged(session, docs), false);
});

test("what an editor writes by itself as it opens is not an edit; Cancel still removes it", () => {
  const docs = store({ "ideeza:3d:shapes:p1:r1": "[box]" });
  const before = edit.snapshotRow("p1", "r1", docs);
  // The 3D Module writes its settings panel the first time it opens.
  docs.setItem("ideeza:3d:right:p1:r1", '{"grid":"IDEEZA-100"}');
  const settled = edit.settledBefore(before, edit.snapshotRow("p1", "r1", docs));
  assert.equal(edit.rowChanged({ projectId: "p1", rowId: "r1", before: settled }, docs), false);
  // A change after the first touch still counts, even to that key.
  docs.setItem("ideeza:3d:right:p1:r1", '{"grid":"IDEEZA-50"}');
  assert.equal(edit.rowChanged({ projectId: "p1", rowId: "r1", before: settled }, docs), true);
  edit.restoreRow({ before }, docs);
  assert.equal(docs.getItem("ideeza:3d:right:p1:r1"), null);
  assert.equal(docs.getItem("ideeza:3d:shapes:p1:r1"), "[box]");
});

test("before Save the run holds the documents; Save moves them to the project's row", () => {
  assert.equal(edit.runProjectId("c1"), "airun_c1");
  const run = "ideeza:pcb:doc:airun_c1:primary";
  const row = "ideeza:pcb:doc:p1:r1";
  // Looked at only, and the row is empty: the run's documents become the row's.
  let docs = store({ [run]: "from the run" });
  assert.equal(edit.adoptRunDocs("c1", "primary", { projectId: "p1", rowId: "r1" }, docs, false), "moved");
  assert.equal(docs.getItem(row), "from the run");
  assert.equal(docs.getItem(run), null);
  // Looked at only, but the row has its own: the row keeps it, the run's copy goes.
  docs = store({ [run]: "from the run", [row]: "the row's" });
  assert.equal(edit.adoptRunDocs("c1", "primary", { projectId: "p1", rowId: "r1" }, docs, false), "dropped");
  assert.equal(docs.getItem(row), "the row's");
  assert.equal(docs.getItem(run), null);
  // Edited by hand in the run: the edit wins.
  docs = store({ [run]: "edited by hand", [row]: "the row's" });
  assert.equal(edit.adoptRunDocs("c1", "primary", { projectId: "p1", rowId: "r1" }, docs, true), "moved");
  assert.equal(docs.getItem(row), "edited by hand");
  // Nothing in the run: nothing to do.
  assert.equal(edit.adoptRunDocs("c1", "primary", { projectId: "p1", rowId: "r1" }, store(), false), "none");
});

test("a saved hand edit shows until IDEEZA AI makes a newer version", () => {
  const s = store();
  views.saveHandView(s, "c1", "primary", "wiring", { at: 100, picture: "<svg/>" });
  const all = views.readHandViews(s, "c1");
  assert.equal(views.handViewOf(all, "primary", "wiring", 50)?.picture, "<svg/>");
  assert.equal(views.handViewOf(all, "primary", "wiring", 150), null, "a newer version is the piece now");
  assert.equal(views.handViewOf(all, "primary", "pcb"), null);
});

test("while one part of the PCB software is open, the other stays shut", () => {
  assert.equal(lock.modeAllowed("pcb", "schematic"), false);
  assert.equal(lock.modeAllowed("schematic", "schematic"), true);
  assert.equal(lock.modeAllowed("3d", "pcb"), true);
  assert.equal(lock.modeAllowed("schematic", "pcb"), false);
  assert.equal(lock.modeAllowed("schematic", null), true);
  assert.match(lock.modeLockReason("schematic"), /Only the Schematic is open/);
});
