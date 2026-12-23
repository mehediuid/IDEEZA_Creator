// Super Admin › Service Provider › Capabilities (Figma Super Admin V2 › Manufectuere capability
// Management, 15188:25571): what the creator side's sample manufacturers can make, as IDEEZA checks it —
// Verified when it is what creators already see, Pending or Rejected when they asked for more — what the
// admin can do, the search and the three filters, and the page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const C = await import("../../.tmp-test/lib/admin/capabilities.js");
const M = await import("../../.tmp-test/lib/manufacturing/manufacturers.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const rowsOf = (store = C.EMPTY_CAPABILITIES) => C.capabilitiesOf(store);
const find = (rows, id, kind) => rows.find((c) => c.manufacturerId === id && c.kind === kind);
const TODAY = "2026-12-23";

test("CAP-1 verified capabilities are what each sample manufacturer offers creators", () => {
  const rows = rowsOf();
  assert.equal(new Set(rows.map((c) => c.id)).size, rows.length, "one id each");
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1].submittedAt >= rows[i].submittedAt, "newest sent first");
  for (const m of M.MANUFACTURERS) {
    const fab = find(rows, m.id, "fabrication");
    assert.equal(fab.status, "verified", `${m.name} makes boards`);
    assert.equal(fab.keySpecs, `Up to ${m.maxLayers} layers, ${m.minTraceMil} mil, ${m.finishes.includes("ENIG") ? "ENIG" : "HASL"}`);
    assert.deepEqual(fab.parameters.find((p) => p.label === "IPC class").values, [`Class ${m.ipcClass}`]);
    assert.deepEqual(fab.parameters.find((p) => p.label === "Impedance control").values, [m.impedance ? "±10%" : "No"]);
    const asm = find(rows, m.id, "assembly");
    assert.equal(asm?.status ?? null, m.services.includes("assembly") ? "verified" : asm ? "pending" : null, `${m.name}'s assembly`);
    const print = find(rows, m.id, "printing");
    if (m.services.includes("printing") && m.techs.length) {
      assert.equal(print.status, "verified");
      assert.deepEqual(print.parameters[0].values, m.techs, "its own technologies");
    }
    for (const c of rows.filter((x) => x.manufacturerId === m.id)) {
      assert.equal(c.name, m.name);
      assert.equal(c.place, M.placeOf(m));
      for (const f of c.files.slice(1)) assert.ok(m.certifications.some((cert) => f.name === `${cert} certificate.pdf`), `${f.name} is its own`);
      assert.match(c.files[0].name, /capability sheet\.pdf$/);
      assert.ok(new Set(c.parameters.map((p) => p.label)).size === c.parameters.length, "each parameter once");
      assert.ok(c.parameters.every((p) => p.values.length > 0 && !p.values.includes("Undefined")), "no empty parameter");
    }
  }
  // What they asked for that creators don't see yet: Formosa's 3D printing, Isar's assembly, CNC.
  assert.equal(find(rows, "formosa", "printing").status, "pending");
  assert.equal(find(rows, "isar", "assembly").status, "pending");
  const cnc = rows.filter((c) => c.kind === "cnc");
  assert.ok(cnc.length >= 4 && cnc.every((c) => c.status !== "verified"), "no CNC machining is live on the creator side");
  assert.ok(cnc.some((c) => c.status === "rejected") && cnc.some((c) => c.status === "pending"));
  for (const s of C.STATUSES) assert.ok(rows.some((c) => c.status === s), `a ${s} sample`);
  for (const c of rows) assert.equal(c.decidedOn === null, c.status === "pending", "decided unless pending");
  assert.deepEqual(rowsOf().map((c) => c.id), rows.map((c) => c.id), "the same on every visit");
});

