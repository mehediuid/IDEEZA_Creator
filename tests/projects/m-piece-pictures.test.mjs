// The phone's piece viewer (AI flow, Screen 8) shows the PCB and the Schematic as pictures, with no editor: the board
// as the web's PCB tab draws it in 2D, its layers turned off as the web's Layers menu turns them off, and the sheet
// as the web's Schematic tab draws it (titled blocks, real symbols, title block; D19 option A), with the same facts
// (parts, nets, the electrical check) the web's canvas shows under them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { b1, lamp, plate } from "./fixtures/build-load.mjs";

const L = "../../.tmp-test/lib/";
const { boardPictureOf, BOARD_LAYERS } = await import(L + "pcb/board-svg.js");
const { sheetPictureOf } = await import(L + "pcb/sheet-svg.js");
const { seedPlanOf } = await import(L + "manual/build-load.js");
const { productsOf } = await import(L + "create/history.js");
const { sheetFactsOf, sectionsOf } = await import(L + "pcb/part-of.js");
const { markupOf, withFallbacks } = await import(L + "pcb/svg-markup.js");
const { icSymbolGlyph } = await import(L + "pcb/glyphs.js");

const CASES = [
  ["lamp", lamp, productsOf(lamp)[0]],
  ["car", b1, productsOf(b1)[0]],
  ["remote", b1, productsOf(b1)[1]],
];
const docOf = (job, p) => seedPlanOf(job, p, 1).docs.pcb;
const viewBoxOf = (svg) => svg.match(/^<svg[^>]* viewBox="([^"]+)"/)?.[1].split(" ").map(Number);

