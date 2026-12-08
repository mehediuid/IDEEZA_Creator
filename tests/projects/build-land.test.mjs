// Real footprints on a built product's board (owner 2026-12-07: "Yes, add footprints"): every part the build names is
// placed as the package it really comes in, true size (1 mm = 10 px), its pins on the pads the datasheet gives them,
// and the board is placed and routed around those lands. lib/pcb/build-land.ts + seed-board.ts on real build shapes.
import { test } from "node:test";
import assert from "node:assert/strict";

import { ALL, b1, lamp } from "./fixtures/build-load.mjs";

const L = "../../.tmp-test/lib/";
const { PACKAGES, landOf, landFrom, landReach, packageOf } = await import(L + "pcb/build-land.js");
const { seedPlanOf } = await import(L + "manual/build-load.js");
const { productsOf } = await import(L + "create/history.js");
const { convertWithPads } = await import(L + "pcb/schematic-to-pcb.js");

const planOf = (job) => seedPlanOf(job, productsOf(job)[0], 1);
/** How far a land reaches each way from its centre: pads and body. */
const sidesOf = (land) => {
  const boxes = [...land.pads, land.body];
  return {
    l: Math.max(...boxes.map((b) => b.w / 2 - b.x)),
    r: Math.max(...boxes.map((b) => b.x + b.w / 2)),
    t: Math.max(...boxes.map((b) => b.h / 2 - b.y)),
    b: Math.max(...boxes.map((b) => b.y + b.h / 2)),
  };
};
const boardOf = (objects) => objects.filter((o) => o.scope === "pcb");
const sheetOf = (objects) => objects.filter((o) => (o.scope ?? "schematic") === "schematic");

test("BUILD-LAND-1: a part's package is read off its name, as an engineer would pick it", () => {
  const pick = (name, category = "Sensor", ref = "U1", nets = 4) => packageOf(name, category, ref, nets);
  assert.equal(pick("USB-C connector", "Connector & mech", "J1"), "usbC");
  assert.equal(pick("3V3 LDO", "Power Management", "U2"), "sot223");
  assert.equal(pick("ESP32", "Microcontroller"), "wroom32");
  assert.equal(pick("ESP32-S3", "Microcontroller"), "wroomS3");
  assert.equal(pick("TB6612FNG motor driver", "Power Management", "U3"), "tb6612", "a motor driver isn't the motor");
  assert.equal(pick("DC gear motor", "Actuator", "M1", 3), "jst3", "a motor meets the board at a connector");
  assert.equal(pick("HC-SR04 ultrasonic sensor", "Sensor", "S1", 4), "header4", "sold on a 2.54 mm header");
  assert.equal(pick("WS2812 LED ring", "Display & LED", "D1", 3), "jst3", "a ring lives in the case");
  assert.equal(pick("WS2812B LED", "Display & LED", "D1", 3), "ws2812");
  assert.equal(pick("BME280 sensor"), "bme280");
  assert.equal(pick("16MHz crystal", "Passive", "Y1", 2), "crystal3225");
  assert.equal(pick("Mystery chip", "Sensor"), null, "a name no rule knows keeps the SOIC-8 stand-in");
  assert.equal(pick("100nF capacitor", "Passive", "C1", 2), null, "a two-terminal part keeps Convert's 0805");
});

test("BUILD-LAND-2: every package is a sound land — pads numbered once from 1, drills inside their pads, all reached", () => {
  for (const [id, make] of Object.entries(PACKAGES)) {
    const land = make();
    assert.ok(land.name && land.fp, `${id} is named`);
    const ns = land.pads.map((p) => p.n);
    assert.equal(Math.min(...ns), 1, `${id} starts at pad 1`);
    // A USB-C socket's shell tabs repeat no signal pad's number; every number is used once.
    assert.equal(new Set(ns).size, ns.length, `${id} numbers each pad once`);
    for (const p of land.pads) {
      assert.ok(p.w > 0 && p.h > 0, `${id} pad ${p.n} has a size`);
      if (p.drill) assert.ok(p.drill < Math.min(p.w, p.h), `${id} pad ${p.n}'s drill is inside its copper`);
    }
    const { hw, hh } = landReach(land);
    assert.ok(land.pads.every((p) => Math.abs(p.x) + p.w / 2 <= hw + 1e-9 && Math.abs(p.y) + p.h / 2 <= hh + 1e-9), `${id} reach covers its pads`);
    assert.ok(land.height > 0, `${id} stands up off the board`);
    assert.deepEqual(landFrom(JSON.parse(JSON.stringify(land))), land, `${id} reads back from a document`);
  }
  assert.equal(landOf("noSuchPackage"), null);
  assert.equal(landFrom({ pads: [] }), null);
});

