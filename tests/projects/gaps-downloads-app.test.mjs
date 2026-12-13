// Downloads for the owner and the app (dev team's gap list, item 3, 2026-12-13): the 3D model beside 3D print,
// the PCB's production files (Gerbers, drills, pick-and-place, BOM) from the board the build drew, the project
// ⋯ "Download all files", and the App block (download for the owner and holders, ask the owner otherwise).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL } from "./fixtures/build-load.mjs";

const L = "../../.tmp-test/lib/";
const { seedPlanOf } = await import(L + "manual/build-load.js");
const { productsOf } = await import(L + "create/history.js");
const P = await import(L + "pcb/production-files.js");
const A = await import(L + "project-app/app-record.js");
const links = await import(L + "messages/links.js");

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));

const boards = Object.values(ALL).flatMap((job) =>
  productsOf(job)
    .map((p) => ({ p, doc: seedPlanOf(job, p, 1).docs.pcb }))
    .filter((x) => P.hasBoard(x.doc)),
);

test("GAP3-1: every built board gives the factory's files, named and in millimetres", () => {
  assert.ok(boards.length > 0, "the fixtures have boards");
  for (const { p, doc } of boards) {
    const files = P.productionFilesOf(doc, "car", { bomCsv: "Part,Qty\nU1,1\n", productName: p.name });
    const names = files.map((f) => f.name);
    for (const layer of ["F_Cu", "B_Cu", "F_Mask", "B_Mask", "F_Paste", "B_Paste", "F_SilkS", "B_SilkS", "Edge_Cuts"]) {
      const g = files.find((f) => f.name === `car-${layer}.gbr`);
      assert.ok(g, `${p.name} ${layer}`);
      assert.match(g.text, /%FSLAX46Y46\*%\n%MOMM\*%/);
      assert.match(g.text, /M02\*\n$/);
    }
    for (const n of ["car-PTH.drl", "car-NPTH.drl", "car-pick-and-place.csv", "car-bom.csv", "README.txt"]) assert.ok(names.includes(n), n);
    const top = files.find((f) => f.name === "car-F_Cu.gbr").text;
    assert.match(top, /D03\*|G36\*/, "pads on the top copper");
    assert.match(top, /D01\*/, "tracks on the top copper");
    const drill = files.find((f) => f.name === "car-PTH.drl").text;
    assert.match(drill, /^M48\nM? ?/);
    assert.match(drill, /METRIC/);
    assert.match(drill, /T1C0\.\d{3}/, "a plated drill size");
    assert.match(files.find((f) => f.name === "car-NPTH.drl").text, /X\d+\.\d{3}Y\d+\.\d{3}/, "the corner holes");
    assert.match(files.find((f) => f.name === "car-pick-and-place.csv").text, /Designator/);
    // Tracks are written at their true width: mil → mm (10 mil = 0.254 mm).
    assert.match(top, /%ADD\d+C,0\.2540\*%|%ADD\d+C,0\.5080\*%/);
  }
});

test("GAP3-2: no board, no files; the zip folder holds them", () => {
  assert.equal(P.hasBoard(null), false);
  assert.equal(P.hasBoard({ objects: [] }), false);
  const { doc } = boards[0];
  const entries = P.productionZipEntries(P.productionFilesOf(doc, "x"), "x-production");
  assert.ok(entries.every((e) => e.name.startsWith("x-production/")));
});

test("GAP3-3: the 3D model, production files and Download all files are where the brief puts them", () => {
  const del = read("components/projects/product/product-deliverables.tsx");
  assert.match(del, /<PrintButton[^>]*\/>\s*<ModelDownload/);
  assert.match(del, /Download 3D model \(\.glb\)/);
  assert.match(del, /modelFileOf\(job, product\)/, "only when a real model exists");
  assert.match(del, /DeliverablesAccess/);
  assert.match(del, /<ProductionDownload job=\{job\} product=\{product\}/);
  const pd = read("components/projects/product/production-download.tsx");
  assert.match(pd, /Download production files/);
  assert.match(pd, /disabled=\{block !== null\}/);
  const files = read("components/projects/product/product-files.ts");
  assert.match(files, /Ready once the PCB is built\./);
  assert.match(files, /seedPlanOf\(job, product, 1\)/);
  const menu = read("components/projects/details/project-menu.tsx");
  assert.match(menu, /label: "Download all files"/);
  assert.match(menu, /unavailable: projectFilesBlockOf\(fileProducts\)/);
  assert.match(files, /Nothing is built yet\./);
});

test("GAP3-4: the app record reads a built app only, and the demo app is planted once", () => {
  assert.equal(A.projectAppOf({ v: 1, projectId: "p", name: "X", lastBuild: null }, "p"), null, "not built");
  assert.equal(A.projectAppOf({ v: 1, projectId: "q", name: "X", lastBuild: { id: "b", at: 1 } }, "p"), null, "another project");
  const app = A.projectAppOf({ v: 1, projectId: "p", name: "Pal", lastBuild: { id: "b", at: 1 }, screens: [] }, "p");
  assert.equal(app.version, "1.0");
  assert.equal(app.filename, "pal-1-0.apk");
  assert.match(A.appLineOf(app), /^Version 1\.0 · \d+ bytes$/);
  const store = new Map();
  const s = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(A.plantDemoApp(s, 5, () => true), true);
  const demo = A.projectAppOf(JSON.parse(store.get(A.appKey(A.DEMO_APP_PROJECT))), A.DEMO_APP_PROJECT);
  assert.equal(demo.name, "PlantPal");
  assert.equal(demo.sample, true);
  assert.equal(demo.filename, "plantpal-1-0-sample.apk");
  store.delete(A.appKey(A.DEMO_APP_PROJECT));
  assert.equal(A.plantDemoApp(s, 6, () => true), false, "once per account");
  const fresh = new Map();
  const f = { getItem: (k) => fresh.get(k) ?? null, setItem: (k, v) => fresh.set(k, v) };
  assert.equal(A.plantDemoApp(f, 5, () => false), false, "no Smart Plant Pot, no app");
  assert.equal(A.askForAppText("Smart Plant Pot"), "Could you share the Smart Plant Pot app?");
});

test("GAP3-5: the App block: download for the owner and holders, ask the owner otherwise", () => {
  const rail = read("components/projects/details/rail-app.tsx");
  assert.match(rail, /Download app \(\.apk\)/);
  assert.match(rail, /Ask the owner for the app/);
  assert.match(rail, /Sample app · Prototype only/);
  assert.match(rail, /holdingOf\(project\.id, buyer, view\.sales\)/);
  assert.match(rail, /if \(!app\) return null;/);
  assert.match(read("components/projects/details/slots.ts"), /"details", "app", "legal"/);
  assert.match(read("components/projects/details/project-page.tsx"), /app: RailApp,/);
  assert.match(read("components/marketplace/market-slots.tsx"), /app: SLOTS\.rail\.app,/);
  assert.match(read("components/projects/demo-projects-seed.tsx"), /plantDemoApp\(storage, now/);
  // The first line is typed for them and waits for Send, also when the conversation already exists.
  assert.equal(links.withStartText("/messages/new?to=me", "Hi there?"), "/messages/new?to=me&text=Hi%20there%3F");
  assert.match(read("components/messages/composer.tsx"), /React\.useState\(\(\) => params\.get\(START_TEXT_PARAM\) \?\? ""\)/);
  assert.match(read("components/messages/start-view.tsx"), /text: params\.get\(START_TEXT_PARAM\)/);
});