test("PIECE-PIC-1: the board is a whole picture: the board's size, its parts and nets as the web counts them", () => {
  for (const [name, job, p] of CASES) {
    const doc = docOf(job, p);
    const pic = boardPictureOf(job, p, 1);
    assert.ok(pic, `${name}: a picture`);
    assert.match(pic.svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${name}: SVG markup`);
    assert.ok(pic.svg.endsWith("</svg>"));
    const [x, y, w, h] = viewBoxOf(pic.svg);
    assert.deepEqual([x, y], [0, 0], `${name}: the viewBox starts at its corner`);
    assert.deepEqual([w, h], [pic.width, pic.height]);
    // The board fits in the picture, with what reaches past its edge.
    assert.ok(w >= doc.pcbBoard.width && h >= doc.pcbBoard.height, `${name}: the whole board shows`);
    assert.equal(pic.widthMm, doc.pcbBoard.width / 10);
    assert.equal(pic.heightMm, doc.pcbBoard.height / 10);
    const facts = sheetFactsOf(doc.objects, "pcb");
    assert.ok(facts.parts > 0);
    assert.equal(pic.parts, facts.parts, `${name}: parts`);
    assert.equal(pic.nets, facts.nets, `${name}: nets`);
    // Every track is drawn, and every pad of every real package.
    const tracks = doc.objects.filter((o) => o.scope === "pcb" && o.kind === "track").length;
    assert.equal((pic.svg.match(/<line /g) ?? []).length, tracks, `${name}: every track`);
    const pads = doc.objects
      .filter((o) => o.kind === "fpLand")
      .reduce((n, o) => n + o.props.land.pads.length, 0);
    assert.ok((pic.svg.match(/<(rect|ellipse) /g) ?? []).length >= pads, `${name}: every pad`);
    // The product's name on the silkscreen.
    const silk = doc.objects.find((o) => o.layer === "topSilk" && o.kind === "text");
    assert.ok(pic.svg.includes(`>${silk.text}</text>`), `${name}: ${silk.text} on the silkscreen`);
  }
});

test("PIECE-PIC-2: the board's colours are the PCB software's tokens, each readable without the page's variables", () => {
  const pic = boardPictureOf(lamp, productsOf(lamp)[0], 1);
  for (const token of ["--color-pcb-substrate", "--color-pcb-top-copper", "--color-pcb-bottom-copper", "--color-pcb-silk-top", "--color-pcb-outline"]) {
    assert.ok(pic.svg.includes(`var(${token}, #`), `${token} with its fallback`);
  }
  assert.ok(!/var\(--[a-z0-9-]+\)/.test(pic.svg), "no variable is left without a value");
});

test("PIECE-PIC-3: a layer turned off is gone from the picture, as the web's Layers menu hides it", () => {
  const p = productsOf(lamp)[0];
  const all = boardPictureOf(lamp, p, 1);
  for (const layer of ["top", "bottom", "topSilk"]) assert.ok(all.svg.includes(`data-layer="${layer}"`), `${layer} drawn`);
  assert.ok(all.svg.includes('data-layer="outline"'));

  const noTop = boardPictureOf(lamp, p, 1, ["top"]);
  assert.ok(!noTop.svg.includes('data-layer="top"'));
  assert.ok(!noTop.svg.includes("var(--color-pcb-top-copper"), "no top copper left");
  assert.ok(noTop.svg.includes('data-layer="bottom"'), "the bottom copper stays");

  const noBottom = boardPictureOf(lamp, p, 1, ["bottom"]);
  assert.ok(!noBottom.svg.includes("var(--color-pcb-bottom-copper"), "no bottom copper left");

  const noSilk = boardPictureOf(lamp, p, 1, ["topSilk"]);
  assert.ok(!noSilk.svg.includes(">DESK LAMP</text>"), "the name on the silkscreen is gone");
  assert.ok(!noSilk.svg.includes("var(--color-pcb-silk-top"), "no silkscreen left (land outlines, designators)");

  // The board keeps a faint edge with the Board Outline off, as the canvas does.
  const noEdge = boardPictureOf(lamp, p, 1, ["outline"]);
  assert.ok(!noEdge.svg.includes('data-layer="outline"'));

  // Every layer off: the board itself stays.
  const bare = boardPictureOf(lamp, p, 1, [...BOARD_LAYERS]);
  assert.ok(bare.svg.includes("var(--color-pcb-substrate"));
  assert.ok(bare.svg.length < all.svg.length);
  // Counts are the board's, whatever is hidden.
  assert.equal(bare.parts, all.parts);
});

test("PIECE-PIC-4: the sheet is the web's: the page, the four titled blocks, real symbols, the title block", () => {
  for (const [name, job, p] of CASES.slice(0, 2)) {
    const doc = docOf(job, p);
    const pic = sheetPictureOf(job, p, 1);
    assert.ok(pic, `${name}: a picture`);
    const [x, y, w, h] = viewBoxOf(pic.svg);
    assert.deepEqual([x, y, w, h], [0, 0, pic.width, pic.height], `${name}: the viewBox is the page`);
    assert.deepEqual(
      pic.sections.map((s) => s.label),
      ["Connectors", "Power", "Controller", "Peripherals"],
      `${name}: the four blocks, in order`,
    );
    // A section's box is the block's frame, inside the page, in the picture's coordinates.
    const frames = sectionsOf(doc.objects);
    for (const [i, s] of pic.sections.entries()) {
      assert.equal(s.id, s.label);
      assert.equal(s.box.w, frames[i].box.maxX - frames[i].box.minX);
      assert.ok(s.box.x > 0 && s.box.y > 0 && s.box.x + s.box.w < w && s.box.y + s.box.h < h, `${name}: ${s.label} on the page`);
    }
    const facts = sheetFactsOf(doc.objects, "schematic");
    assert.equal(pic.parts, facts.parts, `${name}: parts`);
    assert.equal(pic.nets, facts.nets, `${name}: nets`);
    assert.deepEqual(pic.checkNotes, facts.check.map((i) => i.detail || i.title), `${name}: the electrical check's words`);
    // Every IC is drawn as its symbol: designator, value and pin names.
    for (const ic of doc.objects.filter((o) => o.scope === "schematic" && o.kind === "ic")) {
      assert.ok(pic.svg.includes(`>${ic.text}</text>`), `${name}: ${ic.text}`);
      assert.ok(pic.svg.includes(`>${ic.props.value}</text>`), `${name}: ${ic.props.value}`);
      for (const pin of ic.props.sym.pins) assert.ok(pic.svg.includes(`>${pin.name}</text>`), `${name}: ${ic.text} ${pin.name}`);
    }
    // Net names on their wires, the block titles, and the title block with the product's name.
    for (const net of doc.objects.filter((o) => o.scope === "schematic" && o.kind === "net")) assert.ok(pic.svg.includes(`>${net.text}</text>`));
    assert.ok(pic.svg.includes('data-part="title-block"'));
    assert.ok(pic.svg.includes(`>${p.name}</tspan>`), `${name}: the title block names ${p.name}`);
    assert.ok(pic.svg.includes("· Schematic sheet"));
    assert.ok(!/var\(--[a-z0-9-]+\)/.test(pic.svg), "no variable is left without a value");
  }
});

test("PIECE-PIC-5: the lamp's sheet passes its electrical check; the car's names what it found", () => {
  assert.deepEqual(sheetPictureOf(lamp, productsOf(lamp)[0], 1).checkNotes, []);
  const car = sheetPictureOf(b1, productsOf(b1)[0], 1).checkNotes;
  assert.ok(car.length > 0 && car.every((s) => typeof s === "string" && s.length > 0));
});

test("PIECE-PIC-6: the same build draws the same pictures, quickly once seeded; no board or sheet = null", () => {
  for (const [name, job, p] of CASES) {
    assert.equal(boardPictureOf(job, p, 1).svg, boardPictureOf(job, p, 1).svg, `${name}: board`);
    assert.equal(sheetPictureOf(job, p, 1).svg, sheetPictureOf(job, p, 1).svg, `${name}: sheet`);
    // A fresh copy of the build (as read again from storage) draws the same picture.
    const copy = JSON.parse(JSON.stringify(job));
    const p2 = productsOf(copy).find((x) => x.id === p.id);
    assert.equal(boardPictureOf(copy, p2, 1).svg, boardPictureOf(job, p, 1).svg, `${name}: board from a copy`);
    // Turning layers on and off draws again without seeding the board again.
    const t = performance.now();
    for (const layer of BOARD_LAYERS) boardPictureOf(job, p, 1, [layer]);
    sheetPictureOf(job, p, 1);
    assert.ok((performance.now() - t) / 6 < 100, `${name}: each drawing under 100 ms`);
  }
  const product = productsOf(plate)[0];
  assert.equal(boardPictureOf(plate, product, 1), null, "a product with no board");
  assert.equal(sheetPictureOf(plate, product, 1), null, "a product with no schematic");
});

test("PIECE-PIC-7: a glyph becomes markup without react-dom, with SVG's attribute names", () => {
  const svg = markupOf(icSymbolGlyph({ w: 40, h: 20, pins: [{ name: "A<B", side: "left", dy: 0 }] }, "U1", "Chip"));
  assert.match(svg, /^<g font-family="var\(--font-family-body\)"><rect /);
  assert.ok(svg.includes('stroke-width="1.6"') && svg.includes('fill-opacity="0.06"') && svg.includes('text-anchor="start"'));
  assert.ok(svg.includes(">A&lt;B</text>"), "words are escaped");
  assert.ok(!/[A-Z][a-z]+=/.test(svg.replace(/>[^<]*</g, "><")), "no camelCase attribute");
  assert.equal(withFallbacks('fill="var(--color-pcb-drill)"'), 'fill="var(--color-pcb-drill, #475569)"');
  assert.equal(withFallbacks('fill="var(--color-pcb-drill, red)"'), 'fill="var(--color-pcb-drill, red)"');
});

test("PIECE-PIC-8: the pictures never load an editor or the page (the phone's rule)", () => {
  for (const f of ["board-svg.ts", "sheet-svg.ts", "placed-svg.ts", "svg-markup.ts", "seeded-doc.ts"]) {
    const src = readFileSync(new URL(`../../src/lib/pcb/${f}`, import.meta.url), "utf8");
    assert.ok(!/from "(@\/components|react-dom|\.\/store)/.test(src), `${f} stays pure`);
    assert.ok(!/document\.|window\./.test(src), `${f} needs no page`);
  }
});