test("BUILD-LAND-3: pins land on the pads the datasheet names — VBUS on the socket's VBUS pads, SDA on the module's SDA", () => {
  const plan = planOf(b1);
  const sheet = sheetOf(plan.docs.pcb.objects);
  const fps = boardOf(plan.docs.pcb.objects).filter((o) => /^pcb-fp-/.test(o.id));
  const placeAt = (_p, i) => ({ x: fps[i].x, y: fps[i].y });
  const { pads } = convertWithPads(sheet, [], { placeAt });
  // Convert's pads come in the land's own order, so pad k of the land is pad k of the part.
  const netsOn = (ref, fn) => {
    const land = fps.find((o) => o.text === ref).props.land;
    const at = pads.find((f) => f.designator === ref);
    return land.pads.flatMap((p, k) => (p.fn?.[0] === fn ? [at.pads[k].net] : []));
  };
  assert.ok(netsOn("J1", "VBUS").every((n) => n === "VBUS"), "both VBUS pads take VBUS");
  assert.ok(netsOn("J1", "GND").every((n) => n === "GND"), "both GND pads take GND");
  assert.deepEqual(netsOn("U1", "SDA"), ["SDA"]);
  assert.deepEqual(netsOn("U1", "SCL"), ["SCL"]);
  assert.deepEqual(netsOn("U2", "GND"), ["GND"]);
});

test("BUILD-LAND-4: every build's board routes in full around its real packages, four corner holes kept", () => {
  for (const [name, job] of Object.entries(ALL)) {
    let p;
    try {
      p = productsOf(job)[0];
    } catch {
      continue;
    }
    if (!p?.items) continue;
    const plan = seedPlanOf(job, p, 1);
    const doc = plan.docs.pcb;
    if (!doc?.pcbBoard) continue;
    const board = boardOf(doc.objects);
    assert.equal(plan.reports.pcb.airwires, 0, `${name}: no airwire`);
    assert.equal(board.filter((o) => o.kind === "ratsnest").length, 0, `${name}: no ratsnest`);
    assert.equal(board.filter((o) => o.kind === "mountingHole").length, 4, `${name}: a hole in each corner`);
    assert.equal(plan.reports.pcb.genericIcs, 0, `${name}: no IC left as the SOIC-8 stand-in`);
    // Inside the board, but for a socket's mouth past its edge.
    const { width, height } = doc.pcbBoard;
    for (const o of board.filter((o) => o.kind === "fpLand")) {
      const land = o.props.land;
      const s = sidesOf(land);
      assert.ok(o.x - s.l >= 60 - 1e-6 || land.edge?.side === "left", `${name}: ${o.text} is on the board (left)`);
      assert.ok(o.x + s.r <= 60 + width + 1e-6, `${name}: ${o.text} is on the board (right)`);
      assert.ok(o.y - s.t >= 60 - 1e-6 && o.y + s.b <= 60 + height + 1e-6, `${name}: ${o.text} is on the board (up and down)`);
    }
  }
});

test("BUILD-LAND-5: the lamp's board is the real thing — socket at the left edge, module's antenna on the top edge", () => {
  const plan = planOf(lamp);
  const fps = boardOf(plan.docs.pcb.objects).filter((o) => o.kind === "fpLand");
  const by = Object.fromEntries(fps.map((o) => [o.text, o]));
  assert.equal(by.J1.props.package, "USB-C receptacle, 6-pin");
  assert.equal(by.U2.props.package, "SOT-223");
  assert.equal(by.U1.props.package, "ESP32-WROOM-32 module");
  const front = by.J1.x + by.J1.props.land.body.x - by.J1.props.land.body.w / 2;
  // Past the edge by the socket's overhang (to the board's 0.25 mm grid).
  assert.ok(Math.abs(60 - front - by.J1.props.land.edge.overhang) <= 1.25, "the plug's mouth past the edge");
  assert.equal(by.U1.y + by.U1.props.land.body.y - by.U1.props.land.body.h / 2, 60, "the antenna end on the top edge");
  // No track runs under the antenna: copper keeps out of it on both layers.
  const k = by.U1.props.land.keepout[0];
  const box = { x0: by.U1.x + k.x - k.w / 2, x1: by.U1.x + k.x + k.w / 2, y0: by.U1.y + k.y - k.h / 2, y1: by.U1.y + k.y + k.h / 2 };
  for (const t of boardOf(plan.docs.pcb.objects).filter((o) => o.kind === "track" || o.kind === "via")) {
    for (const p of [{ x: t.x, y: t.y }, { x: t.endX ?? t.x, y: t.endY ?? t.y }])
      assert.ok(!(p.x > box.x0 && p.x < box.x1 && p.y > box.y0 && p.y < box.y1), `${t.id} keeps out of the antenna`);
  }
});

