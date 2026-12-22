// Super Admin › Users › Projects & Products (Figma Super Admin V2 › Project & product, 5152:947826): the
// projects are the creator side's own samples (the Innovations projects and the demo account's four), so
// what the admin reads agrees with the rest of IDEEZA; who can see a project, its mint status and its
// Activity; restricting a project or a product (locked a week, then removed) and lifting it; the search
// and filters; and the pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const P = await import("../../.tmp-test/lib/admin/projects.js");
const S = await import("../../.tmp-test/lib/innovations/sample-posts.js");
const U = await import("../../.tmp-test/lib/admin/user-management.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-17";
const rowsOf = (store = P.EMPTY_PROJECTS, today = TODAY) => P.projectsOf(store, today);
const byId = (rows, id) => rows.find((p) => p.id === id);

test("APR-1 the projects are the creator side's own samples", () => {
  const rows = rowsOf();
  assert.equal(rows.length, S.SAMPLE_POSTS.length + 4, "every Innovations sample and the demo account's four");
  assert.equal(new Set(rows.map((p) => p.id)).size, rows.length, "one row each");
  const people = new Set(U.usersOf(U.EMPTY_STORE, TODAY).map((u) => u.id));
  for (const p of rows) {
    assert.ok(p.products.length > 0, `${p.id} holds a product`);
    assert.ok(P.ACTIVITIES.some((a) => a.id === p.activity.id) || p.activity.id === "others", `${p.id}: a creator-side Activity type`);
    if (p.creator.userId) assert.ok(people.has(p.creator.userId), `${p.id}: made by someone User Management lists`);
    // Sold and on sale only what is minted; the Main NFT's holder only once it is minted.
    if (p.mint === "none") assert.equal(p.holder, null);
    if (p.sales.length) assert.ok(p.marketplace, `${p.id}: sales come from the Marketplace`);
    for (const s of p.sales) assert.ok(s.buyer.name && s.price, `${p.id}: a sale names its buyer and price`);
  }
  // Newest first.
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1].createdAt >= rows[i].createdAt);
  // A sample reads as its Innovations post does: the title, the creator, the products, the views.
  const hex = byId(rows, "p1");
  const post = S.SAMPLE_POSTS[0];
  assert.equal(hex.title, post.title);
  assert.equal(hex.creator.name, post.creator.name);
  assert.deepEqual(hex.products.map((x) => x.name), post.products.map((x) => x.name));
  assert.equal(hex.views, post.base.views);
  assert.equal(hex.type, "public", "shared on Innovations");
});

test("APR-2 who can see it, its mint status and who holds its Main NFT", () => {
  const rows = rowsOf();
  // The demo account's four: Public (shared, on sale), Contributed (its sample contributors), Private (a draft).
  assert.equal(byId(rows, "proj_demo_plant").type, "public");
  assert.equal(byId(rows, "proj_demo_lamp").type, "public");
  const band = byId(rows, "proj_demo_band");
  assert.equal(band.type, "contributed");
  assert.ok(band.contributors.length > 0 && band.contributors.some((c) => c.role === "Owner" && c.share > 0));
  const logger = byId(rows, "proj_demo_logger");
  assert.equal(logger.type, "private");
  assert.equal(logger.mint, "none");
  assert.equal(logger.marketplace, false);
  // A Main NFT bought is minted and held by its buyer; one on sale and never bought is lazy minted.
  const lamp = byId(rows, "proj_demo_lamp");
  assert.equal(lamp.mint, "minted");
  assert.equal(lamp.holder.person.name, "Leo");
  assert.equal(byId(rows, "proj_demo_plant").mint, "lazy");
  assert.equal(byId(rows, "p28").holder.person.name, "Mira", "Mira bought the sleep ring's Main NFT");
  assert.equal(byId(rows, "p28").mint, "minted");
  for (const t of P.PROJECT_TYPES) assert.ok(rows.some((p) => p.type === t), `a ${t} project`);
  for (const m of P.MINT_STATES) assert.ok(rows.some((p) => p.mint === m), `a ${m} project`);
});

test("APR-3 restrict: locked a week, then removed for good unless lifted", () => {
  const rows = rowsOf();
  // The samples show every state the Figma draws: one restricted in its week, one removed.
  assert.ok(rows.some((p) => p.status === "restricted"));
  assert.ok(rows.some((p) => p.status === "removed"));
  for (const p of rows.filter((x) => x.status !== "active")) assert.ok(p.mint === "none" && !p.marketplace, "never on a project a buyer holds");

  const target = rows.find((p) => p.status === "active");
  assert.deepEqual(P.actionsOf("active"), ["details", "restrict"]);
  assert.equal(P.restrictFor([], "", TODAY), null, "needs a reason");
  assert.equal(P.restrictFor(["other"], "  ", TODAY), null, "Other needs its words");
  const r = P.restrictFor(["reported", "other"], "Copies another maker's board.", TODAY);
  const store = { v: 1, restrictions: { [target.id]: r } };
  const held = byId(rowsOf(store), target.id);
  assert.equal(held.status, "restricted");
  assert.equal(held.restriction.until, "2026-12-24");
  assert.deepEqual(P.actionsOf("restricted"), ["details", "lift"]);
  assert.equal(P.statusNoteOf("restricted", held.restriction.until), "Removal on 24 Dec 2026");
  assert.equal(P.statusNoteOf("removed", held.restriction.until), "On 24 Dec 2026");
  assert.deepEqual(P.reasonsWords(r.reasons, r.other), ["Reported by other users", "Copies another maker's board"]);
  // A week later it is removed, and there is nothing left to do.
  assert.equal(byId(rowsOf(store, "2026-12-24"), target.id).status, "removed");
  assert.deepEqual(P.actionsOf("removed"), ["details"]);
  // Lifted (null) — also a sample's — it is active again and stays so.
  const sample = rows.find((p) => p.status === "restricted");
  assert.equal(byId(rowsOf({ v: 1, restrictions: { [sample.id]: null } }), sample.id).status, "active");
  // A product is restricted on its own; its project stays active.
  const prod = target.products[0];
  const pstore = { v: 1, restrictions: { [P.productKey(target.id, prod.id)]: r } };
  const withProd = byId(rowsOf(pstore), target.id);
  assert.equal(withProd.status, "active");
  assert.equal(withProd.productRestrictions[prod.id].status, "restricted");
  // The stored record is read back safely.
  assert.deepEqual(P.projectsStoreOf(null), P.EMPTY_PROJECTS);
  assert.deepEqual(P.projectsStoreOf({ restrictions: { a: { on: "nope", reasons: ["reported"] } } }), P.EMPTY_PROJECTS);
  assert.deepEqual(P.projectsStoreOf(JSON.parse(JSON.stringify(store))), store);
  assert.deepEqual(P.projectsStoreOf({ restrictions: { p2: null } }), { v: 1, restrictions: { p2: null } });
});