test("CAP-2 the admin verifies, rejects or takes a verification back; Undo is the row as it was", () => {
  const rows = rowsOf();
  const pending = find(rows, "isar", "assembly");
  const verified = find(rows, "precision-circuit", "fabrication");
  const rejected = rows.find((c) => c.status === "rejected");
  // The Figma's menus: a Pending row verifies or rejects from the list; the others only open.
  assert.deepEqual(C.menuActionsOf(pending), ["details", "verify", "reject"]);
  assert.deepEqual(C.menuActionsOf(verified), ["details"]);
  assert.deepEqual(C.menuActionsOf(rejected), ["details"]);
  // The details' foot, main last: Reject · Verify, Reject · Remove verification, Verify.
  assert.deepEqual(C.detailActionsOf(pending), ["reject", "verify"]);
  assert.deepEqual(C.detailActionsOf(verified), ["reject", "unverify"]);
  assert.deepEqual(C.detailActionsOf(rejected), ["verify"]);
  // Changes, and the way back to the sample.
  const v = C.changeFor(pending, "verify", TODAY);
  assert.deepEqual(v, { status: "verified", on: TODAY });
  let after = rowsOf({ v: 1, changes: { [pending.id]: v } });
  assert.equal(C.capabilityOf(after, pending.id).status, "verified");
  assert.equal(C.capabilityOf(after, pending.id).decidedOn, TODAY);
  const u = C.changeFor(verified, "unverify", TODAY);
  after = rowsOf({ v: 1, changes: { [verified.id]: u } });
  assert.equal(C.capabilityOf(after, verified.id).status, "pending");
  assert.equal(C.capabilityOf(after, verified.id).decidedOn, null);
  assert.equal(C.changeFor(verified, "verify", TODAY), null, "back to the sample's own state");
  assert.equal(C.changeFor(rejected, "reject", TODAY), null);
  assert.equal(C.doneWords(pending, "verify"), "PCB Assembly at Isar Elektronik GmbH verified.");
  assert.equal(C.doneWords(verified, "unverify"), "PCB Manufacturing at PrecisionCircuit Co. is pending again.");
  // The store keeps only what it understands.
  assert.deepEqual(C.storeOf({ v: 1, changes: { a: { status: "verified", on: TODAY }, b: { status: "maybe", on: TODAY }, c: null } }).changes, { a: { status: "verified", on: TODAY } });
  assert.deepEqual(C.storeOf(null), C.EMPTY_CAPABILITIES);
});

test("CAP-3 search by name or city, then type, status and the day it was sent", () => {
  const rows = rowsOf();
  const by = (f) => C.filterCapabilities(rows, { ...C.NO_CAPABILITY_FILTERS, ...f });
  assert.equal(by({}).length, rows.length);
  assert.ok(!C.isFiltered(C.NO_CAPABILITY_FILTERS));
  assert.ok(by({ q: " pearl " }).every((c) => c.name === "Pearl River Manufacturing"));
  assert.ok(by({ q: "shenzhen" }).length > 0);
  assert.ok(by({ kind: "cnc" }).every((c) => c.kind === "cnc"));
  const pending = by({ status: "pending" });
  assert.ok(pending.length > 0 && pending.every((c) => c.status === "pending"));
  const december = by({ range: { from: "2026-12-01", to: "2026-12-31" } });
  assert.ok(december.length > 0 && december.every((c) => c.submittedOn.startsWith("2026-12")));
  assert.equal(by({ q: "nobody" }).length, 0);
});

test("CAP-4 the page is the panel's own parts, with the Figma's columns, filters and details", () => {
  const page = src("components/admin/capabilities/capabilities-page.tsx");
  const parts = src("components/admin/capabilities/capability-parts.tsx");
  for (const part of ["<DataTable<Capability>", "<Pager", "<DateRangeFilter", "<SearchInput", "<Skeleton", "PostToastProvider", "toast(doneWords(c, action), () => setChange(c.id, before))"]) assert.ok(page.includes(part), part);
  assert.deepEqual(
    [...page.slice(page.indexOf("const COLUMNS"), page.indexOf("function RowMenu")).matchAll(/label: "([^"]+)"/g)].map((m) => m[1]),
    ["Manufacturer name", "Capability type", "Key specs", "Date", "Status"],
    "the Figma's columns",
  );
  assert.deepEqual([...page.matchAll(/<FilterMenu\s+name="([^"]+)"/g)].map((m) => m[1]), ["Capability type", "Status"]);
  assert.match(page, /CAPABILITIES_TITLE = "Manufacturer Capabilities"/);
  assert.ok(!/hierarchy="primary"/.test(page), "no main action on the list: manufacturers send, the admin checks");
  for (const part of ['title="Capability Details"', "<StatusBadge status={c.status} />", "plural(c.parameters.length, \"parameter\")", "<Badge key={v} tone=\"brand\">", "Documents"]) assert.ok(parts.includes(part), part);
  assert.ok(!/"Unverified"|>Unverified<|"Undefined"/.test(page + parts), "no Unverified status or button, no Undefined value");
  assert.ok(!/#[0-9a-f]{3,6}\b/i.test(page + parts), "no colours of its own");
  assert.equal(C.ACTION_WORD.unverify, "Remove verification");
  // The route, its name in a report, and the sidebar row.
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/service-provider/capabilities/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/service-provider/capabilities").page, "Super Admin › Service Provider › Capabilities");
  assert.match(src("components/admin/nav.ts"), /slug: "service-provider\/capabilities", icon: Wrench01Icon, built: true/);
});