test("BUILD-LAND-6: every board — the fixtures and the demo products — routes in full and keeps its copper apart", async () => {
  const { demoSeedOf } = await import(L + "demo/demo-projects.js");
  const jobs = [
    ...Object.entries(ALL).flatMap(([name, job]) => {
      try {
        return productsOf(job).slice(0, 1).map((p) => [name, job, p]);
      } catch {
        return [];
      }
    }),
    ...(demoSeedOf(Date.UTC(2026, 11, 8)).builds ?? []).flatMap((job) => productsOf(job).map((p) => [p.title ?? p.name, job, p])),
  ];
  const segDist = (p, a, b) => {
    const abx = b.x - a.x, aby = b.y - a.y, l2 = abx * abx + aby * aby;
    const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / l2));
    return Math.hypot(a.x + t * abx - p.x, a.y + t * aby - p.y);
  };
  const boxGap = (p, d) => Math.hypot(Math.max(0, Math.abs(p.x - d.x) - d.w / 2), Math.max(0, Math.abs(p.y - d.y) - d.h / 2));
  let boards = 0;
  for (const [name, job, p] of jobs) {
    if (!p?.items) continue;
    const plan = seedPlanOf(job, p, 1);
    const doc = plan.docs.pcb;
    if (!doc?.pcbBoard) continue;
    boards++;
    const board = boardOf(doc.objects);
    assert.equal(plan.reports.pcb.airwires, 0, `${name}: no airwire`);
    assert.equal(board.filter((o) => o.kind === "mountingHole").length, 4, `${name}: a hole in each corner`);
    const fps = board.filter((o) => /^pcb-fp-/.test(o.id));
    const placeAt = (_p, i) => ({ x: fps[i].x, y: fps[i].y });
    const pads = convertWithPads(sheetOf(doc.objects), [], { placeAt }).pads.flatMap((f) => f.pads);
    const tracks = board.filter((o) => o.kind === "track");
    const vias = board.filter((o) => o.kind === "via");
    const VIA_R = (24 * 0.254) / 2;
    // A track's width is in mil, as the PCB software reads it (1 mil = 0.254 px).
    const w = (t) => t.width * 0.254;
    for (const t of tracks) {
      const a = { x: t.x, y: t.y }, b = { x: t.endX, y: t.endY };
      for (const d of pads.filter((d) => d.net !== t.net && (t.layer === "top" || d.drill)))
        for (let f = 0; f <= 1; f += 0.125)
          assert.ok(boxGap({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }, d) >= w(t) / 2 + 1, `${name}: ${t.id} (${t.net}) clear of a ${d.net ?? "free"} pad`);
      for (const u of tracks.filter((u) => u.net !== t.net && u.layer === t.layer)) {
        const c = { x: u.x, y: u.y }, e = { x: u.endX, y: u.endY };
        const gap = Math.min(segDist(a, c, e), segDist(b, c, e), segDist(c, a, b), segDist(e, a, b));
        assert.ok(gap >= (w(t) + w(u)) / 2 + 1, `${name}: ${t.id} (${t.net}) and ${u.id} (${u.net}) keep apart`);
      }
      for (const v of vias.filter((v) => v.net !== t.net))
        assert.ok(segDist(v, a, b) >= VIA_R + w(t) / 2 + 1, `${name}: ${t.id} (${t.net}) clear of a ${v.net} via`);
    }
    for (const v of vias)
      for (const d of pads.filter((d) => d.net !== v.net))
        assert.ok(boxGap(v, d) >= VIA_R + 1, `${name}: ${v.id} (${v.net}) clear of a ${d.net ?? "free"} pad`);
  }
  assert.ok(boards >= 12, `${boards} boards checked`);
});