test("APR-4 search, Project Type, Activity and Date Range", () => {
  const rows = rowsOf();
  const f = (x) => P.filterProjects(rows, { ...P.NO_PROJECT_FILTERS, ...x });
  assert.equal(f({}).length, rows.length);
  assert.ok(f({ q: "hexapod" }).every((p) => p.title.toLowerCase().includes("hexapod")));
  assert.ok(f({ q: "naim" }).length > 1 && f({ q: "naim" }).every((p) => p.creator.name === "Naim Rahman"), "by creator");
  assert.ok(f({ q: "remote" }).some((p) => p.id === "p1"), "by a product's name");
  assert.deepEqual(f({ type: "contributed" }).map((p) => p.id), ["proj_demo_band"]);
  assert.ok(f({ activity: "prototype" }).length > 0 && f({ activity: "prototype" }).every((p) => p.activity.id === "prototype"));
  const range = { from: "2026-12-01", to: "2026-12-31" };
  assert.deepEqual(f({ range }).map((p) => p.id).sort(), ["proj_demo_band", "proj_demo_lamp", "proj_demo_logger", "proj_demo_plant"].filter((id) => byId(rows, id).createdOn >= range.from).sort());
  assert.equal(P.isFiltered(P.NO_PROJECT_FILTERS), false);
  assert.equal(P.isFiltered({ ...P.NO_PROJECT_FILTERS, range }), true);
  // A product's own copies and the whole project's copies both hold it.
  const plant = byId(rows, "proj_demo_plant");
  const pid = plant.products[0].id;
  assert.ok(P.offersFor(plant, pid).some((o) => o.productId === pid), "its own copy");
  assert.ok(P.offersFor(plant, pid).some((o) => o.productId === null), "the whole project's copies");
  assert.ok(P.offersFor(plant, pid).every((o) => o.kind !== "main"), "a product has no Main NFT");
});

test("APR-5 the pages are the Figma's, drawn with the panel's own parts", () => {
  const list = src("components/admin/projects/projects-page.tsx");
  const page = src("components/admin/projects/project-page.tsx");
  const parts = src("components/admin/projects/project-parts.tsx");
  const all = list + page + parts;
  for (const words of ['"Project name"', '"Created by"', '"Project type"', '"Activity"', '"Products"', '"Marketplace"', '"Created on"', '"Status"', "No projects yet", "Show all projects"]) {
    assert.ok(list.includes(words), words);
  }
  for (const words of ['"Project details"', '"Product details"', '"Overview"', '"Ownership"', '"Marketplace"', '"Basic information"', '"Legal information"', '"NFT activity"', '"Customers"', '"Contributors"', '"Media"', '"Parts"', "Show more", "Lift restriction"]) {
    assert.ok(page.includes(words), words);
  }
  for (const words of ["View details", "Restrict", "Lift restriction", "Yes, restrict", "Lazy minted"]) assert.ok(all.includes(words), words);
  assert.match(list, /<DataTable<AdminProject>[\s\S]*menuOf=/);
  assert.match(list, /<Pager /);
  assert.match(list, /<DateRangeFilter /);
  assert.match(list, /<MintMark /);
  assert.match(list, /<StateCard/);
  assert.match(page, /<Panel title="Overview">/);
  assert.match(page, /<Breadcrumb/);
  assert.match(page, /<PillTabs/);
  assert.match(parts, /<CheckRow /);
  assert.match(parts, /<ConfirmDialog/);
  assert.match(parts, /<ModalFrame/);
  assert.match(parts, /useHoverTip\(/);
  assert.ok(!/<table|#[0-9a-f]{3,6}\b|rgba?\(/i.test(all), "no table, colour or shadow of its own");
  assert.ok(!/hierarchy="primary"/.test(list + page), "no brand fill: the admin makes no projects");
  assert.match(src("components/admin/nav.ts"), /label: "Projects & Products", slug: "users\/projects", icon: Folder01Icon, built: true/);
});

test("APR-6 a report names Users › Projects & Products, a project and a product", async () => {
  const C = await import("../../.tmp-test/lib/support/page-context.js");
  assert.equal(C.pageRefFor("/admin/users/projects").page, "Super Admin › Users › Projects & Products");
  assert.equal(C.pageRefFor("/admin/users/projects/p7").route, "/admin/users/projects/[projectId]");
  assert.equal(C.pageRefFor("/admin/users/projects/p7/products/hub").route, "/admin/users/projects/[projectId]/products/[productId]");
  assert.equal(C.pageRefFor("/admin/users/projects/p7/products/hub").page, "Super Admin › Users › Projects & Products › Product");
});
